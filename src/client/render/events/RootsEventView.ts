/**
 * Efectos de las RAÍCES ATRAPANTES de la arena Jade (referencia: lámina del usuario, ver docs/decisiones.md).
 * La inmovilización y el ataque más lento los aplica la simulación; aquí solo se dibuja. Las tropas atrapadas
 * siguen animándose (brazos, armas y ataques): las raíces solo envuelven las piernas, con forma distinta para
 * cada una y adaptada a su tamaño.
 *  1. Aviso (0–0,5 s): hojas y chispas verdes se levantan; el suelo se agita.
 *  2. Crecimiento (0,5–1,0 s): raíces que brotan del suelo y avanzan hacia las tropas que van a atrapar.
 *  3. Atrapamiento (1,0–1,2 s): se enroscan alrededor de las piernas.
 *  4. Efecto activo (5 s): las raíces se mecen; caen hojitas.
 *  5. Liberación (último 0,8 s): se aflojan y se retiran al suelo.
 *  6. Recuperación: desaparecen; el escenario vuelve a la normalidad.
 */
import { Container, Graphics, Sprite } from 'pixi.js';
import { leaf, rootStrand } from './eventTextures';
import { ROOTS, isImmuneTo, type GameEvent, type World } from '../../../sim';
import { MAP_SIZE } from '../../ambient/biomes';
import { ArenaEventView, clamp01, rand, type EventViewDeps, type UnitInfo } from './ArenaEventView';

const P1 = ROOTS.warn;
const P2 = P1 + ROOTS.grow;
const GREENS = [0x22c55e, 0x4ade80, 0x84cc16, 0xa3e635];
const BARK = { dark: 0x2c4a16, mid: 0x4f7d22, light: 0x8fca3e, glow: 0xb6f36a };

/** Un tallo de raíz: curva de Bézier cúbica en píxeles. */
interface Vine {
  p: number[]; // x0,y0, c1x,c1y, c2x,c2y, x1,y1
  width: number;
}

function bezier(p: number[], t: number): [number, number] {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [a * p[0] + b * p[2] + c * p[4] + d * p[6], a * p[1] + b * p[3] + c * p[5] + d * p[7]];
}

/** Dibuja la parte [0, upto] de un tallo, más gruesa en la base, con su filo de luz. */
function drawVine(g: Graphics, v: Vine, upto: number, alpha: number): void {
  const n = 14;
  const pts: number[] = [];
  for (let i = 0; i <= n; i++) {
    const [x, y] = bezier(v.p, (i / n) * upto);
    pts.push(x, y);
  }
  g.poly(pts, false).stroke({ width: v.width + 3, color: BARK.dark, alpha: 0.9 * alpha, cap: 'round', join: 'round' });
  g.poly(pts, false).stroke({ width: v.width, color: BARK.mid, alpha, cap: 'round', join: 'round' });
  g.poly(pts.map((q, i) => (i % 2 ? q - v.width * 0.25 : q)), false).stroke({ width: Math.max(1, v.width * 0.3), color: BARK.light, alpha: 0.85 * alpha, cap: 'round' });
}

/** Raíces enroscadas en las piernas de una tropa: una parte por detrás y otra por delante de la figura. */
class Snare {
  readonly back = new Container();
  readonly front = new Container();
  private readonly bg = new Graphics();
  private readonly fg = new Graphics();
  /** Raíces gruesas con corteza (lienzo) que suben abrazando la figura: unas detrás y otras delante. */
  private readonly strands: { s: Sprite; lean: number; phase: number }[] = [];
  private readonly loops: { y: number; rx: number; tilt: number; w: number; phase: number }[] = [];
  private readonly sprouts: { x: number; h: number; lean: number }[] = [];
  private age = 0;

  constructor(readonly id: number, readonly u: UnitInfo) {
    // Cada tropa con sus raíces: número de vueltas, altura, grosor e inclinación al azar y según su tamaño.
    const w = u.height * rand(0.26, 0.34);
    const turns = 2 + Math.floor(rand(0, 2.99));
    for (let i = 0; i < turns; i++) {
      this.loops.push({ y: -u.height * (0.06 + i * rand(0.09, 0.13)), rx: w * rand(0.85, 1.1) * (1 - i * 0.08), tilt: rand(-0.25, 0.25), w: rand(3.5, 6) * (u.height / 90), phase: rand(0, 6.3) });
    }
    const n = 3 + Math.floor(rand(0, 3));
    for (let i = 0; i < n; i++) this.sprouts.push({ x: rand(-1, 1) * w * 1.1, h: u.height * rand(0.15, 0.4), lean: rand(-0.5, 0.5) });
    this.back.addChild(this.bg);
    const m = 4 + Math.floor(rand(0, 3));
    for (let i = 0; i < m; i++) {
      const len = u.height * rand(0.4, 0.75);
      const thick = Math.max(6, u.height * rand(0.07, 0.11));
      const sp = new Sprite(rootStrand(Math.round(len / 8) * 8, Math.round(thick), i % 3 / 2, (id + i) % 4));
      sp.anchor.set(0.5, 1);
      const side = i % 2 ? 1 : -1;
      sp.position.set(side * w * rand(0.4, 1.05), rand(-2, 3));
      if (side > 0) sp.scale.x = -1;
      (i % 2 ? this.front : this.back).addChild(sp);
      this.strands.push({ s: sp, lean: side * rand(0.12, 0.4), phase: rand(0, 6.3) });
    }
    this.front.addChild(this.fg);
  }

  /** `left` = segundos que le quedan atrapada. */
  update(dt: number, time: number, left: number, x: number, y: number): void {
    this.age += dt;
    const grow = clamp01(this.age / 0.2);
    // Liberación: se aflojan y se retiran en el último 0,8 s.
    const loosen = left < ROOTS.release ? 1 - left / ROOTS.release : 0;
    const k = grow * (1 - loosen);
    this.back.position.set(x, y);
    this.front.position.set(x, y);
    this.back.zIndex = y - 0.2;
    this.front.zIndex = y + 0.3;
    this.draw(k, time, loosen);
  }

  private draw(k: number, time: number, loosen: number): void {
    const b = this.bg.clear();
    const f = this.fg.clear();
    for (const st of this.strands) {
      const e = 1 - (1 - k) * (1 - k);
      st.s.scale.y = e;
      st.s.alpha = Math.min(1, k * 2);
      st.s.rotation = st.lean * (1 + loosen * 1.5) + Math.sin(time * 1.8 + st.phase) * 0.04;
    }
    if (k <= 0.01) return;
    // Brotes que suben desde el suelo (por detrás).
    for (const s of this.sprouts) {
      const sway = Math.sin(time * 2 + s.x) * 0.15;
      drawVine(b, { p: [s.x, 2, s.x + (s.lean + sway) * s.h * 0.3, -s.h * 0.35 * k, s.x + (s.lean + sway) * s.h * 0.6, -s.h * 0.7 * k, s.x + (s.lean + sway) * s.h, -s.h * k], width: 3 }, 1, 0.95);
    }
    // Vueltas alrededor de las piernas: mitad de atrás y mitad de delante de la elipse.
    for (const l of this.loops) {
      const wob = Math.sin(time * 3 + l.phase) * 0.05;
      const ry = l.rx * 0.38;
      const yy = l.y * k + loosen * 6;
      const arc = (g: Graphics, from: number, to: number, a: number) => {
        const pts: number[] = [];
        for (let i = 0; i <= 12; i++) {
          const ang = from + ((to - from) * i) / 12;
          const px = Math.cos(ang) * l.rx * (1 + loosen * 0.3);
          const py = Math.sin(ang) * ry + px * (l.tilt + wob);
          pts.push(px, yy + py);
        }
        g.poly(pts, false).stroke({ width: l.w + 2.5, color: BARK.dark, alpha: 0.9 * a, cap: 'round', join: 'round' });
        g.poly(pts, false).stroke({ width: l.w, color: BARK.mid, alpha: a, cap: 'round', join: 'round' });
        g.poly(pts.map((q, i) => (i % 2 ? q - l.w * 0.3 : q)), false).stroke({ width: Math.max(1, l.w * 0.35), color: BARK.light, alpha: 0.8 * a, cap: 'round' });
      };
      arc(b, Math.PI, Math.PI * 2, k);
      arc(f, 0, Math.PI * k, k);
      // Hojitas en las raíces.
      const lx = Math.cos(l.phase) * l.rx;
      f.ellipse(lx, yy + Math.sin(l.phase) * ry - 3, 4, 2).fill({ color: GREENS[Math.floor(l.phase) % 4], alpha: k });
    }
  }

  destroy(): void {
    this.back.destroy();
    this.front.destroy();
  }
}

export class RootsEventView extends ArenaEventView {
  private readonly tendrils = new Graphics();
  private readonly glowG = new Graphics();
  private readonly snares = new Map<number, Snare>();
  /** Raíces del suelo que avanzan hacia cada tropa durante el crecimiento (relativas a su posición). */
  private growing: { id: number; vines: { ang: number; dist: number; bend: number; width: number; end: [number, number] }[] }[] = [];
  private lastActivation = -1;
  private leafAcc = 0;
  private readonly layer = new Container();

  constructor(d: EventViewDeps) {
    super(d);
    this.tintColor = 0xbfe8a8;
    this.glowG.blendMode = 'add';
    this.ground.addChild(this.glowG, this.tendrils, this.layer);
  }

  handle(events: GameEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'rooted') {
        const u = this.d.getUnit(ev.entityId);
        if (!u || this.snares.has(ev.entityId)) continue;
        const s = new Snare(ev.entityId, u);
        this.d.units.addChild(s.back, s.front);
        this.snares.set(ev.entityId, s);
        this.leaves(u.x, u.y, u.height * 0.3, 6);
      } else if (ev.type === 'released' || ev.type === 'death') {
        const s = this.snares.get(ev.entityId);
        if (!s) continue;
        this.leaves(s.back.x, s.back.y, s.u.height * 0.25, 8);
        s.destroy();
        this.snares.delete(ev.entityId);
      }
    }
  }

  private leaves(x: number, y: number, z: number, n: number): void {
    const { combat } = this.d;
    for (let i = 0; i < n; i++) {
      combat.physics.add({
        tex: leaf(i % 3), x: x + rand(-20, 20), y: y + rand(-4, 4), z, vx: rand(-70, 70), vy: rand(-20, 20), vz: rand(40, 140),
        rot: rand(0, 6.3), vrot: rand(-6, 6), gravity: 300, flutter: 40, drag: 0.8, life: rand(1, 1.6), fade: 0.5, bounce: 0.1,
      });
    }
  }

  /** Prepara, para cada tropa que va a quedar atrapada, 2–3 raíces que salen del suelo hacia ella. */
  private start(world: World): void {
    this.growing = [];
    for (const e of world.entities) {
      if (e.kind !== 'unit' || e.deployTimer > 0 || isImmuneTo(world, 'roots', e)) continue;
      const u = this.d.getUnit(e.id);
      if (!u) continue;
      const n = 2 + Math.floor(rand(0, 1.99));
      const vines = Array.from({ length: n }, () => ({
        ang: rand(0, Math.PI * 2),
        dist: u.height * rand(0.9, 1.6),
        bend: rand(-1, 1) * u.height * 0.9,
        width: rand(8, 12) * (u.height / 90),
        end: [rand(-8, 8), rand(-2, 3)] as [number, number],
      }));
      this.growing.push({ id: e.id, vines });
    }
  }

  update(world: World, alpha: number, dt: number, time: number): number {
    const t = this.eventTime(world, alpha);
    const ev = world.mapEvent;
    const { combat } = this.d;
    if (ev && t !== null && ev.activations !== this.lastActivation) {
      this.lastActivation = ev.activations;
      this.start(world);
    }
    const tt = t ?? Infinity;
    const density = this.d.reduced ? 0.5 : 1;
    let shake = 0;

    // Tinte verde suave mientras dura.
    const active = t !== null && tt < P2 + ROOTS.duration;
    this.easeTint(active ? (tt < P1 ? 0.15 * (tt / P1) : 0.22) : 0, dt, active ? 6 : 2.5);

    // 1. Hojas y chispas verdes que se levantan del suelo; el suelo se agita.
    if (t !== null && tt < P2 + 0.2) {
      this.leafAcc += (tt < P1 ? 22 : 34) * density * dt;
      while (this.leafAcc >= 1) {
        this.leafAcc -= 1;
        const x = rand(0, MAP_SIZE.width);
        const y = rand(0.05, 0.95) * MAP_SIZE.height;
        if (Math.random() < 0.6) {
          combat.physics.add({
            tex: leaf(Math.floor(rand(0, 3))), x, y, z: 0, vx: rand(-20, 20), vy: 0, vz: rand(50, 110), rot: rand(0, 6.3), vrot: rand(-5, 5),
            gravity: 120, flutter: 30, drag: 0.6, life: rand(1, 1.5), fade: 0.5, ground: false,
          });
        } else {
          combat.physics.add({
            tex: combat.physics.tex.star, x, y, z: rand(2, 20), vx: 0, vy: 0, vz: rand(20, 40), tint: BARK.glow, additive: true,
            scale: rand(0.3, 0.55), scaleTo: 0.05, gravity: -10, life: rand(0.5, 0.9), ground: false,
          });
        }
      }
      shake = tt < P1 ? 1.2 : 2.5;
    }

    // 2. Raíces que avanzan por el suelo hacia sus tropas; se hunden poco después de atraparlas.
    this.tendrils.clear();
    this.glowG.clear();
    if (t !== null && tt >= P1 && tt < P2 + 0.8) {
      const grow = clamp01((tt - P1) / ROOTS.grow);
      const sink = tt > P2 + 0.2 ? clamp01((tt - P2 - 0.2) / 0.6) : 0;
      const a = 1 - sink;
      for (const gv of this.growing) {
        const u = this.d.getUnit(gv.id);
        if (!world.index.has(gv.id) || !u) continue;
        for (const r of gv.vines) {
          // Sale del suelo cerca de la tropa y la sigue aunque se mueva.
          const x0 = u.x + Math.cos(r.ang) * r.dist;
          const y0 = u.y + Math.sin(r.ang) * r.dist * 0.5;
          const x1 = u.x + r.end[0];
          const y1 = u.y + r.end[1];
          const nx = -(y1 - y0);
          const ny = x1 - x0;
          const nl = Math.hypot(nx, ny) || 1;
          const bx = (nx / nl) * r.bend;
          const by = (ny / nl) * r.bend * 0.5;
          const v: Vine = {
            p: [x0, y0, x0 + (x1 - x0) * 0.33 + bx, y0 + (y1 - y0) * 0.33 + by, x0 + (x1 - x0) * 0.66 - bx * 0.6, y0 + (y1 - y0) * 0.66 - by * 0.6, x1, y1],
            width: r.width,
          };
          const e = 1 - (1 - grow) * (1 - grow);
          drawVine(this.tendrils, v, e, a);
          const n = 10;
          const pts: number[] = [];
          for (let i = 0; i <= n; i++) pts.push(...bezier(v.p, (i / n) * e));
          this.glowG.poly(pts, false).stroke({ width: v.width + 8, color: BARK.glow, alpha: 0.18 * a, cap: 'round', join: 'round' });
        }
      }
    }
    if (t !== null && tt >= P2 && tt < P2 + 0.2) shake = Math.max(shake, 5);

    // 4–5. Raíces en las piernas de cada tropa atrapada (las de Jade siguen libres).
    for (const [id, s] of this.snares) {
      const e = world.index.get(id);
      const u = this.d.getUnit(id);
      if (!e || !u || e.rootedTicks <= 0) {
        s.destroy();
        this.snares.delete(id);
        continue;
      }
      s.update(dt, time, (e.rootedTicks - alpha) * world.dt, u.x, u.y);
      if (Math.random() < dt * 0.8) this.leaves(u.x, u.y, u.height * 0.35, 1);
    }
    return shake;
  }

  destroy(): void {
    for (const s of this.snares.values()) s.destroy();
    this.snares.clear();
    super.destroy();
  }
}
