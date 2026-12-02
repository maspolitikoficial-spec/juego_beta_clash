/**
 * Vida del escenario sobre la imagen del mapa: cascadas que corren, braseros y antorchas que chisporrotean,
 * cristales que laten, portales con motas, humo de chimeneas, hojas que caen de los árboles, destellos en el
 * río, mariposas, bandadas de pájaros o murciélagos, rayos de sol y ráfagas de nieve.
 * Solo visual y con su propio azar: no toca la partida.
 */
import { Container, Sprite, Texture } from 'pixi.js';
import type { ArenaDef } from '../../sim';
import type { Projection } from '../maps/projection';
import type { Biome } from './biomes';
import { MAP_LIFE, type Feature, type MapLife } from './features';

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const PX = 4;
const snap = (v: number): number => Math.round(v / PX) * PX;

// ---------- Texturas en píxel (lienzos pequeños, escalados sin suavizar) ----------

function canvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, smooth = false): Texture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx);
  const t = Texture.from(c);
  if (!smooth) t.source.scaleMode = 'nearest';
  return t;
}

/** Destello en cruz de 5 × 5 píxeles. */
const sparkTex = () => canvasTex(5, 5, (c) => {
  c.fillStyle = '#fff';
  c.fillRect(2, 0, 1, 5);
  c.fillRect(0, 2, 5, 1);
  c.globalAlpha = 0.6;
  c.fillRect(1, 1, 3, 3);
});
const dotTex = () => canvasTex(2, 2, (c) => {
  c.fillStyle = '#fff';
  c.fillRect(0, 0, 2, 2);
});
/** Hoja de 3 × 2 píxeles con nervio. */
const leafTex = () => canvasTex(4, 3, (c) => {
  c.fillStyle = '#fff';
  c.fillRect(1, 0, 2, 1);
  c.fillRect(0, 1, 4, 1);
  c.fillRect(1, 2, 2, 1);
});
/** Chorro vertical: degradado suave para las corrientes de la cascada. */
const streakTex = () => canvasTex(4, 32, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 32);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(1, 0, 2, 32);
}, true);
/** Línea horizontal de viento. */
const gustTex = () => canvasTex(64, 2, (c) => {
  const g = c.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.6, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 2);
}, true);
/** Rayo de sol: banda vertical con bordes difuminados. */
const beamTex = () => canvasTex(64, 8, (c) => {
  const g = c.createLinearGradient(0, 0, 64, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 8);
}, true);
/** Anillo de onda en el agua (elipse en perspectiva). */
const ringTex = () => canvasTex(32, 14, (c) => {
  c.strokeStyle = '#fff';
  c.lineWidth = 2;
  c.beginPath();
  c.ellipse(16, 7, 14, 5, 0, 0, Math.PI * 2);
  c.stroke();
}, true);

/** Mariposa en dos fotogramas (alas abiertas / plegadas), 7 × 5 píxeles. */
function butterflyTex(open: boolean): Texture {
  return canvasTex(7, 5, (c) => {
    c.fillStyle = '#fff';
    if (open) {
      c.fillRect(0, 0, 3, 2);
      c.fillRect(4, 0, 3, 2);
      c.fillRect(1, 2, 2, 2);
      c.fillRect(4, 2, 2, 2);
    } else {
      c.fillRect(2, 0, 1, 3);
      c.fillRect(4, 0, 1, 3);
    }
    c.fillStyle = '#2a1a10';
    c.fillRect(3, 1, 1, 4);
  });
}
/** Pájaro o murciélago en dos fotogramas, 9 × 5 píxeles. */
function flyerTex(kind: 'bird' | 'bat', up: boolean): Texture {
  return canvasTex(9, 5, (c) => {
    c.fillStyle = '#fff';
    if (kind === 'bird') {
      if (up) {
        c.fillRect(0, 0, 1, 1); c.fillRect(1, 1, 2, 1); c.fillRect(3, 2, 3, 1); c.fillRect(6, 1, 2, 1); c.fillRect(8, 0, 1, 1);
      } else {
        c.fillRect(3, 2, 3, 1); c.fillRect(1, 3, 2, 1); c.fillRect(0, 4, 1, 1); c.fillRect(6, 3, 2, 1); c.fillRect(8, 4, 1, 1);
      }
    } else if (up) {
      c.fillRect(0, 0, 3, 1); c.fillRect(1, 1, 3, 1); c.fillRect(3, 2, 3, 2); c.fillRect(5, 1, 3, 1); c.fillRect(6, 0, 3, 1);
    } else {
      c.fillRect(3, 1, 3, 2); c.fillRect(1, 2, 2, 1); c.fillRect(0, 3, 2, 1); c.fillRect(6, 2, 2, 1); c.fillRect(7, 3, 2, 1);
    }
  });
}

// ---------- Partículas ----------

interface P {
  s: Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  a: number;
  scale0: number;
  scale1: number;
  /** Aceleración vertical (px/s², positiva hacia abajo). */
  g: number;
  drag: number;
  flutter: number;
  phase: number;
  spin: number;
  /** Fundido: de entrada y de salida en fracción de la vida. */
  fin: number;
  fout: number;
  twinkle: boolean;
  snapped: boolean;
}

interface Glow {
  s: Sprite;
  base: number;
  size: number;
  speed: number;
  flicker: boolean;
  phase: number;
}

interface Flyer {
  s: Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  /** Mariposa: hacia dónde vuela ahora. */
  tx: number;
  ty: number;
  retarget: number;
  kind: 'butterfly' | 'bird' | 'bat';
  frames: [Texture, Texture];
  flap: number;
}

const MAX = 520;

export class AmbientFeatures {
  /** Bajo las tropas: ondas y destellos del agua, escarcha. */
  readonly ground = new Container();
  /** Sobre las tropas: chispas, humo, hojas, animales, rayos de sol. */
  readonly air = new Container();
  private readonly beams = new Container();
  private readonly glows: Glow[] = [];
  private parts: P[] = [];
  private flyers: Flyer[] = [];
  private readonly acc = new Map<object, number>();
  private readonly life: MapLife;
  private readonly density: number;
  private time = 0;
  private nextFlock: number;
  private readonly tex: Record<'spark' | 'dot' | 'leaf' | 'streak' | 'gust' | 'beam' | 'ring', Texture>;
  private readonly wind: number;
  private readonly beamSprites: { s: Sprite; phase: number; base: number }[] = [];

  constructor(
    biome: Biome,
    private readonly arena: ArenaDef,
    private readonly proj: Projection,
    private readonly glowTex: Texture,
    private readonly softTex: Texture,
    reduced: boolean,
  ) {
    this.life = MAP_LIFE[biome.id];
    this.density = reduced ? 0.4 : 1;
    this.wind = Math.cos(biome.wind.angle) * (biome.wind.base + biome.wind.gust * 0.4);
    this.tex = { spark: sparkTex(), dot: dotTex(), leaf: leafTex(), streak: streakTex(), gust: gustTex(), beam: beamTex(), ring: ringTex() };
    this.air.addChild(this.beams);
    this.nextFlock = rand(4, 9);

    for (const f of this.life.features) {
      if (f.kind === 'fire') this.addGlow(f.x, f.y, 90 * (f.size ?? 1), f.color, 0.55, 9, true);
      if (f.kind === 'crystal') this.addGlow(f.x, f.y, 110 * (f.size ?? 1), f.color, 0.4, 1.6, false);
      if (f.kind === 'portal') this.addGlow(f.x, f.y, 80, f.color, 0.3, 1.1, false);
      if (f.kind === 'waterfall') this.addGlow(f.x, f.bottom, f.w * 2.6, f.color ?? biome.river.foam, 0.16, 1.3, false);
      if (f.kind === 'lava') {
        // Varios focos de luz que laten a destiempo a lo largo del charco: la lava "respira".
        const n = Math.max(1, Math.round(f.w / 70));
        for (let i = 0; i < n; i++) this.addGlow(f.x - f.w / 2 + (f.w * (i + 0.5)) / n, f.y, Math.max(f.h * 3, 90), 0xff7a1a, 0.32, rand(0.6, 1.1), false);
      }
      if (f.kind === 'volcano') this.addGlow(f.x, f.y, 160 * (f.size ?? 1), 0xff6a1a, 0.4, 0.5, false);
      if (f.kind === 'icefall') this.addGlow(f.x, (f.top + f.bottom) / 2, f.w * 3, 0xbfe9ff, 0.14, 0.8, false);
    }
    if (this.life.halo) this.addGlow(this.life.halo.x, this.life.halo.y, this.life.halo.r * 3, this.life.halo.color, 0.35, 0.7, false);
    if (this.life.sunbeams && !reduced) this.makeBeams(this.life.sunbeams.color, this.life.sunbeams.alpha);
    if (this.life.butterflies) for (let i = 0; i < Math.ceil(this.life.butterflies.count * this.density); i++) this.addButterfly(pick(this.life.butterflies.colors));
    // Precalentar para que todo esté en marcha desde el primer fotograma.
    for (let i = 0; i < 40; i++) this.update(1 / 10);
  }

  private addGlow(x: number, y: number, size: number, color: number, base: number, speed: number, flicker: boolean): void {
    const s = new Sprite(this.glowTex);
    s.anchor.set(0.5);
    s.position.set(x, y);
    s.tint = color;
    s.blendMode = 'add';
    s.width = s.height = size;
    s.alpha = base;
    this.air.addChild(s);
    this.glows.push({ s, base, size, speed, flicker, phase: rand(0, 6.3) });
  }

  private makeBeams(color: number, alpha: number): void {
    for (let i = 0; i < 4; i++) {
      const s = new Sprite(this.tex.beam);
      s.anchor.set(0.5, 0);
      s.tint = color;
      s.blendMode = 'add';
      s.width = rand(110, 190);
      s.height = 1500;
      s.rotation = -0.42;
      s.position.set(120 + i * 290 + rand(-40, 40), -120);
      this.beams.addChild(s);
      this.beamSprites.push({ s, phase: rand(0, 6.3), base: alpha * rand(0.6, 1.1) });
    }
  }

  private addButterfly(color: number): void {
    const frames: [Texture, Texture] = [butterflyTex(true), butterflyTex(false)];
    const s = new Sprite(frames[0]);
    s.anchor.set(0.5);
    s.tint = color;
    s.scale.set(PX * 0.8);
    this.air.addChild(s);
    const x = rand(80, 1120);
    const y = rand(150, 1200);
    this.flyers.push({ s, x, y, vx: 0, vy: 0, phase: rand(0, 6.3), tx: x, ty: y, retarget: 0, kind: 'butterfly', frames, flap: rand(10, 14) });
  }

  private flock(kind: 'bird' | 'bat', color: number): void {
    const frames: [Texture, Texture] = [flyerTex(kind, true), flyerTex(kind, false)];
    const fromLeft = Math.random() < 0.5;
    const n = kind === 'bat' ? 5 + Math.floor(rand(0, 4)) : 3 + Math.floor(rand(0, 3));
    const y0 = rand(60, 700);
    const speed = kind === 'bat' ? rand(150, 200) : rand(110, 150);
    for (let i = 0; i < n; i++) {
      const s = new Sprite(frames[0]);
      s.anchor.set(0.5);
      s.tint = color;
      s.scale.set(PX * (kind === 'bat' ? 0.7 : 0.8));
      s.alpha = 0.9;
      this.air.addChild(s);
      // Formación en V (pájaros) o desordenada (murciélagos).
      const back = kind === 'bird' ? Math.ceil(i / 2) * 26 : rand(0, 90);
      const side = kind === 'bird' ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 18 : rand(-60, 60);
      const x = fromLeft ? -40 - back : 1240 + back;
      this.flyers.push({
        s, x, y: y0 + side, vx: fromLeft ? speed : -speed, vy: rand(-12, 12), phase: rand(0, 6.3), tx: 0, ty: 0, retarget: 0,
        kind, frames, flap: kind === 'bat' ? rand(14, 18) : rand(6, 8),
      });
    }
  }

  private spawn(o: Partial<P> & { tex: Texture; x: number; y: number; max: number; tint: number; add?: boolean }): void {
    if (this.parts.length >= MAX) return;
    const s = new Sprite(o.tex);
    s.anchor.set(0.5);
    s.tint = o.tint;
    if (o.add) s.blendMode = 'add';
    this.air.addChild(s);
    this.parts.push({
      s, x: o.x, y: o.y, vx: o.vx ?? 0, vy: o.vy ?? 0, life: 0, max: o.max, a: o.a ?? 1, scale0: o.scale0 ?? 1, scale1: o.scale1 ?? o.scale0 ?? 1,
      g: o.g ?? 0, drag: o.drag ?? 0, flutter: o.flutter ?? 0, phase: rand(0, 6.3), spin: o.spin ?? 0, fin: o.fin ?? 0.15, fout: o.fout ?? 0.35,
      twinkle: o.twinkle ?? false, snapped: o.snapped ?? true,
    });
  }

  /** Lleva la cuenta de cuántas partículas tocan a cada fuente (tasa por segundo). */
  private emit(key: object, rate: number, dt: number, fn: () => void): void {
    let a = (this.acc.get(key) ?? Math.random()) + rate * this.density * dt;
    while (a >= 1) {
      a -= 1;
      fn();
    }
    this.acc.set(key, a);
  }

  private inRiver(px: number, py: number): boolean {
    const x = this.proj.invX(px);
    const y = this.proj.invY(py);
    const { top, bottom } = this.arena.river;
    if (y < top + 0.15 || y > bottom - 0.15) return false;
    return !this.arena.bridges.some((b) => Math.abs(x - b.x) <= b.halfWidth + 0.2);
  }

  private runFeature(f: Feature, dt: number): void {
    switch (f.kind) {
      case 'waterfall': {
        const c = f.color ?? 0xdffcff;
        // Corrientes de luz que bajan por la cascada.
        this.emit(f, (f.w / 4) * 1.1, dt, () => {
          const len = f.bottom - f.top;
          this.spawn({ tex: this.tex.streak, x: f.x + rand(-f.w / 2, f.w / 2), y: f.top, vy: rand(len * 1.6, len * 2.2), max: 0.5, tint: c, add: true, a: rand(0.35, 0.6), scale0: 1.2, scale1: 1.6, fin: 0.1, fout: 0.3, snapped: false });
        });
        // Bruma en la base.
        this.emit({ f, k: 'mist' } as never, 2.5, dt, () => {
          this.spawn({ tex: this.softTex, x: f.x + rand(-f.w / 2, f.w / 2), y: f.bottom - 4, vx: rand(-10, 10), vy: rand(-18, -8), max: rand(1.4, 2.2), tint: 0xffffff, a: 0.18, scale0: f.w / 120, scale1: f.w / 50, fin: 0.2, fout: 0.6, snapped: false });
        });
        // Gotas que salpican.
        this.emit({ f, k: 'spray' } as never, 7, dt, () => {
          this.spawn({ tex: this.tex.dot, x: f.x + rand(-f.w / 2, f.w / 2), y: f.bottom - 2, vx: rand(-40, 40), vy: rand(-80, -40), g: 220, max: rand(0.4, 0.7), tint: c, a: 0.9, scale0: PX * 0.6, fin: 0, fout: 0.4 });
        });
        // Ondas en el agua de la base.
        this.emit({ f, k: 'ring' } as never, 1.4, dt, () => {
          this.spawn({ tex: this.tex.ring, x: f.x + rand(-f.w / 3, f.w / 3), y: f.bottom + 4, max: 1.1, tint: c, a: 0.55, scale0: f.w / 60, scale1: f.w / 18, fin: 0, fout: 0.8, snapped: false });
        });
        break;
      }
      case 'icefall':
        this.emit(f, 3, dt, () => {
          this.spawn({ tex: this.tex.spark, x: f.x + rand(-f.w / 2, f.w / 2), y: rand(f.top, f.bottom), max: rand(0.5, 0.9), tint: 0xffffff, add: true, a: 1, scale0: PX * 0.5, scale1: PX * 0.9, twinkle: true, fin: 0.3, fout: 0.5 });
        });
        this.emit({ f, k: 'mist' } as never, 1.2, dt, () => {
          this.spawn({ tex: this.softTex, x: f.x + rand(-f.w / 2, f.w / 2), y: f.bottom, vx: rand(-8, 8), vy: rand(-12, -5), max: rand(1.8, 2.6), tint: 0xe0f2fe, a: 0.16, scale0: f.w / 100, scale1: f.w / 45, fin: 0.3, fout: 0.6, snapped: false });
        });
        break;
      case 'fire': {
        const k = f.size ?? 1;
        // Chispas que suben y se apagan, con algo de vaivén.
        this.emit(f, 5 * k, dt, () => {
          this.spawn({ tex: this.tex.dot, x: f.x + rand(-8, 8) * k, y: f.y, vx: rand(-10, 10) + this.wind * 0.3, vy: rand(-60, -35) * k, g: -10, flutter: 18, max: rand(0.8, 1.5), tint: pick([f.color, 0xfff1c2, f.color]), add: true, a: 1, scale0: PX * 0.6, scale1: PX * 0.3, fin: 0.05, fout: 0.5 });
        });
        break;
      }
      case 'crystal': {
        const k = f.size ?? 1;
        this.emit(f, 2.2 * k, dt, () => {
          const a = rand(0, Math.PI * 2);
          const r = rand(10, 34) * k;
          this.spawn({ tex: this.tex.spark, x: f.x + Math.cos(a) * r, y: f.y + Math.sin(a) * r * 0.8, vy: rand(-10, -2), max: rand(0.5, 0.9), tint: pick([f.color, 0xffffff]), add: true, a: 1, scale0: PX * 0.45, scale1: PX * 0.9, twinkle: true, fin: 0.3, fout: 0.5 });
        });
        break;
      }
      case 'portal':
        this.emit(f, 3, dt, () => {
          const a = rand(0, Math.PI * 2);
          this.spawn({ tex: this.tex.dot, x: f.x + Math.cos(a) * 18, y: f.y + Math.sin(a) * 8, vx: -Math.sin(a) * 22, vy: rand(-34, -20), flutter: 10, max: rand(1, 1.6), tint: pick([f.color, 0xffffff]), add: true, a: 0.9, scale0: PX * 0.55, scale1: PX * 0.25, fin: 0.2, fout: 0.5 });
        });
        break;
      case 'smoke':
        this.emit(f, f.dark ? 1.8 : 1.3, dt, () => {
          this.spawn({ tex: this.softTex, x: f.x + rand(-3, 3), y: f.y, vx: this.wind * 0.8 + rand(-4, 4), vy: rand(-26, -18), drag: 0.15, max: rand(3, 4.2), tint: f.dark ? pick([0x4a3c3a, 0x5e4c48, 0x3a2e2e]) : pick([0xd6d0c8, 0xbfb8b0]), a: f.dark ? 0.45 : 0.32, scale0: 0.12, scale1: f.dark ? 0.75 : 0.55, fin: 0.15, fout: 0.6, snapped: false });
        });
        break;
      case 'volcano': {
        const k = f.size ?? 1;
        // Columna de humo oscuro, con la base iluminada por el magma.
        this.emit(f, 2.2 * k, dt, () => {
          this.spawn({ tex: this.softTex, x: f.x + rand(-6, 6) * k, y: f.y, vx: this.wind * 0.9 + rand(-5, 5), vy: rand(-30, -20), drag: 0.12, max: rand(3.5, 5), tint: pick([0x3a2e2e, 0x4a3c3a, 0x5a4440]), a: 0.5, scale0: 0.15 * k, scale1: 0.9 * k, fin: 0.1, fout: 0.6, snapped: false });
        });
        // Pequeña erupción cada 7–12 s: destello, chorro de lava y chispas.
        this.emit({ f, k: 'erupt' } as never, 1 / 9.5, dt, () => {
          this.spawn({ tex: this.glowTex, x: f.x, y: f.y, max: 0.9, tint: 0xff8a2a, add: true, a: 0.9, scale0: 0.6 * k, scale1: 1.4 * k, fin: 0.05, fout: 0.8, snapped: false });
          for (let i = 0; i < 16; i++) {
            this.spawn({ tex: this.tex.dot, x: f.x + rand(-5, 5), y: f.y, vx: rand(-55, 55) * k, vy: rand(-150, -80) * k, g: 190, max: rand(0.9, 1.5), tint: pick([0xff5a1a, 0xff8a1f, 0xffd27a]), add: true, a: 1, scale0: PX * rand(0.7, 1.1), scale1: PX * 0.4, fin: 0, fout: 0.4 });
          }
        });
        break;
      }
      case 'lava':
        // Burbujas que revientan (anillo de luz) y escupen gotitas.
        this.emit(f, (f.w * f.h) / 2600, dt, () => {
          const x = f.x + rand(-f.w / 2, f.w / 2);
          const y = f.y + rand(-f.h / 2, f.h / 2);
          this.spawn({ tex: this.tex.ring, x, y, max: 0.7, tint: 0xffd27a, add: true, a: 0.8, scale0: 0.15, scale1: 0.5, fin: 0, fout: 0.7, snapped: false });
          for (let i = 0; i < 3; i++) {
            this.spawn({ tex: this.tex.dot, x, y, vx: rand(-25, 25), vy: rand(-70, -35), g: 200, max: rand(0.4, 0.7), tint: pick([0xff8a1f, 0xffd27a]), add: true, a: 1, scale0: PX * 0.55, fin: 0, fout: 0.4 });
          }
        });
        // Destellos sobre la superficie.
        this.emit({ f, k: 'glint' } as never, f.w / 60, dt, () => {
          this.spawn({ tex: this.tex.spark, x: f.x + rand(-f.w / 2, f.w / 2), y: f.y + rand(-f.h / 2, f.h / 2), max: rand(0.4, 0.8), tint: 0xffe0a0, add: true, a: 0.9, scale0: PX * 0.4, scale1: PX * 0.8, twinkle: true, fin: 0.3, fout: 0.5 });
        });
        break;
      case 'canopy':
        this.emit(f, 1.1, dt, () => {
          const a = rand(0, Math.PI * 2);
          const r = Math.sqrt(Math.random()) * f.r;
          const fall = rand(70, 160);
          this.spawn({ tex: this.tex.leaf, x: f.x + Math.cos(a) * r, y: f.y + Math.sin(a) * r * 0.6, vx: this.wind * 0.9, vy: fall / rand(4, 6), flutter: 28, spin: rand(-3, 3), max: rand(4, 6), tint: pick(f.colors), a: 1, scale0: PX * 0.75, fin: 0.1, fout: 0.25 });
        });
        break;
    }
  }

  update(dt: number): void {
    this.time += dt;
    const t = this.time;
    for (const f of this.life.features) this.runFeature(f, dt);

    // Destellos en el río.
    this.emit(this.life, this.life.riverGlints, dt, () => {
      for (let tries = 0; tries < 6; tries++) {
        const x = rand(0, 1199);
        const y = rand(this.proj.y(this.arena.river.top), this.proj.y(this.arena.river.bottom));
        if (!this.inRiver(x, y)) continue;
        this.spawn({ tex: this.tex.spark, x, y, max: rand(0.35, 0.7), tint: this.life.riverGlintColor ?? 0xffffff, add: true, a: 0.9, scale0: PX * 0.35, scale1: PX * 0.8, twinkle: true, fin: 0.3, fout: 0.5 });
        return;
      }
    });

    // Ráfagas de nieve: líneas de viento que cruzan el campo.
    if (this.life.gusts) {
      this.emit(this.tex, 2.4, dt, () => {
        this.spawn({ tex: this.tex.gust, x: rand(-100, 900), y: rand(80, 1250), vx: rand(420, 560), vy: rand(30, 60), max: rand(0.6, 0.9), tint: 0xffffff, a: rand(0.25, 0.45), scale0: rand(1.4, 2.4), fin: 0.25, fout: 0.4, snapped: false });
      });
    }

    // Bandadas.
    const fl = this.life.flocks;
    if (fl && t >= this.nextFlock) {
      this.flock(fl.kind, fl.color);
      this.nextFlock = t + rand(...fl.every);
    }

    // Partículas.
    for (const p of this.parts) {
      p.life += dt;
      if (p.drag) {
        p.vx *= 1 - Math.min(1, p.drag * dt);
        p.vy *= 1 - Math.min(1, p.drag * dt);
      }
      p.vy += p.g * dt;
      p.x += (p.vx + (p.flutter ? Math.sin(t * 3 + p.phase) * p.flutter : 0)) * dt;
      p.y += p.vy * dt;
      const k = p.life / p.max;
      let a = p.a * Math.min(1, p.fin > 0 ? k / p.fin : 1, p.fout > 0 ? (1 - k) / p.fout : 1);
      if (p.twinkle) a *= 0.55 + 0.45 * Math.sin(t * 18 + p.phase);
      p.s.alpha = Math.max(0, a);
      const sc = p.scale0 + (p.scale1 - p.scale0) * k;
      p.s.scale.set(sc);
      if (p.spin) p.s.rotation = Math.round((Math.sin(t * p.spin + p.phase) * 1.2) / (Math.PI / 4)) * (Math.PI / 4);
      if (p.snapped) p.s.position.set(snap(p.x), snap(p.y));
      else p.s.position.set(p.x, p.y);
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      if (this.parts[i].life >= this.parts[i].max) {
        this.parts[i].s.destroy();
        this.parts.splice(i, 1);
      }
    }

    // Luces: braseros que parpadean, cristales y portales que laten.
    for (const g of this.glows) {
      const w = g.flicker
        ? 0.82 + 0.12 * Math.sin(t * g.speed + g.phase) + 0.08 * Math.sin(t * g.speed * 2.3 + g.phase * 2) + rand(-0.04, 0.04)
        : 0.8 + 0.2 * Math.sin(t * g.speed + g.phase);
      g.s.alpha = g.base * w;
      g.s.width = g.s.height = g.size * (0.94 + 0.08 * w);
    }
    for (const b of this.beamSprites) b.s.alpha = b.base * (0.6 + 0.4 * Math.sin(t * 0.25 + b.phase));

    // Animales.
    for (const f of this.flyers) {
      f.phase += dt * f.flap;
      f.s.texture = f.frames[Math.sin(f.phase) > 0 ? 0 : 1];
      if (f.kind === 'butterfly') {
        f.retarget -= dt;
        if (f.retarget <= 0 || Math.hypot(f.tx - f.x, f.ty - f.y) < 20) {
          f.tx = Math.max(60, Math.min(1140, f.x + rand(-220, 220)));
          f.ty = Math.max(120, Math.min(1240, f.y + rand(-160, 160)));
          f.retarget = rand(3, 6);
        }
        const dx = f.tx - f.x;
        const dy = f.ty - f.y;
        const d = Math.hypot(dx, dy) || 1;
        f.vx += ((dx / d) * 40 - f.vx) * Math.min(1, dt * 1.5);
        f.vy += ((dy / d) * 30 - f.vy) * Math.min(1, dt * 1.5);
        f.x += f.vx * dt + Math.sin(t * 4 + f.phase * 0.1) * 12 * dt;
        f.y += f.vy * dt + Math.sin(t * 7 + f.phase * 0.2) * 22 * dt;
        f.s.scale.x = Math.abs(f.s.scale.x) * (f.vx < 0 ? -1 : 1);
      } else {
        f.x += f.vx * dt;
        f.y += (f.vy + Math.sin(t * 2 + f.phase) * 8) * dt;
        f.s.scale.x = Math.abs(f.s.scale.x) * (f.vx < 0 ? -1 : 1);
      }
      f.s.position.set(snap(f.x), snap(f.y));
    }
    for (let i = this.flyers.length - 1; i >= 0; i--) {
      const f = this.flyers[i];
      if (f.kind !== 'butterfly' && (f.x < -200 || f.x > 1400)) {
        f.s.destroy();
        this.flyers.splice(i, 1);
      }
    }
  }

  destroy(): void {
    this.ground.destroy({ children: true });
    this.air.destroy({ children: true });
    for (const t of Object.values(this.tex)) t.destroy(true);
  }
}
