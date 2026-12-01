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
import { FROST, type GameEvent, type World } from '../../sim';
import { MAP_SIZE } from '../ambient/biomes';
import type { Projection } from '../maps/projection';
import type { CombatFx } from './CombatFx';

const ICE = [0xe0f7ff, 0xbae6fd, 0x7dd3fc, 0xffffff];
const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** Capa de hielo de una tropa congelada. */
class IceShell {
  readonly root = new Container();
  private readonly shell = new Graphics();
  private readonly cracks = new Graphics();
  private readonly gleam: Sprite;
  private age = 0;
  private crackLevel = 0;
  private sparkT = rand(0.1, 0.5);

  constructor(readonly entityId: number, readonly h: number, glow: Texture) {
    const w = h * 0.4;
    const top = -h * 1.08;
    // Bloque de hielo facetado: más ancho abajo, punta irregular arriba. Relleno muy translúcido.
    const pts = [-w * 0.95, 0, -w, top * 0.45, -w * 0.7, top * 0.82, -w * 0.25, top, w * 0.2, top * 0.93, w * 0.75, top * 0.8, w, top * 0.42, w * 0.92, 0];
    const s = this.shell;
    s.poly(pts).fill({ color: 0xa5ddff, alpha: 0.3 });
    s.poly(pts).stroke({ width: 2.4, color: 0xe6f8ff, alpha: 0.9, join: 'round' });
    // Facetas interiores y reflejos.
    s.moveTo(-w * 0.25, top).lineTo(-w * 0.1, top * 0.5).lineTo(-w * 0.95, 0).stroke({ width: 1.4, color: 0xffffff, alpha: 0.35 });
    s.moveTo(w * 0.75, top * 0.8).lineTo(w * 0.15, top * 0.45).lineTo(w * 0.92, 0).stroke({ width: 1.4, color: 0xffffff, alpha: 0.3 });
    s.moveTo(-w * 0.1, top * 0.5).lineTo(w * 0.15, top * 0.45).stroke({ width: 1.2, color: 0xffffff, alpha: 0.3 });
    s.poly([-w * 0.78, top * 0.7, -w * 0.62, top * 0.86, -w * 0.5, top * 0.3, -w * 0.66, top * 0.2]).fill({ color: 0xffffff, alpha: 0.35 });
    // Cristales pequeños en la base.
    for (const [x, sz] of [[-w * 1.05, 0.22], [-w * 0.55, 0.14], [w * 0.6, 0.18], [w * 1.08, 0.26]] as const) {
      const ch = h * sz;
      s.poly([x - ch * 0.22, 2, x, -ch, x + ch * 0.22, 2]).fill({ color: 0xcdeeff, alpha: 0.75 }).stroke({ width: 1.2, color: 0xffffff, alpha: 0.8 });
    }
    // Escarcha en el suelo, bajo el bloque.
    s.ellipse(0, 1, w * 1.35, h * 0.12).fill({ color: 0xe6f6ff, alpha: 0.35 });
    this.gleam = new Sprite(glow);
    this.gleam.anchor.set(0.5);
    this.gleam.blendMode = 'add';
    this.gleam.tint = 0x9fdcff;
    this.gleam.width = this.gleam.height = h * 1.1;
    this.gleam.position.set(0, top * 0.5);
    this.gleam.alpha = 0.25;
    this.root.addChild(this.gleam, this.shell, this.cracks);
    this.root.scale.set(1, 0);
  }

  /** `left` = segundos de congelación que le quedan. */
  update(dt: number, time: number, left: number, combat: CombatFx): void {
    this.age += dt;
    // Crece desde el suelo en 0,22 s con un pequeño rebote.
    const g = clamp01(this.age / 0.22);
    this.root.scale.set(1 + (1 - g) * 0.15, g < 1 ? g * (1.12 - 0.12 * g) : 1);
    this.gleam.alpha = 0.2 + 0.1 * Math.sin(time * 3 + this.entityId);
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
    const w = this.h * 0.4;
    let x = rand(-0.6, 0.6) * w;
    let y = -this.h * rand(0.25, 0.95);
    const pts = [x, y];
    for (let i = 0; i < 4; i++) {
      x += rand(-0.25, 0.25) * w;
      y += rand(0.08, 0.16) * this.h;
      pts.push(x, y);
    }
    this.cracks.poly(pts, false).stroke({ width: 2.2, color: 0xffffff, alpha: 0.95, cap: 'round', join: 'round' });
    this.cracks.poly(pts.map((v, i) => (i % 2 ? v + 1.5 : v + 1)), false).stroke({ width: 1.2, color: 0x3b82f6, alpha: 0.6 });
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

export class FrostEventView {
  /** Bajo las figuras: escarcha y onda sobre el suelo. */
  readonly ground = new Container();
  /** Sobre la escena: tinte frío y brillo del centro. */
  readonly air = new Container();
  /**
   * Intensidad del tinte frío (0–1). BattleRenderer la aplica tiñendo la propia imagen del mapa: una capa
   * extra a pantalla completa estropeaba el dibujo de las figuras en algunos dispositivos.
   */
  tintAmount = 0;
  private readonly wave = new Graphics();
  private readonly core: Sprite;
  private frostPatches: Sprite[] = [];
  private shells = new Map<number, IceShell>();
  private tintA = 0;
  private lastActivation = -1;
  private snowAcc = 0;
  private glitterAcc = 0;
  private spikeAcc = 0;

  constructor(
    private readonly proj: Projection,
    private readonly combat: CombatFx,
    private readonly units: Container,
    private readonly glow: Texture,
    private readonly soft: Texture,
    private readonly reduced: boolean,
  ) {
    this.core = new Sprite(glow);
    this.core.anchor.set(0.5);
    this.core.blendMode = 'add';
    this.core.tint = 0x8fd6ff;
    this.core.alpha = 0;
    this.air.addChild(this.core);
    this.ground.addChild(this.wave);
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

  /** Lo pone BattleRenderer: posición y altura en pantalla de una tropa. */
  getUnit: (id: number) => { x: number; y: number; height: number } | null = () => null;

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
    this.tintAmount = this.tintA;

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
      for (const p of this.frostPatches) p.alpha = Math.max(p.alpha, 0.55 * k);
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
      this.core.alpha = 0.25 + 0.5 * k;
      shake = 2 + 2 * k;
    } else {
      this.core.alpha = Math.max(0, this.core.alpha - dt * 2.5);
    }

    // Expansión: la onda dibujada sigue exactamente al radio lógico de la simulación.
    this.wave.clear();
    if (active && t >= P2 && t < P3 + 0.25) {
      const k = clamp01((t - P2) / FROST.expand);
      const R = k * this.fullRadius(world);
      const fade = t < P3 ? 1 : 1 - (t - P3) / 0.25;
      this.drawWave(world, R, fade);
      if (t < P3) {
        shake = 6;
        this.spikeAcc += 50 * density * dt;
        while (this.spikeAcc >= 1) {
          this.spikeAcc -= 1;
          const a = rand(0, Math.PI * 2);
          const sx = (ev?.center.x ?? 9) + Math.cos(a) * R;
          const sy = (ev?.center.y ?? 15) + Math.sin(a) * R;
          if (sx < 0 || sy < 0 || sx > world.arena.width || sy > world.arena.height) continue;
          this.combat.spikes(this.proj.x(sx), this.proj.y(sy), 2, rand(0.5, 0.9), [0x7dd3fc, 0xe0f2fe, 0xbae6fd], 10);
        }
      }
    }

    // Recuperación: la escarcha se funde poco a poco.
    if (!active || t > P4) {
      for (const p of this.frostPatches) p.alpha = Math.max(0, p.alpha - dt * 0.6);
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

  /** Onda helada: anillo proyectado sobre la imagen del mapa, con halo, filo blanco y estela de escarcha. */
  private drawWave(world: World, R: number, fade: number): void {
    const ev = world.mapEvent!;
    const ring = (r: number): number[] => {
      const pts: number[] = [];
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        pts.push(this.proj.x(ev.center.x + Math.cos(a) * r), this.proj.y(ev.center.y + Math.sin(a) * r));
      }
      return pts;
    };
    const g = this.wave;
    if (R > 0.6) g.poly(ring(Math.max(0, R - 1.6))).fill({ color: 0xbfe6ff, alpha: 0.12 * fade });
    g.poly(ring(R)).stroke({ width: 26, color: 0x3b9dff, alpha: 0.18 * fade });
    g.poly(ring(R)).stroke({ width: 12, color: 0x7dd3fc, alpha: 0.5 * fade });
    g.poly(ring(R)).stroke({ width: 4, color: 0xffffff, alpha: 0.95 * fade });
    if (R > 1.2) g.poly(ring(R - 1)).stroke({ width: 2, color: 0xe0f2fe, alpha: 0.4 * fade });
  }

  private startFrost(): void {
    this.clearPatches(true);
    const n = this.reduced ? 14 : 28;
    for (let i = 0; i < n; i++) {
      const s = new Sprite(this.soft);
      s.anchor.set(0.5);
      s.tint = i % 3 ? 0xe8f6ff : 0xbfe3ff;
      s.position.set(rand(0.05, 0.95) * MAP_SIZE.width, rand(0.08, 0.92) * MAP_SIZE.height);
      s.width = rand(90, 220);
      s.height = s.width * rand(0.35, 0.55);
      s.alpha = 0;
      this.ground.addChildAt(s, 0);
      this.frostPatches.push(s);
    }
  }

  private clearPatches(force: boolean): void {
    if (!force && this.frostPatches.some((p) => p.alpha > 0)) return;
    for (const p of this.frostPatches) p.destroy();
    this.frostPatches = [];
  }

  destroy(): void {
    for (const s of this.shells.values()) s.destroy();
    this.shells.clear();
    this.clearPatches(true);
    this.ground.destroy({ children: true });
    this.air.destroy({ children: true });
  }
}
