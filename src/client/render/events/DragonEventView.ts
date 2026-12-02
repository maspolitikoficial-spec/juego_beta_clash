/**
 * NIDO · ALIENTO DEL DRAGÓN ANCESTRAL (diseño del usuario, docs/decisiones.md). Solo dibuja: el daño lo aplica
 * la simulación (src/sim/systems/mapEvents.ts) en un único paso; aquí el incendio del suelo arranca con el aviso
 * `mapImpact` de ese mismo paso, así que imagen y daño van siempre juntos.
 *
 * Secuencia (segundos desde la activación, mismos números que la simulación):
 *  1. Aviso (0–1,2): rugido, la sombra del dragón cruza el campo, luz volcánica y un leve temblor.
 *  2. Vuelo (1,2–2,6): el Draco Infernal entra desde fuera del borde izquierdo (24 fotogramas de vuelo).
 *  3. Preparación (2,6–3,6): fotogramas de ataque 1–12; la boca se enciende y absorbe chispas.
 *  4. Aliento (3,6–4,8): fotogramas 13–18; el chorro de fuego sale de la boca (capa aparte, el sprite no cambia);
 *     a los 3,8 s la llamarada alcanza el campo y arde toda la arena → daño.
 *  5. Disipación (4,8–5,8): fotogramas 19–24; el fuego se apaga y quedan brasas.
 *  6. Salida (5,8–7,2): vuelve al vuelo y sale por completo por el borde derecho.
 *
 * Los fotogramas salen de las hojas del usuario (tools/cut-dragon.py): misma escala en todos y anclados por el
 * hocico, así el cambio de vuelo a ataque no da saltos.
 */
import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { DRAGON, DRAGON_BREATH_AT, type GameEvent, type World } from '../../../sim';
import { dragonRoar, fireBreath } from '../../audio/sfx';
import { MAP_SIZE } from '../../ambient/biomes';
import flyUrl from '../../assets/events/draco-vuelo.webp';
import breathUrl from '../../assets/events/draco-aliento.webp';
import meta from '../../assets/events/draco.json';
import { loadImageTexture } from '../hd2d';
import { ArenaEventView, clamp01, rand, type EventViewDeps } from './ArenaEventView';
import { flamePuff, flameTongue } from './eventTextures';

const T_APPEAR = DRAGON.warn;
const T_ATTACK = T_APPEAR + DRAGON.flyIn;
const T_BREATH = DRAGON_BREATH_AT;
const T_DISSIPATE = T_BREATH + DRAGON.breath;
const T_EXIT = T_DISSIPATE + DRAGON.dissipate;
const T_END = DRAGON.total;

/**
 * Tamaño del dragón: los fotogramas ya vienen al tamaño de pantalla (≈ 640 px de largo, más de media arena),
 * ampliados con Real-ESRGAN por tools/cut-dragon.py para que se vean nítidos. Escala 1 = sin reescalar.
 */
const SCALE = 1;
/** Altura de vuelo (y del hocico, px del mapa) y separación de su sombra en el suelo. */
const FLY_Y = 470;
const SHADOW_DY = 380;
/** Recorrido del hocico: fuera de la pantalla a la izquierda → frena para atacar → fuera a la derecha. */
const PATH: [number, number][] = [
  [T_APPEAR, -40],
  [T_ATTACK, 540],
  [T_BREATH, 585],
  [T_DISSIPATE, 640],
  [T_EXIT, 690],
  [T_END, MAP_SIZE.width + 40 + meta.fly.w * SCALE],
];

/**
 * Fotogramas del Draco compartidos por todas las partidas (auditoría de rendimiento: antes se cargaban de nuevo en
 * cada partida en Nido y nunca se liberaban). Se cortan de las dos hojas de 6 × 4.
 */
let framesPromise: Promise<{ fly: Texture[]; breath: Texture[] }> | null = null;
function dragonFrames(): Promise<{ fly: Texture[]; breath: Texture[] }> {
  const cut = (base: Texture, w: number, h: number): Texture[] => {
    base.source.scaleMode = 'linear';
    return Array.from({ length: 24 }, (_, i) => new Texture({ source: base.source, frame: new Rectangle((i % 6) * w, Math.floor(i / 6) * h, w, h) }));
  };
  framesPromise ??= Promise.all([loadImageTexture(flyUrl), loadImageTexture(breathUrl)]).then(([f, b]) => ({
    fly: cut(f, meta.fly.w, meta.fly.h),
    breath: cut(b, meta.breath.w, meta.breath.h),
  }));
  framesPromise.catch(() => (framesPromise = null));
  return framesPromise;
}

const easeOut = (k: number): number => 1 - (1 - k) * (1 - k);
const easeIn = (k: number): number => k * k;

function snoutX(t: number): number {
  for (let i = 0; i < PATH.length - 1; i++) {
    const [t0, x0] = PATH[i];
    const [t1, x1] = PATH[i + 1];
    if (t <= t1 || i === PATH.length - 2) {
      const k = clamp01((t - t0) / (t1 - t0));
      const e = i === 0 ? easeOut(k) : i === PATH.length - 2 ? easeIn(k) : k;
      return x0 + (x1 - x0) * e;
    }
  }
  return PATH[0][1];
}

interface Part {
  s: Sprite;
  vx: number;
  vy: number;
  age: number;
  life: number;
  s0: number;
  s1: number;
  a0: number;
  /** Chorro: cambia de color con la edad (amarillo → naranja → rojo → humo). */
  jet: boolean;
  drag: number;
  rot: number;
}

interface Tongue {
  s: Sprite;
  /** Base de fuego (bocanada aplastada) bajo las lenguas. */
  base: Sprite;
  lean: number;
  delay: number;
  age: number;
  life: number;
  size: number;
  phase: number;
}

const JET_TINTS = [0xffffff, 0xffd27a, 0xff8a2a, 0xd23a14, 0x5a2a20];
const lerpColor = (a: number, b: number, k: number): number => {
  const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k) << s;
  return ch(16) | ch(8) | ch(0);
};

export class DragonEventView extends ArenaEventView {
  private fly: Texture[] = [];
  private breath: Texture[] = [];
  private readonly dragon = new Sprite();
  private readonly shadow = new Sprite();
  /** Sombra grande que cruza el campo durante el aviso (el dragón aún vuela alto). */
  private readonly omen = new Sprite();
  private readonly mouthGlow: Sprite;
  private readonly heat: Sprite;
  private readonly fx = new Container();
  private readonly groundFire = new Container();
  private parts: Part[] = [];
  private tongues: Tongue[] = [];
  private lastActivation = -1;
  private lastT = -1;
  private jetAcc = 0;
  private sparkAcc = 0;
  private emberAcc = 0;
  private fireAt = -1;

  constructor(d: EventViewDeps) {
    super(d);
    this.tintColor = 0xff5a1a;
    for (const s of [this.dragon, this.shadow, this.omen]) {
      s.visible = false;
      s.roundPixels = true;
    }
    this.shadow.tint = 0x000000;
    this.omen.tint = 0x000000;
    this.mouthGlow = new Sprite(d.glow);
    this.mouthGlow.anchor.set(0.5);
    this.mouthGlow.blendMode = 'add';
    this.mouthGlow.tint = 0xff8a2a;
    this.mouthGlow.alpha = 0;
    // Resplandor del incendio sobre todo el campo (aditivo, suave: no tapa a las tropas).
    this.heat = new Sprite(d.glow);
    this.heat.anchor.set(0.5);
    this.heat.blendMode = 'add';
    this.heat.tint = 0xff5a1a;
    this.heat.alpha = 0;
    this.heat.position.set(MAP_SIZE.width / 2, MAP_SIZE.height / 2);
    this.heat.width = MAP_SIZE.width * 1.8;
    this.heat.height = MAP_SIZE.height * 1.6;
    this.fx.blendMode = 'add';
    this.groundFire.blendMode = 'add';
    this.ground.addChild(this.omen, this.shadow, this.groundFire);
    this.air.addChild(this.heat, this.dragon, this.fx, this.mouthGlow);
    void this.load();
  }

  /** Toma los fotogramas (cargados una sola vez para toda la sesión: ~52 MB de memoria gráfica). */
  private async load(): Promise<void> {
    try {
      const frames = await dragonFrames();
      if (this.destroyed) return;
      this.fly = frames.fly;
      this.breath = frames.breath;
    } catch {
      /* Sin imágenes: el evento se juega igual (el daño es de la simulación); solo falta el dragón. */
    }
  }

  private destroyed = false;

  handle(events: GameEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'mapEvent' && ev.kind === 'dragon') dragonRoar();
      // La llamarada llega al suelo en el MISMO paso en que la simulación aplica el daño.
      if (ev.type === 'mapImpact' && ev.kind === 'dragon') this.igniteField();
    }
  }

  /** Coloca el dragón: textura del fotograma, ancla en el hocico y escala constante. */
  private pose(tex: Texture | undefined, set: 'fly' | 'breath', x: number, y: number): void {
    if (!tex) {
      this.dragon.visible = this.shadow.visible = false;
      return;
    }
    const m = set === 'fly' ? meta.fly : meta.breath;
    const k = SCALE * m.scale;
    this.dragon.texture = tex;
    this.dragon.anchor.set(m.anchor[0] / m.w, m.anchor[1] / m.h);
    this.dragon.scale.set(k);
    this.dragon.position.set(Math.round(x), Math.round(y));
    this.dragon.visible = true;
    this.shadow.texture = tex;
    this.shadow.anchor.copyFrom(this.dragon.anchor);
    this.shadow.scale.set(k * 0.95, k * 0.42);
    this.shadow.position.set(x - 30, y + SHADOW_DY);
    this.shadow.alpha = 0.3;
    this.shadow.visible = true;
  }

  /** Boca del fotograma de ataque `i` en píxeles del mapa. */
  private mouth(i: number, x: number, y: number): [number, number] {
    const m = meta.breath;
    const k = SCALE * m.scale;
    const p = m.mouth[i] ?? m.anchor;
    return [x + (p[0] - m.anchor[0]) * k + 4, y + (p[1] - m.anchor[1]) * k];
  }

  update(world: World, alpha: number, dt: number, time: number): number {
    const t = this.eventTime(world, alpha);
    const ev = world.mapEvent;
    if (ev && t !== null && ev.activations !== this.lastActivation) {
      this.lastActivation = ev.activations;
      this.lastT = -1;
    }
    let shake = 0;
    let tint = 0;
    const density = this.d.reduced ? 0.45 : 1;
    this.dragon.visible = this.shadow.visible = this.omen.visible = false;
    let mouthA = 0;

    if (t !== null && t < T_END) {
      const bob = Math.sin(time * 3.2) * 7;
      const x = snoutX(t);
      const y = FLY_Y + bob;
      // 1. Aviso: luz volcánica que late, temblor y la sombra que cruza el campo deprisa.
      if (t < T_APPEAR) {
        const k = t / T_APPEAR;
        tint = 0.18 * Math.sin(Math.PI * k) + 0.06 * Math.sin(time * 18) * (1 - k);
        shake = 3 * (1 - k);
        const tex = this.fly[Math.floor(time * 12) % 24];
        if (tex) {
          this.omen.texture = tex;
          this.omen.anchor.set(0.5);
          this.omen.scale.set(1.9, 0.9);
          this.omen.position.set(-600 + (MAP_SIZE.width + 1200) * k, 760);
          this.omen.alpha = 0.45 * Math.sin(Math.PI * k);
          this.omen.visible = true;
        }
      } else if (t < T_ATTACK || t >= T_EXIT) {
        // 2 y 6. Vuelo: aleteo continuo a 12 fotogramas por segundo.
        this.pose(this.fly[Math.floor((t - T_APPEAR) * 12) % 24], 'fly', x, y);
        tint = t < T_ATTACK ? 0.12 : 0.1 * (1 - clamp01((t - T_EXIT) / 0.8));
      } else {
        // 3–5. Ataque: los 24 fotogramas repartidos en sus fases.
        let i: number;
        if (t < T_BREATH) i = Math.min(11, Math.floor(((t - T_ATTACK) / (T_BREATH - T_ATTACK)) * 12));
        else if (t < T_DISSIPATE) i = 12 + Math.min(5, Math.floor(((t - T_BREATH) / (T_DISSIPATE - T_BREATH)) * 6));
        else i = 18 + Math.min(5, Math.floor(((t - T_DISSIPATE) / (T_EXIT - T_DISSIPATE)) * 6));
        this.pose(this.breath[i], 'breath', x, y);
        const [mx, my] = this.mouth(i, x, y);
        this.mouthGlow.position.set(mx, my);

        if (t < T_BREATH) {
          // Preparación: la boca se enciende y absorbe chispas; el escenario se calienta.
          const k = (t - T_ATTACK) / (T_BREATH - T_ATTACK);
          mouthA = k;
          this.mouthGlow.width = this.mouthGlow.height = 40 + 150 * k + Math.sin(time * 40) * 10 * k;
          tint = 0.12 + 0.18 * k;
          shake = 2 * k;
          this.sparkAcc += 40 * density * dt;
          while (this.sparkAcc >= 1) {
            this.sparkAcc -= 1;
            const a = rand(0, Math.PI * 2);
            const r = rand(70, 150);
            this.spawn({ tex: this.d.combat.physics.tex.star, x: mx + Math.cos(a) * r, y: my + Math.sin(a) * r * 0.7, vx: -Math.cos(a) * r * 2.4, vy: -Math.sin(a) * r * 1.7, life: 0.4, s0: 0.5, s1: 0.1, a0: 1, tint: 0xffc46b, drag: 0 });
          }
          // Frames 7–12: la llamarada empieza a asomar (bocanadas cortas).
          if (i >= 6) this.jet(mx, my, 0.35, dt * density);
        } else if (t < T_DISSIPATE) {
          // Aliento: chorro a plena potencia hacia el campo.
          mouthA = 1;
          this.mouthGlow.width = this.mouthGlow.height = 210 + Math.sin(time * 50) * 20;
          this.jet(mx, my, 1, dt * density);
          tint = 0.3;
          shake = 5;
        } else {
          // Disipación: el chorro se corta a trompicones y la boca se apaga.
          const k = (t - T_DISSIPATE) / (T_EXIT - T_DISSIPATE);
          mouthA = 1 - k;
          this.mouthGlow.width = this.mouthGlow.height = 210 * (1 - k) + 30;
          if (k < 0.5 && Math.sin(time * 30) > 0) this.jet(mx, my, 0.4 * (1 - k * 2), dt * density);
          tint = 0.3 * (1 - k);
        }
      }
      if (this.lastT < T_BREATH && t >= T_BREATH) fireBreath();
      this.lastT = t;
    }
    this.mouthGlow.alpha = mouthA * (0.85 + 0.15 * Math.sin(time * 33));

    // Incendio de la arena (empieza con el daño y dura ~1,4 s).
    if (this.fireAt >= 0) {
      const age = time - this.fireAt;
      const burn = age < 0.25 ? age / 0.25 : clamp01(1 - (age - 0.6) / 1.1);
      tint = Math.max(tint, 0.55 * burn);
      shake = Math.max(shake, 14 * clamp01(1 - age / 0.9));
      this.heat.alpha = 0.32 * burn;
      // Brasas que suben del suelo mientras se apaga.
      if (burn > 0) {
        this.emberAcc += 70 * density * dt * burn;
        while (this.emberAcc >= 1) {
          this.emberAcc -= 1;
          const p = this.fieldPoint();
          this.d.combat.physics.add({ tex: this.d.combat.physics.tex.star, x: p[0], y: p[1], z: rand(0, 20), vx: rand(-20, 20), vy: 0, vz: rand(40, 110), tint: Math.random() < 0.5 ? 0xffa040 : 0xff5a1a, additive: true, gravity: -30, life: rand(0.8, 1.5), fade: 0.6, scale: rand(0.3, 0.55), scaleTo: 0.05, ground: false });
        }
      } else this.fireAt = -1;
    } else this.heat.alpha = 0;

    this.updateParts(dt, time);
    this.easeTint(tint, dt, 10);
    return shake;
  }

  /** Bocanadas que salen de la boca a gran velocidad hacia el campo (hacia abajo y adelante). */
  private jet(mx: number, my: number, power: number, dt: number): void {
    this.jetAcc += 85 * power * dt;
    while (this.jetAcc >= 1) {
      this.jetAcc -= 1;
      const a = 0.42 + rand(-0.13, 0.13);
      const v = rand(950, 1350) * (0.55 + 0.45 * power);
      this.spawn({ tex: flamePuff(Math.floor(rand(0, 4))), x: mx, y: my, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.5, 0.75), s0: 0.35, s1: 2.8 * (0.5 + 0.5 * power), a0: 0.95, tint: 0xffffff, drag: 1.6, jet: true });
    }
  }

  /** Punto al azar del campo de batalla (px). */
  private fieldPoint(): [number, number] {
    const { proj } = this.d;
    return [proj.x(rand(-0.5, 18.5)), proj.y(rand(-0.5, 30.5))];
  }

  /** La llamarada cae sobre la arena: lenguas de fuego por todo el campo, desde donde impacta hacia fuera. */
  private igniteField(): void {
    const { proj, combat } = this.d;
    this.fireAt = this.timeNow;
    for (const tg of this.tongues) {
      tg.s.destroy();
      tg.base.destroy();
    }
    this.tongues = [];
    const cols = this.d.reduced ? 7 : 12;
    const rows = this.d.reduced ? 11 : 20;
    const cx = proj.x(11);
    const cy = proj.y(15);
    const reach = Math.hypot(MAP_SIZE.width, MAP_SIZE.height) * 0.6;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = proj.x(((c + rand(0.1, 0.9)) / cols) * 19 - 0.5);
        const y = proj.y(((r + rand(0.1, 0.9)) / rows) * 31 - 0.5);
        const base = new Sprite(flamePuff(Math.floor(rand(0, 4))));
        base.anchor.set(0.5);
        base.position.set(x, y - 4);
        base.scale.set(0);
        const s = new Sprite(flameTongue(Math.floor(rand(0, 6))));
        s.anchor.set(0.5, 1);
        s.position.set(x, y);
        s.scale.set(0);
        if (Math.random() < 0.5) s.scale.x = -1;
        this.groundFire.addChild(base, s);
        // Se enciende antes cuanto más cerca del punto de impacto: la onda recorre la arena en ~0,35 s.
        this.tongues.push({ s, base, lean: rand(-0.12, 0.12), delay: (Math.hypot(x - cx, y - cy) / reach) * 0.35, age: 0, life: rand(1.0, 1.4), size: rand(0.9, 1.5), phase: rand(0, 6.3) });
      }
    }
    // Pequeñas explosiones repartidas.
    for (let i = 0; i < (this.d.reduced ? 5 : 11); i++) {
      const p = this.fieldPoint();
      combat.flash(p[0], p[1], 6, i % 2 ? 0xffc46b : 0xff7a1a, rand(1.6, 2.6), 0.35);
      combat.physics.burst(p[0], p[1], 6, this.d.reduced ? 4 : 8, { tex: combat.physics.tex.star, tint: 0xffb347, additive: true, speed: 170, up: 220, life: [0.5, 0.9], scale: 0.5, scaleTo: 0.05, gravity: 300, ground: false });
    }
    combat.flash(cx, cy, 10, 0xffd27a, 5, 0.4);
  }

  private timeNow = 0;

  private spawn(o: { tex: Texture; x: number; y: number; vx: number; vy: number; life: number; s0: number; s1: number; a0: number; tint: number; drag: number; jet?: boolean }): void {
    if (this.parts.length > 420) return;
    const s = new Sprite(o.tex);
    s.anchor.set(0.5);
    s.position.set(o.x, o.y);
    s.tint = o.tint;
    s.rotation = rand(0, Math.PI * 2);
    this.fx.addChild(s);
    this.parts.push({ s, vx: o.vx, vy: o.vy, age: 0, life: o.life, s0: o.s0, s1: o.s1, a0: o.a0, jet: !!o.jet, drag: o.drag, rot: rand(-3, 3) });
  }

  private updateParts(dt: number, time: number): void {
    this.timeNow = time;
    this.parts = this.parts.filter((p) => {
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) {
        p.s.destroy();
        return false;
      }
      const f = Math.exp(-p.drag * dt);
      p.vx *= f;
      p.vy *= f;
      p.s.x += p.vx * dt;
      p.s.y += p.vy * dt;
      p.s.rotation += p.rot * dt;
      p.s.scale.set(p.s0 + (p.s1 - p.s0) * Math.sqrt(k));
      if (p.jet) {
        const seg = Math.min(JET_TINTS.length - 2, Math.floor(k * (JET_TINTS.length - 1)));
        p.s.tint = lerpColor(JET_TINTS[seg], JET_TINTS[seg + 1], k * (JET_TINTS.length - 1) - seg);
        p.s.alpha = p.a0 * (k < 0.1 ? k / 0.1 : 1 - Math.max(0, (k - 0.55) / 0.45));
      } else p.s.alpha = p.a0 * (1 - k);
      return true;
    });
    // Lenguas de fuego del suelo: brotan, se agitan y se apagan.
    this.tongues = this.tongues.filter((tg) => {
      tg.age += dt;
      const a = tg.age - tg.delay;
      if (a < 0) return true;
      const k = a / tg.life;
      if (k >= 1) {
        tg.s.destroy();
        tg.base.destroy();
        return false;
      }
      const grow = Math.min(1, a / 0.15);
      const fade = k > 0.55 ? 1 - (k - 0.55) / 0.45 : 1;
      const flick = 1 + 0.18 * Math.sin(time * 22 + tg.phase) + 0.08 * Math.sin(time * 37 + tg.phase * 2);
      tg.s.scale.set(tg.size * grow * (0.8 + 0.2 * fade) * (1 + 0.1 * Math.sin(time * 15 + tg.phase)), tg.size * grow * fade * flick);
      tg.s.rotation = tg.lean + Math.sin(time * 9 + tg.phase) * 0.06;
      tg.s.alpha = 0.9 * fade;
      tg.base.scale.set(tg.size * grow * 0.9, tg.size * grow * 0.4);
      tg.base.alpha = 0.55 * fade;
      return true;
    });
  }

  destroy(): void {
    this.destroyed = true;
    this.parts = [];
    this.tongues = [];
    super.destroy();
  }
}
