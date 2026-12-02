/**
 * Efectos visuales del evento de la arena Cobalto: CONGELACIÓN (referencia: docs/referencias/evento-cobalto.webp).
 *
 * Solo LEE el estado de la partida (world.mapEvent y frozenTicks de cada tropa) y los eventos 'frozen',
 * 'thawed' y 'death': nunca cambia nada de la simulación. Fases (segundos desde el inicio de la activación):
 *  1. Aviso (0–0,5): el ambiente se tiñe de azul frío, empieza a nevar y el suelo vibra un poco.
 *  2. Carga (0,5–1,0): escarcha sobre el terreno, partículas de hielo en el aire, brillo azul en el centro.
 *  3. Expansión (1,0–1,5): onda circular que recorre la arena exactamente al ritmo de la onda lógica.
 *  4. Congelación (3 s por tropa): capa de hielo translúcida que deja ver la silueta, con cristales y destellos.
 *  5. Resquebrajamiento (último 0,6 s de cada tropa): grietas, destellos y fragmentos.
 *  6. Recuperación: el hielo estalla en esquirlas y el escenario vuelve poco a poco a su luz normal.
 */
import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import { FROST, type GameEvent, type World } from '../../../sim';
import { MAP_SIZE } from '../../ambient/biomes';
import type { Projection } from '../../maps/projection';
import type { CombatFx } from '../CombatFx';
import { ArenaEventView, clamp01, rand, type EventViewDeps } from './ArenaEventView';
import { frostPatch, iceShell, iceSpike, softRing } from './eventTextures';

const ICE = [0xe0f7ff, 0xbae6fd, 0x7dd3fc, 0xffffff];

/** Capa de hielo de una tropa congelada. */
class IceShell {
  readonly root = new Container();
  private readonly cracks = new Graphics();
  private readonly gleam: Sprite;
  private age = 0;
  private crackLevel = 0;
  private sparkT = rand(0.1, 0.5);

  private readonly block: Sprite;

  constructor(readonly entityId: number, readonly h: number, glow: Texture) {
    // Bloque de hielo de la lámina: cristal facetado y translúcido que envuelve a la tropa entera (se ve su silueta).
    this.block = new Sprite(iceShell(h, entityId % 3));
    this.block.anchor.set(0.5, 1);
    this.block.position.set(0, h * 0.08);
    this.block.alpha = 0.92;
    // Escarcha a sus pies.
    const base = new Sprite(frostPatch(entityId % 4));
    base.anchor.set(0.5);
    base.width = h * 1.4;
    base.height = h * 0.45;
    base.position.set(0, 2);
    base.alpha = 0.9;
    this.gleam = new Sprite(glow);
    this.gleam.anchor.set(0.5);
    this.gleam.blendMode = 'add';
    this.gleam.tint = 0x9fdcff;
    this.gleam.width = this.gleam.height = h * 1.5;
    this.gleam.position.set(0, -h * 0.55);
    this.gleam.alpha = 0.3;
    this.root.addChild(base, this.gleam, this.block, this.cracks);
    this.root.scale.set(1, 0);
  }

  /** `left` = segundos de congelación que le quedan. */
  update(dt: number, time: number, left: number, combat: CombatFx): void {
    this.age += dt;
    // Crece desde el suelo en 0,22 s con un pequeño rebote.
    const g = clamp01(this.age / 0.25);
    this.root.scale.set(1 + (1 - g) * 0.2, g < 1 ? g * (1.14 - 0.14 * g) : 1);
    this.gleam.alpha = 0.22 + 0.12 * Math.sin(time * 3 + this.entityId);
    this.block.alpha = 0.86 + 0.08 * Math.sin(time * 2 + this.entityId);
    // Destellos sueltos.
    this.sparkT -= dt;
    if (this.sparkT <= 0) {
      this.sparkT = rand(0.35, 0.8);
      combat.star(this.root.x + rand(-0.4, 0.4) * this.h * 0.8, this.root.y, rand(0.2, 1) * this.h, 0xffffff, rand(0.5, 0.9));
    }
    // Fase 5: grietas en los últimos 0,6 s.
    const crack = left < 0.6 ? Math.ceil((0.6 - left) / 0.15) : 0;
    if (crack > this.crackLevel) {
      this.crackLevel = crack;
      this.addCrack();
      combat.physics.burst(this.root.x, this.root.y, this.h * rand(0.3, 0.8), 3, {
        tex: combat.physics.tex.shard, tint: ICE[crack % ICE.length], speed: 90, up: 160, life: [0.4, 0.7], scale: 0.5, gravity: 900, bounce: 0.2,
      });
    }
    if (crack > 0) this.root.x += Math.sin(time * 80) * 0.8 * crack * 0.3;
  }

  private addCrack(): void {
    const w = this.h * 0.45;
    let x = rand(-0.6, 0.6) * w;
    let y = -this.h * rand(0.35, 1.15);
    const pts = [x, y];
    for (let i = 0; i < 4; i++) {
      x += rand(-0.25, 0.25) * w;
      y += rand(0.08, 0.16) * this.h;
      pts.push(x, y);
    }
    this.cracks.poly(pts.map((v, i) => (i % 2 ? v + 1.5 : v + 1)), false).stroke({ width: 3, color: 0x1e3a8a, alpha: 0.55, cap: 'round', join: 'miter' });
    this.cracks.poly(pts, false).stroke({ width: 2.4, color: 0xffffff, alpha: 1, cap: 'round', join: 'miter' });
    // Ramita.
    const m = 2 * 2;
    this.cracks.moveTo(pts[m], pts[m + 1]).lineTo(pts[m] + rand(-0.3, 0.3) * w, pts[m + 1] + rand(0.05, 0.15) * this.h).stroke({ width: 1.6, color: 0xffffff, alpha: 0.9 });
  }

  /** Fase 6: el hielo estalla en esquirlas. */
  shatter(combat: CombatFx): void {
    const { x, y } = this.root;
    combat.flash(x, y, this.h * 0.5, 0xe0f7ff, 1.1, 0.25);
    for (let i = 0; i < 16; i++) {
      combat.physics.add({
        tex: combat.physics.tex.shard, x: x + rand(-0.4, 0.4) * this.h * 0.8, y: y + rand(-3, 3), z: rand(0.1, 1) * this.h,
        vx: rand(-170, 170), vy: rand(-60, 60), vz: rand(80, 260), vrot: rand(-14, 14), rot: rand(0, 6.3),
        tint: ICE[i % ICE.length], scale: rand(0.5, 0.95), gravity: 1100, bounce: 0.3, friction: 5, life: rand(0.7, 1.2), fade: 0.4,
      });
    }
  }

  destroy(): void {
    this.root.destroy({ children: true });
  }
}

export class FrostEventView extends ArenaEventView {
  private readonly wave = new Graphics();
  private readonly core: Sprite;
  private frostPatches: { s: Sprite; sx: number; sy: number; on: number }[] = [];
  /** Muro de carámbanos que avanza con la onda (sprites reutilizados). */
  private readonly spikeWall: { s: Sprite; a: number; h: number; ph: number }[] = [];
  private readonly ringSprite: Sprite;
  private shells = new Map<number, IceShell>();
  private tintA = 0;
  private lastActivation = -1;
  private snowAcc = 0;
  private glitterAcc = 0;
  private readonly proj: Projection;
  private readonly combat: CombatFx;
  private readonly units: Container;
  private readonly glow: Texture;
  private readonly reduced: boolean;

  constructor(d: EventViewDeps) {
    super(d);
    ({ proj: this.proj, combat: this.combat, units: this.units, glow: this.glow, reduced: this.reduced } = d);
    this.tintColor = 0x8cc4ff;
    this.core = new Sprite(this.glow);
    this.core.anchor.set(0.5);
    this.core.blendMode = 'add';
    this.core.tint = 0x8fd6ff;
    this.core.alpha = 0;
    this.ringSprite = new Sprite(softRing());
    this.ringSprite.anchor.set(0.5);
    this.ringSprite.blendMode = 'add';
    this.ringSprite.tint = 0x7cc8ff;
    this.ringSprite.alpha = 0;
    this.air.addChild(this.core);
    this.ground.addChild(this.ringSprite, this.wave);
    // Carámbanos del muro: tantos como quepan alrededor del anillo.
    const n = this.reduced ? 40 : 84;
    for (let i = 0; i < n; i++) {
      const sp = new Sprite(iceSpike());
      sp.anchor.set(0.5, 1);
      sp.visible = false;
      this.units.addChild(sp);
      this.spikeWall.push({ s: sp, a: (i / n) * Math.PI * 2 + rand(-0.03, 0.03), h: rand(0.6, 1.25), ph: rand(0, 6.3) });
    }
  }

  private getUnit(id: number) {
    return this.d.getUnit(id);
  }

  /** Eventos del paso: crea y rompe las capas de hielo. */
  handle(events: GameEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'frozen') {
        if (this.shells.has(ev.entityId)) continue;
        const v = this.getUnit(ev.entityId);
        if (!v) continue;
        const shell = new IceShell(ev.entityId, v.height, this.glow);
        shell.root.position.set(v.x, v.y);
        shell.root.zIndex = v.y + 0.5;
        this.units.addChild(shell.root);
        this.shells.set(ev.entityId, shell);
        this.combat.flash(v.x, v.y, v.height * 0.5, 0xbae6fd, 0.9, 0.2);
      } else if (ev.type === 'thawed' || ev.type === 'death') {
        const shell = this.shells.get(ev.entityId);
        if (!shell) continue;
        shell.shatter(this.combat);
        shell.destroy();
        this.shells.delete(ev.entityId);
      }
    }
  }

  /** Devuelve la sacudida de cámara que pide el evento en este fotograma. */
  update(world: World, alpha: number, dt: number, time: number): number {
    const ev = world.mapEvent;
    let shake = 0;
    const active = ev?.activeSince != null;
    const t = active ? world.time + alpha * world.dt - ev!.activeSince! : Infinity;
    const P1 = FROST.warn;
    const P2 = P1 + FROST.charge;
    const P3 = P2 + FROST.expand;
    const P4 = P3 + FROST.freeze;

    if (active && ev!.activations !== this.lastActivation) {
      this.lastActivation = ev!.activations;
      this.startFrost();
    }

    // Tinte azul: sube en el aviso y la carga, se mantiene y baja en la recuperación.
    let target = 0;
    if (active) {
      if (t < P1) target = 0.1 * (t / P1);
      else if (t < P2) target = 0.1 + 0.1 * ((t - P1) / FROST.charge);
      else if (t < P3) target = 0.2;
      else if (t < P4) target = 0.16;
      else target = 0.16 * clamp01((FROST.total - t) / (FROST.total - P4));
    }
    this.tintA += (target - this.tintA) * Math.min(1, dt * 8);
    this.tintAmount = Math.min(1, this.tintA * 2.2);

    const cx = this.proj.x(ev?.center.x ?? 9);
    const cy = this.proj.y(ev?.center.y ?? 15);
    const density = this.reduced ? 0.4 : 1;

    // Nieve: empieza en el aviso, arrecia en la carga y amaina durante la congelación.
    if (active) {
      const rate = (t < P1 ? 30 : t < P3 ? 70 : t < P4 ? 25 : 8) * density;
      this.snowAcc += rate * dt;
      while (this.snowAcc >= 1) {
        this.snowAcc -= 1;
        this.combat.physics.add({
          tex: this.combat.physics.tex.soft, x: rand(0, MAP_SIZE.width), y: rand(0, MAP_SIZE.height), z: rand(120, 260),
          vx: rand(-30, 10), vy: 0, vz: rand(-70, -40), tint: 0xffffff, alpha: rand(0.6, 0.95), scale: rand(0.05, 0.1),
          gravity: 0, flutter: 18, life: rand(1.8, 2.6), fade: 0.6, ground: false,
        });
      }
      if (t < P1) shake = 1.5;
    }

    // Carga: escarcha en el suelo, cristales en el aire y brillo creciente en el centro.
    if (active && t >= P1 && t < P3) {
      const k = clamp01((t - P1) / FROST.charge);
      this.glitterAcc += 40 * density * dt;
      while (this.glitterAcc >= 1) {
        this.glitterAcc -= 1;
        this.combat.physics.add({
          tex: this.combat.physics.tex.star, x: rand(0, MAP_SIZE.width), y: rand(0, MAP_SIZE.height), z: rand(5, 60),
          vx: 0, vy: 0, vz: rand(15, 40), tint: ICE[Math.floor(rand(0, 4))], additive: true, alpha: 0.9, scale: rand(0.3, 0.6), scaleTo: 0.05,
          gravity: -10, life: rand(0.6, 1.1), ground: false,
        });
      }
      this.core.position.set(cx, cy);
      this.core.width = this.core.height = 80 + 260 * k;
      // Remolinos de energía gélida que giran y se cierran sobre el centro (fase de carga de la lámina).
      this.wave.clear();
      for (let i = 0; i < 4; i++) {
        const base = time * 3.2 + (i * Math.PI) / 2;
        const rad = this.proj.unit * (7 - 4 * k) * (0.85 + i * 0.1);
        const pts: number[] = [];
        for (let j = 0; j <= 16; j++) {
          const a = base + (j / 16) * 1.6;
          pts.push(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.5);
        }
        this.wave.poly(pts, false).stroke({ width: 10, color: 0x3b9dff, alpha: 0.18 * k, cap: 'round' });
        this.wave.poly(pts, false).stroke({ width: 3.5, color: 0xbfe9ff, alpha: 0.85 * k, cap: 'round' });
      }
      this.core.alpha = 0.25 + 0.5 * k;
      shake = 2 + 2 * k;
    } else {
      this.core.alpha = Math.max(0, this.core.alpha - dt * 2.5);
    }

    // Expansión: la onda dibujada sigue exactamente al radio lógico de la simulación.
    if (!(active && t >= P1 && t < P2)) this.wave.clear();
    if (active && t >= P2 && t < P3 + 0.25) {
      const k = clamp01((t - P2) / FROST.expand);
      const R = k * this.fullRadius(world);
      const fade = t < P3 ? 1 : 1 - (t - P3) / 0.25;
      this.drawWave(world, R, fade, time);
      if (t < P3) shake = 6;
      // La escarcha aparece donde ya ha pasado la onda.
      for (const p of this.frostPatches) if (!p.on && Math.hypot(p.sx - (ev?.center.x ?? 9), p.sy - (ev?.center.y ?? 15)) <= R) p.on = 1;
    } else {
      for (const w of this.spikeWall) w.s.visible = false;
      this.ringSprite.alpha = Math.max(0, this.ringSprite.alpha - dt * 3);
    }
    for (const p of this.frostPatches) if (p.on && active && t < P4) p.s.alpha = Math.min(0.85, p.s.alpha + dt * 3);

    // Recuperación: la escarcha se funde poco a poco.
    if (!active || t > P4) {
      for (const p of this.frostPatches) p.s.alpha = Math.max(0, p.s.alpha - dt * 0.6);
      if (!active) this.clearPatches(false);
    }

    // Capas de hielo: siguen a su tropa (que no se mueve) y se agrietan al final.
    for (const [id, shell] of this.shells) {
      const e = world.index.get(id);
      const v = this.getUnit(id);
      if (!e || !v || e.frozenTicks <= 0) {
        shell.shatter(this.combat);
        shell.destroy();
        this.shells.delete(id);
        continue;
      }
      shell.root.position.set(v.x, v.y);
      shell.root.zIndex = v.y + 0.5;
      shell.update(dt, time, (e.frozenTicks - alpha) * world.dt, this.combat);
    }
    return shake;
  }

  private fullRadius(world: World): number {
    const ev = world.mapEvent!;
    const dx = Math.max(ev.center.x, world.arena.width - ev.center.x);
    const dy = Math.max(ev.center.y, world.arena.height - ev.center.y);
    return Math.hypot(dx, dy) + 1;
  }

  /**
   * Onda helada de la lámina: anillo de luz azul y, sobre él, un muro de carámbanos que brotan del suelo, se
   * alzan y se rompen mientras avanza. El radio es exactamente el de la onda lógica.
   */
  private drawWave(world: World, R: number, fade: number, time: number): void {
    const ev = world.mapEvent!;
    const g = this.wave;
    const ring = (r: number): number[] => {
      const pts: number[] = [];
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        pts.push(this.proj.x(ev.center.x + Math.cos(a) * r), this.proj.y(ev.center.y + Math.sin(a) * r));
      }
      return pts;
    };
    // Zona ya helada (dentro del anillo): velo azul claro.
    if (R > 0.6) g.poly(ring(R)).fill({ color: 0xcfe9ff, alpha: 0.1 * fade });
    // Anillo luminoso (sprite suave, en perspectiva).
    const rx = Math.abs(this.proj.x(ev.center.x + R) - this.proj.x(ev.center.x - R)) / 2;
    const ry = Math.abs(this.proj.y(ev.center.y + R) - this.proj.y(ev.center.y - R)) / 2;
    this.ringSprite.position.set(this.proj.x(ev.center.x), this.proj.y(ev.center.y));
    this.ringSprite.width = rx * 2.12;
    this.ringSprite.height = ry * 2.12;
    this.ringSprite.alpha = 0.7 * fade;
    g.poly(ring(R)).stroke({ width: 3, color: 0xffffff, alpha: 0.9 * fade });
    // Muro de carámbanos sobre el anillo (solo los que caen dentro del campo).
    const unit = this.proj.unit;
    for (const w of this.spikeWall) {
      const sx = ev.center.x + Math.cos(w.a) * R;
      const sy = ev.center.y + Math.sin(w.a) * R;
      const inside = sx > 0.2 && sy > 0.2 && sx < world.arena.width - 0.2 && sy < world.arena.height - 0.2;
      w.s.visible = inside && fade > 0.02;
      if (!w.s.visible) continue;
      const x = this.proj.x(sx);
      const y = this.proj.y(sy);
      const grow = 0.75 + 0.25 * Math.sin(time * 14 + w.ph);
      w.s.position.set(x, y);
      w.s.zIndex = y;
      w.s.height = unit * 2.6 * w.h * grow * (0.4 + 0.6 * fade);
      w.s.width = unit * 0.8 * w.h;
      w.s.rotation = Math.cos(w.a) * 0.25;
      w.s.alpha = Math.min(1, fade * 1.2);
    }
  }

  private startFrost(): void {
    this.clearPatches(true);
    // Escarcha cristalina repartida por el campo; se revela cuando la onda pasa por encima.
    const n = this.reduced ? 18 : 36;
    for (let i = 0; i < n; i++) {
      const s = new Sprite(frostPatch(i % 4));
      s.anchor.set(0.5);
      const sx = rand(0.5, 17.5);
      const sy = rand(1, 29);
      s.position.set(this.proj.x(sx), this.proj.y(sy));
      s.width = rand(130, 260);
      s.height = s.width * 0.5;
      s.alpha = 0;
      this.ground.addChildAt(s, 0);
      this.frostPatches.push({ s, sx, sy, on: 0 });
    }
  }

  private clearPatches(force: boolean): void {
    if (!force && this.frostPatches.some((p) => p.s.alpha > 0)) return;
    for (const p of this.frostPatches) p.s.destroy();
    this.frostPatches = [];
  }

  destroy(): void {
    for (const s of this.shells.values()) s.destroy();
    this.shells.clear();
    this.clearPatches(true);
    for (const w of this.spikeWall) w.s.destroy();
    super.destroy();
  }
}
