/**
 * Efectos del TERREMOTO de la arena Ámbar (referencia: lámina del usuario, ver docs/decisiones.md).
 * Se integra en el propio mapa (no lo vuelve volcánico): grietas en la piedra y la hierba con luz ámbar,
 * polvo, fragmentos de roca y una onda expansiva. El daño lo pone la simulación en el instante del impacto;
 * aquí solo se dibuja.
 *  1. Aviso (0–0,5 s): vibración ligera, polvo que se levanta, los faros tiemblan.
 *  2. Carga (0,5–1,0 s): grietas que se abren desde varios puntos con luz ámbar y naranja, piedrecitas.
 *  3. Impacto (1,0–1,2 s): sacudida fuerte, las grietas estallan de luz, onda expansiva, rocas y polvo.
 *  4. Daño: los números y las barras de vida salen del daño real de la simulación.
 *  5. Disipación (1,2–2,0 s): las grietas pierden su luz, el polvo se asienta, la vibración termina.
 *  6. Recuperación: el escenario vuelve a su aspecto habitual.
 */
import { Graphics } from 'pixi.js';
import { QUAKE, type GameEvent, type World } from '../../../sim';
import { ArenaEventView, clamp01, rand, type EventViewDeps } from './ArenaEventView';
import { crackTexture, rock, softRing } from './eventTextures';
import { Container, Sprite } from 'pixi.js';

interface Crack {
  /** Ramas: listas de puntos en casillas de la simulación. */
  branches: { x: number; y: number }[][];
  delay: number;
}

const P1 = QUAKE.warn;
const P2 = P1 + QUAKE.charge;
const P3 = P2 + QUAKE.impact;
const END = QUAKE.total;

export class QuakeEventView extends ArenaEventView {
  private readonly dark = new Graphics();
  private readonly glow = new Graphics();
  private readonly shock = new Graphics();
  private cracks: Crack[] = [];
  private lastActivation = -1;
  private dustAcc = 0;
  private pebbleAcc = 0;
  private impacted = false;
  /** Grietas con luz real (lienzo con halo ámbar) que sustituyen a las líneas cuando ya se han abierto. */
  private readonly lit = new Container();
  private litSprites: Sprite[] = [];
  private readonly dustRing: Sprite;
  private builtFor = -1;
  private fade = 0;

  constructor(d: EventViewDeps) {
    super(d);
    this.tintColor = 0xffd29a;
    this.glow.blendMode = 'add';
    this.lit.blendMode = 'add';
    this.dustRing = new Sprite(softRing());
    this.dustRing.anchor.set(0.5);
    this.dustRing.tint = 0xd8b98a;
    this.dustRing.alpha = 0;
    this.ground.addChild(this.dark, this.glow, this.lit, this.shock, this.dustRing);
  }

  handle(_events: GameEvent[]): void {
    /* El daño (números y barras) ya lo dibuja el renderizador a partir de los eventos de daño normales. */
  }

  /** Red de grietas: varias raíces repartidas por el campo, con ramas que se abren. */
  private buildCracks(world: World): void {
    const { width: W, height: H, river } = world.arena;
    // Solo en el suelo del campo: lejos de faros y del agua.
    const structs = world.entities.filter((e) => e.kind === 'structure').map((e) => ({ x: e.pos.x, y: e.pos.y, r: e.radius + 1.4 }));
    const blocked = (x: number, y: number) =>
      x < 1 || x > W - 1 || y < 2.2 || y > H - 2.2 || (y > river.top - 0.3 && y < river.bottom + 0.3) || structs.some((s) => Math.hypot(x - s.x, y - s.y) < s.r);
    this.cracks = [];
    const n = this.d.reduced ? 7 : 11;
    for (let i = 0; i < n; i++) {
      // Por todo el campo, menos el agua del río.
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 20; tries++) {
        x = rand(1.5, W - 1.5);
        y = rand(3, H - 3);
        if (!blocked(x, y)) break;
      }
      if (blocked(x, y)) continue;
      const branches: { x: number; y: number }[][] = [];
      const arms = 2 + Math.floor(rand(0, 2.99));
      for (let a = 0; a < arms; a++) {
        let ang = rand(0, Math.PI * 2);
        let px = x;
        let py = y;
        const pts = [{ x: px, y: py }];
        const segs = 7 + Math.floor(rand(0, 6));
        for (let s = 0; s < segs; s++) {
          // Zigzag de piedra rota: tramos cortos con quiebros marcados.
          ang += rand(-0.9, 0.9);
          const len = rand(0.35, 0.75);
          const nx = px + Math.cos(ang) * len;
          const ny = py + Math.sin(ang) * len;
          if (blocked(nx, ny)) break;
          px = nx;
          py = ny;
          pts.push({ x: px, y: py });
          // Ramita lateral de vez en cuando.
          if (s > 1 && Math.random() < 0.3) {
            const b = ang + (Math.random() < 0.5 ? 1 : -1) * rand(0.7, 1.2);
            branches.push([{ x: px, y: py }, { x: px + Math.cos(b) * rand(0.4, 0.8), y: py + Math.sin(b) * rand(0.4, 0.8) }]);
          }
        }
        branches.unshift(pts);
      }
      this.cracks.push({ branches, delay: rand(0, 0.25) });
    }
  }

  /** Dibuja las grietas abiertas hasta `grow` (0–1), con su luz a `light` (0–1). */
  /** Pinta cada grieta en un lienzo (zigzag con halo ámbar real) una vez abierta del todo. */
  private bakeCracks(): void {
    const { proj } = this.d;
    for (const sp of this.litSprites) sp.destroy();
    this.litSprites = [];
    this.cracks.forEach((c, i) => {
      const all = c.branches.flat().map((p) => [proj.x(p.x), proj.y(p.y)] as [number, number]);
      const x0 = Math.min(...all.map((p) => p[0])) - 24;
      const y0 = Math.min(...all.map((p) => p[1])) - 24;
      const x1 = Math.max(...all.map((p) => p[0])) + 24;
      const y1 = Math.max(...all.map((p) => p[1])) + 24;
      const tex = crackTexture(`${this.lastActivation}:${i}`, x1 - x0, y1 - y0, c.branches.map((b) => b.map((p) => [proj.x(p.x) - x0, proj.y(p.y) - y0] as [number, number])));
      const sp = new Sprite(tex);
      sp.position.set(x0, y0);
      sp.alpha = 0;
      this.lit.addChild(sp);
      this.litSprites.push(sp);
    });
  }

  private drawCracks(grow: number, light: number, darkAlpha: number): void {
    const { proj } = this.d;
    this.dark.clear();
    this.glow.clear();
    // Ya abiertas: la luz la pone el lienzo con halo; aquí solo el fondo oscuro.
    if (grow >= 1 && this.builtFor === this.lastActivation) {
      for (const sp of this.litSprites) sp.alpha = light * (0.85 + 0.15 * Math.sin(performance.now() / 90 + sp.x));
    } else for (const sp of this.litSprites) sp.alpha = 0;
    for (const c of this.cracks) {
      const k = clamp01((grow - c.delay) / (1 - c.delay));
      if (k <= 0) continue;
      for (const pts of c.branches) {
        const upto = Math.max(1, Math.floor(k * (pts.length - 1) + 1e-6));
        const px: number[] = [];
        for (let i = 0; i <= Math.min(upto, pts.length - 1); i++) px.push(proj.x(pts[i].x), proj.y(pts[i].y));
        if (px.length < 4) continue;
        this.dark.poly(px, false).stroke({ width: 10, color: 0x2a1a0e, alpha: 0.85 * darkAlpha, cap: 'round', join: 'round' });
        if (light > 0 && !(grow >= 1 && this.builtFor === this.lastActivation)) {
          this.glow.poly(px, false).stroke({ width: 18, color: 0xff7a1a, alpha: 0.16 * light, cap: 'round', join: 'round' });
          this.glow.poly(px, false).stroke({ width: 6, color: 0xffa53a, alpha: 0.75 * light, cap: 'round', join: 'round' });
          this.glow.poly(px, false).stroke({ width: 2.4, color: 0xffe9b0, alpha: 0.9 * light, cap: 'round', join: 'round' });
        }
      }
    }
  }

  private crackPoint(): { x: number; y: number } | null {
    const c = this.cracks[Math.floor(rand(0, this.cracks.length))];
    if (!c) return null;
    const b = c.branches[Math.floor(rand(0, c.branches.length))];
    const p = b[Math.floor(rand(0, b.length))];
    return { x: this.d.proj.x(p.x), y: this.d.proj.y(p.y) };
  }

  update(world: World, alpha: number, dt: number): number {
    const t = this.eventTime(world, alpha);
    const ev = world.mapEvent;
    const { combat, proj } = this.d;
    this.tremble = false;
    if (t === null) {
      // Fuera de la secuencia: terminar de apagar lo que quede.
      this.fade = Math.max(0, this.fade - dt * 1.5);
      if (this.fade <= 0) {
        this.dark.clear();
        this.glow.clear();
      } else this.drawCracks(1, 0, this.fade);
      this.shock.clear();
      this.easeTint(0, dt, 4);
      return 0;
    }
    if (ev && ev.activations !== this.lastActivation) {
      this.lastActivation = ev.activations;
      this.buildCracks(world);
      this.impacted = false;
    }
    const density = this.d.reduced ? 0.5 : 1;
    let shake = 0;

    // Polvo que se levanta del suelo (aviso y carga) y piedrecitas junto a las grietas (carga).
    if (t < P3) {
      this.dustAcc += (t < P1 ? 18 : 30) * density * dt;
      while (this.dustAcc >= 1) {
        this.dustAcc -= 1;
        const x = proj.x(rand(0.5, world.arena.width - 0.5));
        const y = proj.y(rand(1, world.arena.height - 1));
        combat.physics.add({
          tex: combat.physics.tex.soft, x, y, z: 2, vx: rand(-20, 20), vy: 0, vz: rand(20, 50), tint: 0xc9b08a, alpha: 0.4,
          scale: 0.25, scaleTo: 0.7, gravity: -10, drag: 1.5, life: rand(0.8, 1.3), fade: 0.6, ground: false,
        });
      }
    }
    if (t >= P1 && t < P2) {
      this.pebbleAcc += 26 * density * dt;
      while (this.pebbleAcc >= 1) {
        this.pebbleAcc -= 1;
        const p = this.crackPoint();
        if (!p) break;
        combat.physics.burst(p.x, p.y, 2, 1, {
          tex: rock(Math.floor(rand(0, 5))), speed: 50, up: 150, life: [0.5, 0.8], scale: 0.6, gravity: 1100, bounce: 0.3,
        });
      }
    }

    // Grietas: se abren en la carga, estallan en el impacto y se apagan en la disipación.
    if (t < P1) {
      this.drawCracks(0, 0, 0);
      shake = 1.5 + 2 * (t / P1);
      this.tremble = true;
      this.easeTint(0.12 * (t / P1), dt);
    } else if (t < P2) {
      const k = (t - P1) / QUAKE.charge;
      this.drawCracks(k, 0.45 + 0.35 * k, 1);
      shake = 3.5 + 3 * k;
      this.tremble = true;
      this.easeTint(0.12 + 0.1 * k, dt);
    } else if (t < P3) {
      if (this.builtFor !== this.lastActivation) {
        this.bakeCracks();
        this.builtFor = this.lastActivation;
      }
      this.drawCracks(1, 1, 1);
      shake = 16;
      this.easeTint(0.3, dt, 20);
      if (!this.impacted) this.impact(world);
      this.tremble = true;
    } else {
      const k = clamp01((t - P3) / (END - P3));
      this.drawCracks(1, (1 - k) * 0.8, 1);
      this.fade = 1;
      shake = 6 * (1 - k) * (1 - k);
      this.easeTint(0.2 * (1 - k), dt, 6);
    }

    // Onda expansiva desde el centro del campo (el cristal), recorre la arena en 0,4 s.
    this.shock.clear();
    // Polvo levantado: un anillo suave que se ensancha y se disipa (más lento que la onda).
    if (t >= P2 && t < P2 + 1.4 && ev) {
      const k = (t - P2) / 1.4;
      const { proj } = this.d;
      const w = (proj.x(ev.center.x + 12 * (0.3 + k)) - proj.x(ev.center.x)) * 2;
      this.dustRing.position.set(proj.x(ev.center.x), proj.y(ev.center.y));
      this.dustRing.width = w;
      this.dustRing.height = w * 0.55;
      this.dustRing.alpha = 0.55 * (1 - k) * Math.min(1, k * 8);
    } else this.dustRing.alpha = 0;
    if (t >= P2 && t < P2 + 0.45 && ev) {
      const k = (t - P2) / 0.4;
      const R = k * 19;
      const a = 1 - clamp01(k);
      this.shock.poly(this.ring(ev.center.x, ev.center.y, R)).stroke({ width: 22, color: 0xff8c2a, alpha: 0.18 * a });
      this.shock.poly(this.ring(ev.center.x, ev.center.y, R)).stroke({ width: 7, color: 0xffc46b, alpha: 0.6 * a });
      this.shock.poly(this.ring(ev.center.x, ev.center.y, R)).stroke({ width: 2.5, color: 0xfff4d6, alpha: 0.9 * a });
    }
    return shake;
  }

  /** Impacto: luz en las grietas, rocas y polvo que saltan. */
  private impact(world: World): void {
    this.impacted = true;
    const { combat, proj } = this.d;
    const ev = world.mapEvent!;
    combat.flash(proj.x(ev.center.x), proj.y(ev.center.y), 10, 0xffc46b, 3.2, 0.35);
    const bursts = this.d.reduced ? 8 : 16;
    for (let i = 0; i < bursts; i++) {
      const p = this.crackPoint();
      if (!p) break;
      combat.physics.burst(p.x, p.y, 4, 4, {
        tex: rock(i), speed: 150, up: 400, life: [0.9, 1.6], scale: rand(0.7, 1.3), gravity: 1300, bounce: 0.35,
      });
      combat.physics.burst(p.x, p.y, 3, 2, {
        tex: combat.physics.tex.soft, tint: 0xc9b08a, alpha: 0.45, speed: 60, up: 40, life: [1, 1.6], scale: 0.4, scaleTo: 1.3, gravity: -20, drag: 1.6, ground: false,
      });
      if (i % 3 === 0) combat.flash(p.x, p.y, 4, 0xff9b2f, 1.1, 0.25);
    }
  }

  destroy(): void {
    this.cracks = [];
    super.destroy();
  }
}
