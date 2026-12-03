/**
 * Escenas animadas del Santuario sobre lienzo:
 *  - AltarStage: los tres altares del menú (cristal flotando, emblema, luz, partículas, estado de la ranura).
 *  - OpeningStage: la apertura de una Ofrenda con la secuencia del storyboard del usuario
 *    (docs/referencias/santuario/apertura-ambar.webp), con cámara que se acerca, tiembla y se recoloca.
 * Las dos solo dibujan; las recompensas ya están calculadas y guardadas antes de empezar.
 */
import type { OfferingKind } from '../../../economy/config';
import { coverOf, drawOffering, offeringImage } from './offering';
import { Particles, clamp01, drawEmblem, drawRuneCircle, emitElement, glowSprite, rand, seg, shatterImage, smooth } from './fx';
import { ALTARS, ALTAR_EMBLEM_DY, ALTAR_RX, THEMES, rgba, type OfferingTheme } from './themes';

const reducedMotion = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
/** Menos partículas en equipos modestos (móviles de gama baja). */
const deviceDensity = (): number => ((navigator.hardwareConcurrency ?? 8) <= 4 ? 0.6 : 1);

/** Lienzo que sigue el tamaño de su contenedor (con densidad de píxeles limitada para el rendimiento). */
abstract class CanvasLoop {
  readonly canvas = document.createElement('canvas');
  protected ctx = this.canvas.getContext('2d')!;
  protected w = 1;
  protected h = 1;
  private raf = 0;
  private last = 0;
  protected time = 0;
  protected readonly acc = new Map<string, number>();

  /** ¿Está el bucle en marcha? (se para solo al quitar el lienzo de la página). */
  running = false;

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = 0;
    const loop = (now: number) => {
      if (!this.canvas.isConnected && this.last) return this.stop();
      const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 1 / 60;
      this.last = now;
      this.resize();
      this.time += dt;
      this.frame(dt);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  private resize(): void {
    const r = this.canvas.getBoundingClientRect();
    // En móvil, 1,5× basta para verse nítido y ahorra un 44 % de píxeles (fluidez y batería).
    const dpr = Math.min(document.documentElement.classList.contains('is-touch') ? 1.5 : 2, window.devicePixelRatio || 1);
    const W = Math.max(1, Math.round(r.width * dpr));
    const H = Math.max(1, Math.round(r.height * dpr));
    if (W !== this.canvas.width || H !== this.canvas.height) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
    this.w = W;
    this.h = H;
  }

  /** Emite `rate` por segundo de forma estable. */
  protected emit(key: string, rate: number, dt: number, fn: () => void): void {
    let a = (this.acc.get(key) ?? Math.random()) + rate * dt;
    while (a >= 1) {
      a -= 1;
      fn();
    }
    this.acc.set(key, a);
  }

  protected abstract frame(dt: number): void;
}

export interface AltarState {
  kind: OfferingKind | null;
  ready: boolean;
  /** 0–1 del temporizador. */
  progress: number;
}

/** Los tres altares del menú del Santuario. El lienzo cubre exactamente la imagen del escenario. */
export class AltarStage extends CanvasLoop {
  altars: AltarState[] = [];
  selected = -1;
  private readonly ps = new Particles(260);
  private readonly density = deviceDensity() * (reducedMotion() ? 0.3 : 1);

  protected frame(dt: number): void {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    const u = w; // unidades: fracción del ancho
    this.ps.update(dt);
    this.altars.forEach((a, i) => {
      const pos = ALTARS[i];
      const x = pos.x * w;
      const y = pos.y * h;
      const rx = ALTAR_RX * u;
      const t = a.kind ? THEMES[a.kind] : null;
      // Luz del borde superior del altar.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const col = t ? t.glow : '#6f8cff';
      const pulse = 0.75 + 0.25 * Math.sin(this.time * (a.ready ? 4 : 1.6) + i);
      ctx.globalAlpha = (a.ready ? 0.95 : t ? 0.7 : 0.45) * pulse;
      ctx.drawImage(glowSprite(col, 0.15), x - rx * 1.4, y - rx * 0.45, rx * 2.8, rx * 0.9);
      ctx.globalAlpha = 1;
      ctx.restore();
      if (i === this.selected) drawRuneCircle(ctx, t ?? THEMES.cobalto, x, y + rx * 0.02, rx * 1.05, 0.22, 0.55 + 0.2 * Math.sin(this.time * 3), this.time * 0.6, 1);
      if (!t) return;
      // Emblema del elemento en el frente.
      drawEmblem(ctx, t, x, y + ALTAR_EMBLEM_DY * h, rx * 0.17, a.ready ? 1 : 0.4 + 0.6 * a.progress);
      // Lista para reclamar: columna de luz, runas girando y destellos.
      if (a.ready) {
        drawRuneCircle(ctx, t, x, y, rx * 0.95, 0.24, 0.9, this.time * 0.9);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(0, y - rx * 3, 0, y);
        g.addColorStop(0, rgba(t.glow, 0));
        g.addColorStop(1, rgba(t.glow, 0.35 + 0.15 * Math.sin(this.time * 3)));
        ctx.fillStyle = g;
        ctx.fillRect(x - rx * 0.45, y - rx * 3, rx * 0.9, rx * 3);
        ctx.restore();
      }
      // Cristal flotando sobre el altar.
      const s = rx * 1.45;
      const bob = Math.sin(this.time * 1.6 + i * 1.3) * s * 0.035;
      const lift = a.ready ? s * 0.18 : s * 0.05;
      drawOffering(ctx, t, x, y + rx * 0.06 - lift + bob, s * 1.12, this.time + i, { glow: a.ready ? 0.9 : 0.5, inner: a.ready ? 0.55 : 0.05 + a.progress * 0.25 });
      this.emit(`p${i}`, (a.ready ? 9 : 3.5) * t.density * this.density, dt, () => emitElement(this.ps, t, x, y - s * 0.3, s, a.ready ? 1.3 : 0.8));
    });
    this.ps.draw(ctx);
  }
}

/** Momentos clave (s) de la apertura elemental; Primordial y Celestial los alargan con `pace`. */
export const KEY = {
  activation: 0.17,
  runes: 0.33,
  energy: 0.5,
  element: 0.67,
  vortex: 0.83,
  accumulate: 1.0,
  stable: 1.17,
  elevate: 1.33,
  charge: 1.5,
  peak: 1.67,
  rupture: 1.83,
  fragment: 2.0,
  release: 2.17,
  dissipate: 2.33,
  form: 2.5,
  appear: 2.67,
  reveal: 2.83,
  values: 3.0,
  confirm: 3.17,
  end: 3.5,
} as const;
export type KeyName = keyof typeof KEY;
/** Duración de la apertura elemental: 4 s (petición del usuario); los momentos de KEY están medidos sobre 3,5 s. */
export const ELEMENTAL_SECONDS = 4;
export const keyTime = (t: OfferingTheme, k: KeyName): number => KEY[k] * t.pace * (ELEMENTAL_SECONDS / KEY.end);

/**
 * Apertura de una Ofrenda. Dibuja el fondo (la misma escena del Santuario, acercada al altar) en un lienzo con
 * desenfoque por CSS (profundidad de campo HD-2D) y los efectos en otro, nítido, encima.
 */
export class OpeningStage extends CanvasLoop {
  readonly bg = document.createElement('canvas');
  private readonly bgCtx = this.bg.getContext('2d')!;
  private readonly ps = new Particles(900);
  private readonly t: OfferingTheme;
  /** Segundos de la secuencia (se pueden saltar al final). */
  clock = 0;
  private burst = false;
  private shake = 0;
  private readonly density: number;
  /** Destinos (px del lienzo) de las recompensas, para las estelas de luz que las forman. */
  targets: [number, number][] = [];
  private formed = false;

  constructor(
    kind: OfferingKind,
    private readonly altar: number,
    private readonly scene: HTMLImageElement,
  ) {
    super();
    this.t = THEMES[kind];
    this.density = deviceDensity() * (reducedMotion() ? 0.35 : 1) * this.t.density;
  }

  /** Momento (s) de una fase de esta apertura (misma interfaz que la versión 3D). */
  key(n: KeyName): number {
    return keyTime(this.t, n);
  }

  /** Salta al estado final: sin explosión pendiente ni partículas de la secuencia. */
  skip(): void {
    this.clock = keyTime(this.t, 'end') + 0.01;
    this.burst = true;
    this.formed = true;
    this.ps.list = [];
    this.shake = 0;
  }

  /** Proporción del encuadre: plano cercano del altar (en pantallas verticales ocupa casi todo el alto útil). */
  static readonly BAND = 0.92;
  /** Franja del lienzo donde se ve la escena (px): arriba y altura. */
  band = { top: 0, h: 1 };
  /** Centro del cristal en px del lienzo (las cartas de recompensa se forman ahí). */
  focus: [number, number] = [0, 0];

  /** Cámara: escala y desplazamiento de la escena (fracciones) a píxeles del lienzo. */
  private camera(w: number, h: number): { sx: (fx: number) => number; sy: (fy: number) => number; k: number } {
    const t = this.t;
    const c = this.clock;
    const img = this.scene;
    const SW = img.naturalWidth || 2736;
    const SH = img.naturalHeight || 1260;
    // Acercamiento suave durante la acumulación, golpe en la explosión y vuelta al plano general al revelar.
    let zoom = 1 + 0.1 * smooth(seg(c, keyTime(t, 'energy'), keyTime(t, 'peak')));
    zoom += 0.06 * (1 - seg(c, keyTime(t, 'release'), keyTime(t, 'form'))) * seg(c, keyTime(t, 'rupture'), keyTime(t, 'release'));
    zoom -= 0.08 * smooth(seg(c, keyTime(t, 'dissipate'), keyTime(t, 'values')));
    const A = OpeningStage.BAND;
    const bh = Math.min(h * 0.8, w / A);
    const top = (h - bh) * 0.52;
    this.band = { top, h: bh };
    const vh = (SH * 0.96) / zoom;
    const vw = vh * (w / bh);
    const ax = ALTARS[this.altar].x * SW;
    const ay = ALTARS[this.altar].y * SH;
    let x0 = ax - vw / 2;
    let y0 = Math.max(0, Math.min(SH - vh, ay - vh * 0.58));
    const sh = this.shake * (w / 400);
    x0 += rand(-1, 1) * sh;
    y0 += rand(-1, 1) * sh * 0.6;
    const k = bh / vh;
    return { sx: (fx) => (fx * SW - x0) * k, sy: (fy) => top + (fy * SH - y0) * k, k };
  }

  protected frame(dt: number): void {
    const t = this.t;
    this.clock += dt;
    const c = this.clock;
    const { ctx, w, h } = this;
    // Fondo: el Santuario acercado al altar.
    if (this.bg.width !== w || this.bg.height !== h) {
      this.bg.width = w;
      this.bg.height = h;
    }
    const cam = this.camera(w, h);
    const SW = this.scene.naturalWidth || 2736;
    const SH = this.scene.naturalHeight || 1260;
    const b = this.bgCtx;
    b.fillStyle = '#07050d';
    b.fillRect(0, 0, w, h);
    if (this.scene.complete && this.scene.naturalWidth) {
      b.save();
      b.imageSmoothingQuality = 'high';
      b.beginPath();
      b.rect(0, this.band.top, w, this.band.h);
      b.clip();
      b.drawImage(this.scene, cam.sx(0), cam.sy(0), SW * cam.k, SH * cam.k);
      b.restore();
      // La franja se funde con la penumbra arriba y abajo.
      for (const [y0, y1] of [[this.band.top, this.band.top + this.band.h * 0.14], [this.band.top + this.band.h, this.band.top + this.band.h * 0.88]]) {
        const g = b.createLinearGradient(0, y0, 0, y1);
        g.addColorStop(0, 'rgba(7,5,13,1)');
        g.addColorStop(1, 'rgba(7,5,13,0)');
        b.fillStyle = g;
        b.fillRect(0, Math.min(y0, y1), w, Math.abs(y1 - y0));
      }
    }
    // Bajo la escena (por debajo del suelo de la imagen) se continúa en penumbra.
    ctx.clearRect(0, 0, w, h);
    this.shake *= Math.exp(-dt * 6);

    const ax = cam.sx(ALTARS[this.altar].x);
    const ay = cam.sy(ALTARS[this.altar].y);
    const rx = ALTAR_RX * SW * cam.k;
    const s = rx * 1.45;
    const u = s;
    this.ps.update(dt);

    // Oscurece el entorno a medida que crece la energía (el foco es el altar).
    const dark = 0.25 + 0.35 * seg(c, keyTime(t, 'energy'), keyTime(t, 'peak')) - 0.3 * seg(c, keyTime(t, 'dissipate'), keyTime(t, 'end'));
    const vg = ctx.createRadialGradient(ax, ay - s * 0.6, s * 0.6, ax, ay - s * 0.6, Math.max(w, h) * 0.75);
    vg.addColorStop(0, 'rgba(5,3,10,0)');
    vg.addColorStop(1, `rgba(5,3,10,${clamp01(dark).toFixed(3)})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);

    const K = (n: KeyName) => keyTime(t, n);
    const altarLight = seg(c, K('activation') * 0.5, K('runes') + 0.15);
    const runes = seg(c, K('runes') - 0.1, K('energy')) * (1 - 0.6 * seg(c, K('dissipate'), K('end')));
    const energy = seg(c, K('energy') - 0.1, K('peak'));
    const vortex = seg(c, K('vortex') - 0.1, K('stable')) * (1 - seg(c, K('release'), K('release') + 0.15));
    const rise = smooth(seg(c, K('elevate'), K('peak') + 0.1));
    const charge = seg(c, K('charge') - 0.1, K('rupture'));
    const crack = seg(c, K('rupture') - 0.05, K('release'));
    const spin = c * (0.5 + energy * 2.2);

    // 1–3. El altar se activa y se encienden las runas del suelo y del frente.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.4 + 0.6 * altarLight;
    ctx.drawImage(glowSprite(t.glow, 0.15), ax - rx * 1.5, ay - rx * 0.5, rx * 3, rx);
    ctx.restore();
    drawRuneCircle(ctx, t, ax, ay + rx * 1.65, rx * 2.1, 0.2, runes * 0.85, spin * 0.25);
    drawRuneCircle(ctx, t, ax, ay, rx * 0.95, 0.24, runes, -spin * 0.4, Math.max(1, t.runeRings - 1));
    drawEmblem(ctx, t, ax, ay + ALTAR_EMBLEM_DY * SH * cam.k, rx * 0.17, altarLight);

    // 4–8. Energía: aura, vórtice que gira alrededor y acumulación hacia el núcleo.
    const crystalY = ay - s * (0.05 + 0.55 * rise) + Math.sin(c * 2.2) * s * 0.03 * (1 - crack);
    const coreY = crystalY - s * 0.5;
    this.focus = [ax, coreY];
    // Haz de luz que une el cristal con el altar mientras se acumula la energía (vídeo de referencia, 1,0–2,2 s).
    const beam = seg(c, K('accumulate') - 0.15, K('elevate')) * (1 - seg(c, K('release'), K('dissipate')));
    if (beam > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const bw = s * 0.09 * (0.8 + 0.4 * Math.sin(c * 20));
      const g = ctx.createLinearGradient(ax - bw, 0, ax + bw, 0);
      g.addColorStop(0, rgba(t.glow, 0));
      g.addColorStop(0.5, rgba(t.core, 0.85 * beam));
      g.addColorStop(1, rgba(t.glow, 0));
      ctx.fillStyle = g;
      ctx.fillRect(ax - bw, crystalY - s * 0.1, bw * 2, ay - crystalY + s * 0.12);
      ctx.restore();
    }
    if (!this.burst) {
      if (energy > 0) {
        this.emit('el', (6 + 26 * energy) * this.density, dt, () => emitElement(this.ps, t, ax, ay - s * 0.1, u, 0.8 + energy));
      }
      if (vortex > 0) this.drawVortex(ctx, ax, coreY, s, vortex, spin);
      if (charge > 0) {
        // Chispas que viajan hacia el cristal.
        this.emit('in', 40 * charge * this.density, dt, () => {
          const a = rand(0, Math.PI * 2);
          const r = rand(0.9, 1.5) * s;
          this.ps.add({ kind: t.particle === 'ash' ? 'mote' : 'spark', x: ax + Math.cos(a) * r, y: coreY + Math.sin(a) * r * 0.7, vx: -Math.cos(a) * r * 2.4, vy: -Math.sin(a) * r * 1.7, life: 0.38, size: 0.016 * s, size1: 0.006 * s, color: Math.random() < 0.5 ? t.core : t.main });
        });
        this.drawElementCharge(ctx, ax, ay, s, charge, c, dt);
      }
      // 9–10. Ruptura: el cristal tiembla y se agrieta.
      const tremble = crack * s * 0.025;
      drawOffering(ctx, t, ax + rand(-1, 1) * tremble, crystalY + rx * 0.06 + rand(-1, 1) * tremble, s * 1.12, c, { glow: 0.5 + energy * 0.7 + crack * 0.5, inner: energy * 0.75 + crack * 0.5, crack });
      if (crack > 0) this.shake = Math.max(this.shake, crack * t.shake * 0.35);
      if (c >= K('release')) this.release(ax, crystalY, s);
    }

    // 11–12. Liberación: columna de luz que sube y se disipa.
    const pillar = seg(c, K('release'), K('release') + 0.12) * (1 - seg(c, K('dissipate') + 0.1, K('end') + 0.6));
    if (pillar > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pw = s * (0.55 + 0.25 * t.tier) * (1 - 0.3 * seg(c, K('dissipate'), K('end')));
      const g = ctx.createLinearGradient(ax - pw, 0, ax + pw, 0);
      g.addColorStop(0, rgba(t.glow, 0));
      g.addColorStop(0.5, rgba(t.core, 0.75 * pillar));
      g.addColorStop(1, rgba(t.glow, 0));
      ctx.fillStyle = g;
      ctx.fillRect(ax - pw, 0, pw * 2, ay);
      ctx.globalAlpha = pillar;
      ctx.drawImage(glowSprite(t.glow, 0.2), ax - s * 1.6, ay - s * 0.7, s * 3.2, s * 1.4);
      ctx.restore();
    }
    // Celestial: rayos divinos que bajan del techo durante todo el clímax.
    if (t.tier === 2) this.drawGodRays(ctx, ax, w, h, seg(c, K('accumulate'), K('peak')) * (1 - seg(c, K('values'), K('end') + 0.8)), c);

    // 13. Formación de las recompensas: estelas de luz del altar a cada carta.
    if (!this.formed && c >= K('form') && this.targets.length) {
      this.formed = true;
      for (const [tx, ty] of this.targets) {
        for (let i = 0; i < 14; i++) {
          const k = i / 14;
          this.ps.add({ kind: 'mote', x: ax, y: ay - s * 0.6, vx: (tx - ax) * (2.6 + k), vy: (ty - (ay - s * 0.6)) * (2.6 + k), drag: 3.2, life: 0.45 + k * 0.1, size: 0.05 * s, size1: 0.015 * s, color: k < 0.5 ? t.core : t.glow });
        }
      }
    }
    // Brasas y motas que quedan al final.
    if (this.burst) this.emit('after', 8 * this.density, dt, () => emitElement(this.ps, t, ax + rand(-1, 1) * s, ay - s * 0.2, u, 0.6));

    this.ps.draw(ctx);
  }

  /** Arcos de energía que giran alrededor del cristal (el "vórtice" del storyboard). */
  private drawVortex(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, k: number, spin: number): void {
    const t = this.t;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const arcs = 3 + t.tier * 2;
    for (let i = 0; i < arcs; i++) {
      const r = s * (0.55 + 0.12 * (i % 3));
      const flat = 0.3 + 0.06 * (i % 2);
      const a0 = spin * (1.2 + i * 0.13) * (i % 2 ? -1 : 1) + i * 2.1;
      const len = 1.4 + 0.5 * Math.sin(spin + i);
      for (const [wdt, alpha, col] of [[0.06, 0.25, t.glow], [0.018, 0.9, t.core]] as const) {
        ctx.strokeStyle = rgba(col, alpha * k);
        ctx.lineWidth = wdt * s;
        ctx.beginPath();
        ctx.ellipse(x, y + s * 0.05 * (i - 1), r, r * flat, -0.12 + i * 0.07, a0, a0 + len);
        ctx.stroke();
      }
    }
    // Primordial y Celestial: descargas (rayos quebrados) entre puntos del vórtice.
    if (t.tier >= 1 && k > 0.6 && Math.random() < 0.35 + t.tier * 0.15) {
      ctx.strokeStyle = rgba(t.tier === 2 ? '#ffffff' : '#e3c2ff', 0.9);
      ctx.lineWidth = s * 0.01;
      ctx.beginPath();
      let px = x + rand(-0.6, 0.6) * s;
      let py = y + rand(-0.3, 0.3) * s;
      ctx.moveTo(px, py);
      for (let j = 0; j < 6; j++) {
        px += (x - px) * 0.3 + rand(-0.12, 0.12) * s;
        py += (y - py) * 0.3 + rand(-0.12, 0.12) * s;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Lo propio de cada elemento mientras se carga (púas de hielo, raíces que trepan, humo que se arremolina...). */
  private drawElementCharge(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, k: number, c: number, dt: number): void {
    const t = this.t;
    ctx.save();
    if (t.particle === 'frost') {
      // Púas de hielo que brotan alrededor del borde del altar.
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.3;
        const px = x + Math.cos(a) * s * 0.62;
        const py = y + Math.sin(a) * s * 0.14;
        const hgt = s * (0.18 + 0.12 * ((i * 7) % 3)) * smooth(clamp01(k * 1.3 - i * 0.03));
        const g = ctx.createLinearGradient(0, py - hgt, 0, py);
        g.addColorStop(0, 'rgba(240,250,255,.95)');
        g.addColorStop(1, 'rgba(90,170,255,.55)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(px - s * 0.035, py);
        ctx.lineTo(px + Math.cos(a) * s * 0.04, py - hgt);
        ctx.lineTo(px + s * 0.035, py);
        ctx.fill();
      }
    } else if (t.particle === 'leaf') {
      // Raíces que trepan en espiral alrededor del cristal.
      ctx.lineCap = 'round';
      for (let v = 0; v < 3; v++) {
        ctx.strokeStyle = v % 2 ? 'rgba(90,60,30,.95)' : 'rgba(60,140,50,.95)';
        ctx.lineWidth = s * 0.03;
        ctx.beginPath();
        const n = Math.floor(30 * k);
        for (let i = 0; i <= n; i++) {
          const q = i / 30;
          const a = q * Math.PI * 3 + (v * Math.PI * 2) / 3 + c * 0.6;
          const px = x + Math.cos(a) * s * (0.5 - q * 0.15);
          const py = y - q * s * 0.9 + Math.sin(a) * s * 0.12;
          if (i) ctx.lineTo(px, py);
          else ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
    } else if (t.particle === 'ash') {
      // Humo que se arremolina y se oscurece alrededor.
      for (let i = 0; i < 2; i++) {
        this.emit(`sm${i}`, 7 * k * this.density, dt, () => {
          const a = rand(0, Math.PI * 2);
          this.ps.add({ kind: 'smoke', x: x + Math.cos(a) * s * 0.9, y: y - s * 0.4 + Math.sin(a) * s * 0.3, vx: -Math.sin(a) * s * 0.8, vy: Math.cos(a) * s * 0.25 - s * 0.1, drag: 0.8, life: 1.4, size: 0.2 * s, size1: 0.45 * s, color: Math.random() < 0.5 ? '#4a4550' : '#7b766f', alpha: 0.8 });
        });
      }
    } else if (t.particle === 'ember') {
      // Remolino de llamas doradas.
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.5 * k;
      ctx.drawImage(glowSprite('#ff8a1f', 0.1), x - s * 1.2, y - s * 1.4, s * 2.4, s * 1.6);
    } else if (t.particle === 'arcane') {
      // Distorsión: ondas finas que se cierran sobre el cristal.
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 3; i++) {
        const q = (c * 1.4 + i / 3) % 1;
        ctx.strokeStyle = rgba('#d6b0ff', (1 - q) * 0.5 * k);
        ctx.lineWidth = s * 0.01;
        ctx.beginPath();
        ctx.ellipse(x, y - s * 0.5, s * (1.4 - q * 1.1), s * (0.6 - q * 0.45), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (t.particle === 'star') {
      // Constelación: estrellas que se encienden alrededor y se unen con líneas.
      ctx.globalCompositeOperation = 'lighter';
      const pts: [number, number][] = [];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + c * 0.3;
        pts.push([x + Math.cos(a) * s * 0.95, y - s * 0.5 + Math.sin(a) * s * 0.45]);
      }
      ctx.strokeStyle = rgba('#fff4cf', 0.45 * k);
      ctx.lineWidth = s * 0.006;
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.closePath();
      ctx.stroke();
      for (const [px, py] of pts) ctx.drawImage(glowSprite('#ffffff', 0.4), px - s * 0.05, py - s * 0.05, s * 0.1, s * 0.1);
    }
    ctx.restore();
  }

  /** La explosión: fragmentos reales de las facetas, destello, ondas, partículas del elemento y sacudida. */
  private release(x: number, y: number, s: number): void {
    this.burst = true;
    const t = this.t;
    const d = this.density;
    shatterImage(this.ps, offeringImage(t.kind), coverOf(t.kind), x, y + s * 0.06, s * 1.12, 1 + t.tier * 0.3);
    this.shake = t.shake;
    // Destello acotado: ilumina el altar sin dejar la pantalla en blanco (revisión fotograma a fotograma).
    this.ps.add({ kind: 'flash', x, y: y - s * 0.5, life: 0.4 + t.tier * 0.12, size: s * (1.1 + t.tier * 0.4), size1: s * (2 + t.tier * 0.8), color: t.core, alpha: 0.7 });
    this.ps.add({ kind: 'flash', x, y: y - s * 0.5, life: 0.8, size: s * 0.7, size1: s * 1.8, color: t.glow, alpha: 0.55 });
    // Rayos de luz que salen en todas direcciones (explosión del vídeo, 2,2 s).
    for (let i = 0; i < Math.round((26 + 14 * t.tier) * Math.min(1, d + 0.3)); i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(3, 6) * s;
      this.ps.add({ kind: 'spark', x, y: y - s * 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8, drag: 4, life: rand(0.35, 0.6), size: 0.03 * s, size1: 0.01 * s, color: Math.random() < 0.5 ? t.core : t.glow });
    }
    for (let i = 0; i < 2 + t.tier; i++) {
      this.ps.add({ kind: 'ring', x, y: y + s * 0.05, life: 0.7 + i * 0.18, size: s * 0.3, size1: s * (2.2 + i * 0.6), color: rgba(i % 2 ? t.glow : t.core, 0.85), orbit: undefined });
    }
    const n = Math.round((60 + 40 * t.tier) * d);
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(0.8, 2.4) * s;
      const vx = Math.cos(a) * sp;
      const vy = Math.sin(a) * sp * 0.75 - s * 0.4;
      switch (t.particle) {
        case 'ember':
          this.ps.add({ kind: 'ember', x, y: y - s * 0.5, vx, vy, ay: s * 0.8, drag: 1.4, life: rand(0.7, 1.4), size: 0.02 * s, size1: 0.006 * s, color: Math.random() < 0.5 ? '#ffd77a' : '#ff9a2a' });
          break;
        case 'frost':
          this.ps.add({ kind: 'frost', x, y: y - s * 0.5, vx, vy, drag: 2, vrot: rand(-5, 5), life: rand(0.8, 1.5), size: 0.035 * s, size1: 0.01 * s, color: Math.random() < 0.6 ? '#e8f7ff' : '#62b6ff' });
          break;
        case 'leaf':
          this.ps.add({ kind: Math.random() < 0.6 ? 'leaf' : 'petal', x, y: y - s * 0.5, vx, vy, ay: s * 0.35, drag: 1.6, vrot: rand(-6, 6), life: rand(1, 1.8), size: 0.04 * s, color: ['#6fdc4a', '#b7f36a', '#2f9a3a', '#f9d8ff'][i % 4] });
          break;
        case 'ash':
          this.ps.add(i % 5 ? { kind: 'flake', x, y: y - s * 0.5, vx, vy, ay: s * 0.2, drag: 1.6, vrot: rand(-6, 6), life: rand(1, 2), size: 0.02 * s, color: Math.random() < 0.25 ? '#ff8a4a' : '#d8d1c8' } : { kind: 'smoke', x: x + vx * 0.1, y: y - s * 0.5 + vy * 0.1, vx: vx * 0.4, vy: vy * 0.4, drag: 1.2, life: rand(1.4, 2.2), size: 0.3 * s, size1: 0.8 * s, color: Math.random() < 0.5 ? '#3c3842' : '#8a847c', alpha: 0.85 });
          break;
        case 'arcane':
          this.ps.add(i % 4 ? { kind: 'spark', x, y: y - s * 0.5, vx, vy, drag: 1.8, life: rand(0.6, 1.2), size: 0.02 * s, size1: 0.006 * s, color: Math.random() < 0.65 ? '#c08cff' : '#ffd56a' } : { kind: 'glyph', glyph: i, x, y: y - s * 0.5, vx: vx * 0.6, vy: vy * 0.6, drag: 1.4, vrot: rand(-3, 3), life: rand(1, 1.6), size: 0.06 * s, color: '#e6ccff' });
          break;
        case 'star':
          this.ps.add({ kind: Math.random() < 0.5 ? 'star' : 'spark', x, y: y - s * 0.5, vx: vx * 1.2, vy: vy * 1.2, drag: 1.5, vrot: rand(-4, 4), life: rand(0.9, 1.8), size: 0.04 * s, size1: 0.01 * s, color: Math.random() < 0.5 ? '#ffffff' : '#ffe39a' });
          break;
      }
    }
  }

  private drawGodRays(ctx: CanvasRenderingContext2D, x: number, w: number, h: number, k: number, c: number): void {
    if (k <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.16 + Math.sin(c * 0.5 + i) * 0.03;
      ctx.save();
      ctx.translate(x, -h * 0.1);
      ctx.rotate(a);
      const g = ctx.createLinearGradient(0, 0, 0, h * 0.9);
      g.addColorStop(0, rgba('#fff6dc', 0.32 * k));
      g.addColorStop(1, rgba('#ffe39a', 0));
      ctx.fillStyle = g;
      const bw = w * (0.04 + 0.03 * (i % 3));
      ctx.beginPath();
      ctx.moveTo(-bw * 0.3, 0);
      ctx.lineTo(bw * 0.3, 0);
      ctx.lineTo(bw, h * 0.9);
      ctx.lineTo(-bw, h * 0.9);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}
