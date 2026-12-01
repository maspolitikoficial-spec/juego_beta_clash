/**
 * Figura animada de una unidad a partir de un único sprite, deformado como una malla (rejilla de vértices).
 * La deformación se calcula por zonas de altura de la figura, como haría un rig 2D:
 * - Andar: las piernas alternan zancada y elevación de pie; la cadera baja al apoyar; el torso contrarrota;
 *   la figura se inclina hacia delante según la velocidad.
 * - Movimiento secundario: un muelle amortiguado arrastra la parte alta (pelo, capas, bufandas) contra la
 *   dirección de la marcha; al frenar o golpear, se pasa de largo y vuelve (follow-through).
 * - Reposo: respiración en el pecho y pelo ondeando con el viento.
 * - Ataque: anticipación mientras recarga (la figura se dobla hacia atrás), golpe con estilo propio y
 *   recuperación; el impulso alimenta los muelles para que el cuerpo siga el gesto.
 * - Impacto recibido: destello y sacudida. Muerte: el sprite se parte en pedazos con física (PhysicsFx).
 */
import { Container, Graphics, MeshPlane, Rectangle, Sprite, Texture } from 'pixi.js';
import type { Entity, Flame, World } from '../../../sim';
import type { PhysicsFx } from '../PhysicsFx';
import type { CharacterVisual } from './visuals';

const WINDUP = 0.32;
const COLS = 7;
const ROWS = 11;

/** Interpolación suave entre a y b. */
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Muelle amortiguado (semi-implícito). */
class Spring {
  value = 0;
  vel = 0;
  constructor(
    private readonly stiffness: number,
    private readonly damping: number,
    /** Valor máximo (en cualquier sentido). */
    private readonly limit = 1,
  ) {}
  step(target: number, dt: number): number {
    // Subpasos cortos: con fotogramas lentos el muelle no se dispara.
    const n = Math.max(1, Math.ceil(dt / (1 / 60)));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = this.stiffness * (target - this.value) - this.damping * this.vel;
      this.vel += a * h;
      this.value += this.vel * h;
    }
    // Tope: muchos golpes en el mismo fotograma no pueden estirar la figura.
    this.vel = Math.max(-6, Math.min(6, this.vel));
    this.value = Math.max(-this.limit, Math.min(this.limit, this.value));
    return this.value;
  }
}

export class UnitView {
  readonly root = new Container();
  private readonly body = new Container();
  private readonly mesh: MeshPlane;
  private readonly rest: Float32Array;
  private readonly hp = new Graphics();
  private readonly pips = new Graphics();
  private readonly deployRing = new Graphics();
  private readonly baseScale: number;
  private facing: number;
  private phase = 0;
  private readonly seed = Math.random() * 10;
  private strikeT = 0;
  private strikeDur = 0.26;
  private lunge = { x: 0, y: 0 };
  private hitT = 0;
  private lastHp = -1;
  private lastPips = -1;
  private wasDeploying = true;
  private moveBlend = 0;
  private speed = 0;
  private lastStepSign = 0;
  /** Arrastre de la parte alta (pelo, capa) y rebote vertical del cuerpo. */
  private readonly drag = new Spring(85, 9, 0.3);
  private readonly bob = new Spring(140, 12);
  /** Inclinación del gesto de ataque, con algo de rebote. */
  private readonly lean = new Spring(260, 18);

  constructor(
    private readonly tex: Texture,
    readonly visual: CharacterVisual,
    /** Altura de la figura en píxeles del mapa. */
    readonly heightPx: number,
    private readonly color: number,
    foe: boolean,
    shadowTex: Texture,
    private readonly onStep: (x: number, y: number, size: number) => void,
    /** Llama del personaje: define cómo entra en el campo. */
    private readonly flame: Flame,
    /** Se llama al terminar la invocación (explosión de llegada). */
    private readonly onArrive: (x: number, y: number, height: number) => void,
  ) {
    this.facing = foe ? -1 : 1;
    this.baseScale = heightPx / tex.height;

    this.mesh = new MeshPlane({ texture: tex, verticesX: COLS, verticesY: ROWS });
    this.mesh.geometry.batchMode = 'no-batch';
    this.mesh.autoResize = false;
    this.mesh.position.set(-tex.width / 2, -tex.height);
    this.rest = Float32Array.from(this.mesh.geometry.positions);
    const figure = new Container();
    figure.scale.set(this.baseScale);
    figure.addChild(this.mesh);
    this.body.addChild(figure);

    const w = Math.min(tex.width * this.baseScale, heightPx * 0.9);
    const shadow = new Sprite(shadowTex);
    shadow.anchor.set(0.5);
    shadow.width = w * 1.05;
    shadow.height = w * 0.34;
    shadow.tint = 0x000000;
    shadow.alpha = 0.75;
    // Indicador de equipo: elipse aliada, rombo rival (legible también sin color).
    const ring = new Graphics();
    const rw = w * 0.5;
    if (foe) ring.poly([0, -rw * 0.32, rw, 0, 0, rw * 0.32, -rw, 0]).stroke({ width: 3, color });
    else ring.ellipse(0, 0, rw, rw * 0.32).stroke({ width: 3, color });
    this.root.addChild(shadow, ring, this.body, this.hp, this.pips, this.deployRing);
  }

  /** Posición del arma o boca de disparo, en coordenadas del mapa, y su altura sobre el suelo. */
  muzzle(): { x: number; y: number; height: number } {
    const w = this.tex.width * this.baseScale;
    return { x: this.root.x + this.facing * this.visual.muzzle[0] * w, y: this.root.y, height: this.visual.muzzle[1] * this.heightPx };
  }

  /** Inicia el golpe o disparo hacia (tx, ty). */
  attack(tx: number, ty: number): void {
    const dx = tx - this.root.x;
    const dy = ty - this.root.y;
    if (Math.abs(dx) > 2) this.facing = dx > 0 ? 1 : -1;
    const d = Math.hypot(dx, dy) || 1;
    this.lunge = { x: dx / d, y: dy / d };
    this.strikeDur = this.visual.attack === 'slam' ? 0.36 : this.visual.attack === 'bow' ? 0.24 : 0.26;
    this.strikeT = this.strikeDur;
    // Follow-through: el golpe empuja la parte alta hacia delante.
    const kick = this.visual.attack === 'bow' ? -0.6 : this.visual.attack === 'slam' ? 2.2 : 1.6;
    this.drag.vel = Math.max(-3, Math.min(3, this.drag.vel + kick));
    if (this.visual.attack === 'slam') this.bob.vel = Math.max(-4, this.bob.vel - 3);
  }

  hit(): void {
    this.hitT = 0.16;
    this.drag.vel = Math.max(-3, this.drag.vel - 1.2);
  }

  /** Congelada por un evento del mapa: la animación se detiene en seco y la figura toma un tono helado. */
  private frozenAt: number | null = null;

  update(dt: number, time: number, e: Entity, world: World, x: number, y: number, movedPx: number): void {
    if (e.frozenTicks > 0) {
      this.frozenAt ??= time;
      time = this.frozenAt;
      dt = 0;
      movedPx = 0;
    } else this.frozenAt = null;
    const dxPx = x - this.root.x;
    this.root.position.set(x, y);
    const H = this.heightPx;

    // Invocación: cada Llama entra a su manera.
    if (e.deployTimer > 0) {
      const p = 1 - e.deployTimer / world.rules.deployDelay;
      this.enter(p, time);
      const R = H * 0.21;
      this.deployRing.clear().moveTo(0, -R).arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p).stroke({ width: 4, color: this.color });
      this.drawHp(e);
      this.deform(time, 0, 0);
      return;
    }
    if (this.wasDeploying) {
      this.wasDeploying = false;
      this.deployRing.clear();
      this.body.position.set(0, 0);
      this.body.tint = 0xffffff;
      this.bob.vel -= 4; // aterriza con un pequeño rebote
      this.onArrive(x, y, H);
    }
    this.root.alpha = e.stealthed ? (e.team === 0 ? 0.45 : 0) : 1;

    // Hacia dónde mira: a su objetivo si está atacando; si no, hacia donde camina.
    const dxs = e.pos.x - e.prevPos.x;
    const target = e.targetId != null ? world.index.get(e.targetId) : undefined;
    let windup = 0;
    if (target && !target.dead) {
      const gap = Math.hypot(target.pos.x - e.pos.x, target.pos.y - e.pos.y) - e.radius - target.radius;
      if (gap <= e.range + 0.05) {
        if (Math.abs(target.pos.x - e.pos.x) > 0.05) this.facing = target.pos.x > e.pos.x ? 1 : -1;
        windup = Math.max(0, 1 - e.attackCooldown / WINDUP);
      } else if (Math.abs(dxs) > 0.002) this.facing = dxs > 0 ? 1 : -1;
    } else if (Math.abs(dxs) > 0.002) this.facing = dxs > 0 ? 1 : -1;

    // Velocidad suavizada y mezcla andar/reposo (transiciones sin saltos).
    const inst = dt > 0 ? movedPx / dt : 0;
    this.speed += (inst - this.speed) * Math.min(1, dt * 10);
    const moving = this.speed > H * 0.15;
    this.moveBlend += ((moving ? 1 : 0) - this.moveBlend) * Math.min(1, dt * 7);

    // Ciclo de paso: una zancada completa cada ~0,75 alturas recorridas. Polvo en cada apoyo.
    if (movedPx > 0) {
      this.phase += (movedPx / (H * 0.75)) * Math.PI * 2;
      const sign = Math.sign(Math.sin(this.phase));
      if (sign !== this.lastStepSign && this.lastStepSign !== 0) {
        this.onStep(x, y, H);
        this.bob.vel += 1.2;
      }
      this.lastStepSign = sign;
    }

    // Muelles: la parte alta se arrastra contra la marcha; el cuerpo rebota al apoyar.
    const fwd = (dxPx * this.facing) / Math.max(dt, 1e-3);
    const dragTarget = -Math.max(-0.14, Math.min(0.14, fwd / (H * 7))) + Math.sin(time * 1.3 + this.seed) * 0.01;
    this.drag.step(dragTarget, dt);
    this.bob.step(0, dt);

    // Gesto de ataque: anticipación (inclinarse atrás) y golpe (doblarse adelante) como inclinación del cuerpo.
    let leanTarget = 0;
    let sx = 1;
    let sy = 1;
    let ox = 0;
    let oy = 0;
    const w = windup * windup;
    switch (this.visual.attack) {
      case 'slash': leanTarget -= 0.2 * w; break;
      case 'slam': leanTarget -= 0.16 * w; sy += 0.08 * w; sx -= 0.04 * w; break;
      case 'bow': leanTarget -= 0.08 * w; sx -= 0.05 * w; break;
      case 'throw': leanTarget -= 0.22 * w; break;
      case 'stab': leanTarget -= 0.1 * w; sy -= 0.07 * w; break;
      case 'bite': sy -= 0.12 * w; sx += 0.08 * w; break;
      case 'cast': sy += 0.05 * w; break;
    }
    if (this.strikeT > 0) {
      this.strikeT = Math.max(0, this.strikeT - dt);
      const k = 1 - this.strikeT / this.strikeDur;
      const s = Math.sin(Math.min(1, k * 1.7) * Math.PI) * (k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4);
      const lx = Math.abs(this.lunge.x);
      switch (this.visual.attack) {
        case 'slash': leanTarget += 0.38 * s; ox += 14 * s * lx; oy += this.lunge.y * 8 * s; break;
        case 'slam': leanTarget += 0.32 * s; sy -= 0.14 * s; sx += 0.1 * s; break;
        case 'bow': ox -= 6 * s; leanTarget += 0.04 * s; break;
        case 'throw': leanTarget += 0.32 * s; ox += 8 * s; break;
        case 'stab': ox += 18 * s * lx; oy += this.lunge.y * 12 * s; leanTarget += 0.12 * s; break;
        case 'bite': oy -= 8 * s; ox += 8 * s; sy += 0.1 * s; break;
        case 'cast': sy += 0.08 * s; break;
      }
    }
    // Al andar, ligera inclinación hacia delante.
    leanTarget += 0.06 * this.moveBlend;
    const lean = this.lean.step(leanTarget, dt);

    // Respiración global sutil (aplastamiento/estiramiento) y rebote del paso.
    const breathe = Math.sin(time * 2.2 + this.seed) * 0.012 * (1 - this.moveBlend);
    sy += breathe + this.bob.value * 0.03;
    sx -= breathe * 0.5 + this.bob.value * 0.015;

    if (this.hitT > 0) {
      this.hitT = Math.max(0, this.hitT - dt);
      ox += Math.sin(time * 90) * 3 * (this.hitT / 0.16);
    }
    const slowed = e.modifiers.some((m) => m.stat === 'moveSpeed' && m.multiplier < 1);
    this.body.tint = this.frozenAt !== null ? 0xa9d8ff : this.hitT > 0.06 ? 0xff9c9c : slowed ? 0xc4e6ff : 0xffffff;

    this.body.scale.set(sx * this.facing, sy);
    this.body.position.set(ox * this.facing, oy);
    this.body.rotation = 0;
    this.deform(time, lean, this.moveBlend);

    this.drawHp(e);
    const stacks = e.abilities.reduce((s, a) => Math.max(s, Number(a.state.stacks ?? 0)), 0);
    if (stacks !== this.lastPips) {
      this.lastPips = stacks;
      this.pips.clear();
      for (let i = 0; i < stacks; i++) this.pips.circle((i - (stacks - 1) / 2) * 12, -H - 22, 4).fill(0xfb923c).stroke({ width: 1.5, color: 0x3a1005 });
    }
  }

  /** Entrada en el campo según la Llama (p = progreso de la invocación, 0 → 1). */
  private enter(p: number, time: number): void {
    const H = this.heightPx;
    const f = this.facing;
    switch (this.flame) {
      case 'amber': {
        // Cae del cielo envuelta en fuego.
        const fall = Math.max(0, 1 - p / 0.85);
        this.root.alpha = Math.min(1, p * 3);
        this.body.position.set(0, -fall * fall * H * 2.2);
        const stretch = 1 + fall * 0.25;
        this.body.scale.set(f / Math.sqrt(stretch), stretch);
        this.body.tint = fall > 0.05 ? 0xffc48a : 0xffffff;
        break;
      }
      case 'cobalt': {
        // Se cristaliza: empieza de hielo blanco y crece hacia arriba.
        const g = Math.min(1, p / 0.8);
        this.root.alpha = 0.5 + 0.5 * g;
        this.body.position.set(0, 0);
        this.body.scale.set(f * (0.85 + 0.15 * g), 0.15 + 0.85 * (1 - Math.pow(1 - g, 3)));
        this.body.tint = p < 0.85 ? 0xd6f3ff : 0xffffff;
        break;
      }
      case 'jade': {
        // Brota del suelo como una planta, con un leve rebote al final.
        const g = Math.min(1, p / 0.9);
        const over = g < 1 ? 1 - Math.pow(1 - g, 3) + Math.sin(g * Math.PI) * 0.12 : 1;
        this.root.alpha = 0.6 + 0.4 * g;
        this.body.position.set(0, 0);
        this.body.scale.set(f * (0.5 + 0.5 * g), over);
        this.body.tint = 0xe2ffd0;
        break;
      }
      case 'ash': {
        // Se materializa entre sombras, parpadeando.
        const flicker = Math.sin(time * 40) * 0.25 * (1 - p);
        this.root.alpha = Math.max(0, Math.min(1, p * 1.1 + flicker));
        this.body.position.set(0, 0);
        this.body.scale.set(f, 1);
        this.body.tint = p < 0.85 ? 0x8b5cf6 : 0xffffff;
        break;
      }
    }
  }

  /** Deforma la malla según el estado de animación. Coordenadas en píxeles de la textura. */
  private deform(time: number, lean: number, walk: number): void {
    const W = this.tex.width;
    const Ht = this.tex.height;
    const pos = this.mesh.geometry.positions;
    const rest = this.rest;
    const sinP = Math.sin(this.phase);
    const cosP = Math.cos(this.phase);
    const drag = this.drag.value;
    const breath = Math.sin(time * 2.2 + this.seed);
    for (let i = 0; i < rest.length; i += 2) {
      const x0 = rest[i];
      const y0 = rest[i + 1];
      const u = x0 / W;
      const h = 1 - y0 / Ht; // 0 = pies, 1 = cabeza
      let dx = 0;
      let dy = 0;

      // Piernas: zancada alterna (cada mitad de la figura avanza cuando la otra retrocede) y elevación del pie.
      const leg = 1 - smooth(0.0, 0.42, h);
      if (walk > 0.001 && leg > 0) {
        const side = u < 0.5 ? 1 : -1;
        dx += sinP * side * 0.075 * W * leg * walk;
        dy -= Math.max(0, cosP * side) * 0.05 * Ht * leg * walk * smooth(0.0, 0.15, h + 0.05);
      }
      // Cadera y torso: el peso baja al apoyar y el torso contrarrota respecto a las piernas.
      const upper = smooth(0.3, 0.55, h);
      dy += Math.abs(sinP) * 0.028 * Ht * upper * walk;
      dx -= sinP * 0.02 * W * (h - 0.4) * upper * walk;

      // Inclinación del cuerpo (gesto de ataque y marcha): se dobla desde los pies, no gira rígido.
      dx += lean * Ht * h * h * 0.9;
      // Movimiento secundario: pelo, capas y armas altas se arrastran y rebotan (crece con la altura).
      dx += drag * W * h * h * h * 1.4;
      // Respiración: el pecho se expande ligeramente.
      const chest = Math.max(0, 1 - Math.abs(h - 0.66) / 0.18);
      dx += (u - 0.5) * W * 0.03 * breath * chest * (1 - walk * 0.7);
      // Viento: la parte más alta ondea.
      dx += Math.sin(time * 3.1 + u * 5 + this.seed) * 0.007 * W * Math.pow(h, 4);
      dy += Math.cos(time * 2.7 + u * 4 + this.seed) * 0.004 * Ht * Math.pow(h, 4);

      pos[i] = x0 + dx;
      pos[i + 1] = y0 + dy;
    }
    this.mesh.geometry.getBuffer('aPosition').update();
  }

  private drawHp(e: Entity): void {
    const hp = Math.round(e.hp);
    if (hp === this.lastHp) return;
    this.lastHp = hp;
    const g = this.hp;
    g.clear();
    if (e.hp >= e.maxHp && e.kind !== 'building') return;
    const w = Math.max(34, this.heightPx * 0.55);
    const y = -this.heightPx - 12;
    g.roundRect(-w / 2 - 1, y - 1, w + 2, 9, 3).fill({ color: 0x05070f, alpha: 0.85 });
    g.roundRect(-w / 2, y, w * Math.max(0, e.hp / e.maxHp), 7, 2).fill(this.color);
  }

  /** Rompe la figura en pedazos con física: caen, rebotan, ruedan y se desvanecen. */
  shatter(fx: PhysicsFx): void {
    const cols = 4;
    const rows = 6;
    const t = this.tex;
    const fw = t.frame.width / cols;
    const fh = t.frame.height / rows;
    const s = this.baseScale * Math.abs(this.body.scale.y);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const piece = new Texture({ source: t.source, frame: new Rectangle(t.frame.x + c * fw, t.frame.y + r * fh, fw, fh) });
        const cx = (c + 0.5) * fw - t.frame.width / 2;
        const cy = t.frame.height - (r + 0.5) * fh;
        const out = cx / (t.frame.width / 2);
        fx.add({
          tex: piece,
          x: this.root.x + cx * s * this.facing,
          y: this.root.y + (Math.random() - 0.5) * 6,
          z: cy * s,
          vx: out * 160 * this.facing + (Math.random() - 0.5) * 120,
          vy: (Math.random() - 0.5) * 90,
          vz: 120 + Math.random() * 220,
          vrot: (Math.random() - 0.5) * 12,
          scale: s,
          gravity: 1300,
          bounce: 0.38,
          friction: 4,
          life: 2 + Math.random() * 0.9,
          fade: 0.7,
          anchor: 0.5,
        });
      }
    }
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }
}
