/**
 * Efectos del Santuario en lienzo 2D: partículas de cada elemento, círculos de runas, emblemas de los altares,
 * fragmentos del cristal y ondas. Lo usan la vista de los altares (menú) y la apertura. Solo dibuja.
 */
import { mix, rgba, type OfferingTheme } from './themes';

export const rand = (a: number, b: number): number => a + Math.random() * (b - a);
export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
export const seg = (t: number, a: number, b: number): number => clamp01((t - a) / (b - a));
export const smooth = (k: number): number => k * k * (3 - 2 * k);

// ---------------- Sprites de luz (más rápidos que crear degradados por partícula) ----------------

const glowCache = new Map<string, HTMLCanvasElement>();
export function glowSprite(color: string, hard = 0.25): HTMLCanvasElement {
  const key = `${color}|${hard}`;
  let c = glowCache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(hard, rgba(color, 0.9));
  gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  glowCache.set(key, c);
  return c;
}

const smokeCache = new Map<string, HTMLCanvasElement>();
function smokeSprite(color: string): HTMLCanvasElement {
  let c = smokeCache.get(color);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 9; i++) {
    const x = 48 + Math.cos(i * 2.4) * 16;
    const y = 48 + Math.sin(i * 2.4) * 12;
    const gr = g.createRadialGradient(x, y, 0, x, y, 30);
    gr.addColorStop(0, rgba(color, 0.35));
    gr.addColorStop(1, rgba(color, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, 96, 96);
  }
  smokeCache.set(color, c);
  return c;
}

// ---------------- Partículas ----------------

export type PKind = 'mote' | 'ember' | 'spark' | 'frost' | 'leaf' | 'flake' | 'smoke' | 'glyph' | 'star' | 'tile' | 'ring' | 'flash' | 'petal';

export interface Part {
  kind: PKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ay: number;
  drag: number;
  life: number;
  age: number;
  size: number;
  size1: number;
  rot: number;
  vrot: number;
  color: string;
  alpha: number;
  /** Partícula que gira alrededor de un punto (vórtice). */
  orbit?: { cx: number; cy: number; r: number; ang: number; vang: number; vr: number; flat: number };
  /** Trozo de la imagen de la Ofrenda (fragmento de la ruptura): imagen y rectángulo de origen. */
  img?: CanvasImageSource;
  src?: [number, number, number, number];
  /** Forma irregular del trozo (puntos en −0,5…0,5 de la celda). */
  shape?: [number, number][];
  scale?: number;
  glyph?: number;
}

export class Particles {
  list: Part[] = [];
  constructor(private readonly max = 700) {}

  add(p: Partial<Part> & { kind: PKind; x: number; y: number; life: number; size: number; color: string }): Part | null {
    if (this.list.length >= this.max) return null;
    const full: Part = { vx: 0, vy: 0, ay: 0, drag: 0, age: 0, size1: p.size, rot: rand(0, 6.28), vrot: 0, alpha: 1, ...p };
    this.list.push(full);
    return full;
  }

  update(dt: number): void {
    this.list = this.list.filter((p) => {
      p.age += dt;
      if (p.age >= p.life) return false;
      if (p.orbit) {
        const o = p.orbit;
        o.ang += o.vang * dt;
        o.r = Math.max(0, o.r + o.vr * dt);
        p.x = o.cx + Math.cos(o.ang) * o.r;
        p.y = o.cy + Math.sin(o.ang) * o.r * o.flat;
      } else {
        const f = Math.exp(-p.drag * dt);
        p.vx *= f;
        p.vy = p.vy * f + p.ay * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      p.rot += p.vrot * dt;
      return true;
    });
  }

  draw(ctx: CanvasRenderingContext2D): void {
    // Primero lo que tapa (humo, hojas, ceniza), después la luz aditiva.
    for (const pass of [0, 1]) {
      ctx.globalCompositeOperation = pass ? 'lighter' : 'source-over';
      for (const p of this.list) {
        const additive = !(p.kind === 'smoke' || p.kind === 'leaf' || p.kind === 'flake' || p.kind === 'petal' || p.kind === 'tile');
        if (additive !== !!pass) continue;
        const k = p.age / p.life;
        const fade = k < 0.12 ? k / 0.12 : 1 - Math.max(0, (k - 0.55) / 0.45);
        const a = p.alpha * fade;
        if (a <= 0.003) continue;
        const size = p.size + (p.size1 - p.size) * k;
        ctx.globalAlpha = a;
        drawPart(ctx, p, size);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}

function star4(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = rot + (i * Math.PI) / 4;
    const rr = i % 2 ? r * 0.22 : r;
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

const GLYPHS: [number, number][][][] = [
  [[[-1, -1], [1, -1], [0, 1], [-1, -1]]],
  [[[0, -1], [0, 1]], [[-1, 0], [1, 0]], [[-0.7, -0.7], [0.7, 0.7]]],
  [[[-1, 1], [0, -1], [1, 1]], [[-0.5, 0.2], [0.5, 0.2]]],
  [[[-1, -1], [-1, 1], [1, 1]], [[0, -1], [1, -0.3]]],
  [[[0, -1], [1, 0], [0, 1], [-1, 0], [0, -1]], [[0, -0.4], [0, 0.4]]],
];

export function drawGlyph(ctx: CanvasRenderingContext2D, idx: number, x: number, y: number, r: number, rot: number): void {
  const strokes = GLYPHS[idx % GLYPHS.length];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  for (const st of strokes) st.forEach(([px, py], i) => (i ? ctx.lineTo(px * r, py * r) : ctx.moveTo(px * r, py * r)));
  ctx.stroke();
  ctx.restore();
}

function drawPart(ctx: CanvasRenderingContext2D, p: Part, size: number): void {
  switch (p.kind) {
    case 'mote':
    case 'flash':
      ctx.drawImage(glowSprite(p.color, p.kind === 'flash' ? 0.12 : 0.3), p.x - size, p.y - size, size * 2, size * 2);
      break;
    case 'ember':
    case 'spark': {
      const sp = Math.hypot(p.vx, p.vy) || 1;
      const len = Math.min(size * 6, sp * (p.kind === 'spark' ? 0.06 : 0.035));
      ctx.strokeStyle = p.color;
      ctx.lineWidth = size * 0.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - (p.vx / sp) * len, p.y - (p.vy / sp) * len);
      ctx.stroke();
      ctx.drawImage(glowSprite(p.color), p.x - size * 2, p.y - size * 2, size * 4, size * 4);
      break;
    }
    case 'frost':
    case 'star':
      ctx.fillStyle = p.color;
      star4(ctx, p.x, p.y, size, p.rot);
      ctx.drawImage(glowSprite(p.color), p.x - size * 1.4, p.y - size * 1.4, size * 2.8, size * 2.8);
      break;
    case 'glyph':
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1, size * 0.18);
      ctx.lineCap = 'round';
      drawGlyph(ctx, p.glyph ?? 0, p.x, p.y, size, p.rot);
      ctx.drawImage(glowSprite(p.color), p.x - size * 1.6, p.y - size * 1.6, size * 3.2, size * 3.2);
      break;
    case 'leaf':
    case 'petal': {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, 0.55 + 0.45 * Math.sin(p.age * 6 + p.rot));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, size, size * (p.kind === 'petal' ? 0.6 : 0.42), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,60,20,.5)';
      ctx.lineWidth = Math.max(0.5, size * 0.08);
      ctx.beginPath();
      ctx.moveTo(-size, 0);
      ctx.lineTo(size, 0);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'flake':
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-size / 2, -size / 3, size, size * 0.66);
      ctx.restore();
      break;
    case 'smoke':
      ctx.drawImage(smokeSprite(p.color), p.x - size, p.y - size, size * 2, size * 2);
      break;
    case 'ring':
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1, size * 0.06 * (1 - p.age / p.life) + 1);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, size, size * (p.orbit?.flat ?? 0.32), 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'tile': {
      const [sx, sy, sw, sh] = p.src!;
      const k = p.scale ?? 1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.shape) {
        ctx.beginPath();
        p.shape.forEach(([px, py], i) => (i ? ctx.lineTo(px * sw * k, py * sh * k) : ctx.moveTo(px * sw * k, py * sh * k)));
        ctx.closePath();
        ctx.save();
        ctx.clip();
      }
      ctx.drawImage(p.img!, sx - sw * 0.25, sy - sh * 0.25, sw * 1.5, sh * 1.5, (-sw * 1.5 * k) / 2, (-sh * 1.5 * k) / 2, sw * 1.5 * k, sh * 1.5 * k);
      if (p.shape) {
        ctx.restore();
        ctx.strokeStyle = 'rgba(255,240,210,.55)';
        ctx.lineWidth = Math.max(0.8, sw * k * 0.04);
        ctx.stroke();
      }
      ctx.restore();
      break;
    }
  }
}

/** Partícula de ambiente del elemento, saliendo de (x, y) (un punto del cristal o del altar). */
export function emitElement(ps: Particles, t: OfferingTheme, x: number, y: number, scale: number, power = 1): void {
  const u = scale;
  switch (t.particle) {
    case 'ember':
      ps.add({ kind: 'ember', x: x + rand(-0.4, 0.4) * u, y: y + rand(-0.1, 0.1) * u, vx: rand(-0.2, 0.2) * u, vy: -rand(0.5, 1.2) * u * power, ay: -0.2 * u, drag: 0.6, life: rand(0.9, 1.8), size: rand(0.012, 0.022) * u, size1: 0.005 * u, color: Math.random() < 0.5 ? '#ffb347' : '#ffd77a' });
      break;
    case 'frost':
      ps.add({ kind: 'frost', x, y, life: rand(1.2, 2.2), size: rand(0.02, 0.035) * u, size1: 0.008 * u, color: Math.random() < 0.6 ? '#dff4ff' : '#7cc4ff', vrot: rand(-2, 2), orbit: { cx: x, cy: y - 0.35 * u, r: rand(0.25, 0.5) * u, ang: rand(0, 6.28), vang: rand(1.2, 2.2) * (Math.random() < 0.5 ? 1 : -1), vr: -0.05 * u, flat: 0.35 } });
      break;
    case 'leaf':
      if (Math.random() < 0.6) ps.add({ kind: 'leaf', x: x + rand(-0.4, 0.4) * u, y, vx: rand(-0.2, 0.2) * u, vy: -rand(0.3, 0.7) * u * power, drag: 0.4, vrot: rand(-3, 3), life: rand(1.4, 2.4), size: rand(0.025, 0.04) * u, color: Math.random() < 0.5 ? '#6fdc4a' : '#b7f36a' });
      else ps.add({ kind: 'mote', x: x + rand(-0.4, 0.4) * u, y, vy: -rand(0.2, 0.5) * u, life: rand(1, 2), size: rand(0.02, 0.035) * u, color: '#8dff9a' });
      break;
    case 'ash':
      if (Math.random() < 0.45) ps.add({ kind: 'smoke', x: x + rand(-0.3, 0.3) * u, y: y + rand(-0.2, 0.1) * u, vx: rand(-0.1, 0.1) * u, vy: -rand(0.12, 0.3) * u, drag: 0.3, life: rand(1.8, 3), size: rand(0.12, 0.2) * u, size1: rand(0.3, 0.45) * u, color: Math.random() < 0.5 ? '#3e2f52' : '#7d6a92', alpha: 0.75 });
      else ps.add({ kind: Math.random() < 0.2 ? 'ember' : 'flake', x: x + rand(-0.45, 0.45) * u, y, vx: rand(-0.15, 0.15) * u, vy: -rand(0.2, 0.55) * u, drag: 0.4, vrot: rand(-4, 4), life: rand(1.4, 2.6), size: rand(0.01, 0.018) * u, color: Math.random() < 0.3 ? '#d08cff' : '#cfc3d8' });
      break;
    case 'arcane':
      if (Math.random() < 0.35) ps.add({ kind: 'glyph', glyph: Math.floor(rand(0, 5)), x: x + rand(-0.45, 0.45) * u, y, vy: -rand(0.15, 0.35) * u, vrot: rand(-1, 1), life: rand(1.4, 2.4), size: rand(0.025, 0.04) * u, color: Math.random() < 0.7 ? '#c08cff' : '#ffd56a' });
      else ps.add({ kind: 'mote', x, y, life: rand(1, 2), size: rand(0.018, 0.03) * u, color: Math.random() < 0.7 ? '#b46bff' : '#ffd56a', orbit: { cx: x, cy: y - 0.4 * u, r: rand(0.3, 0.55) * u, ang: rand(0, 6.28), vang: rand(1.5, 2.6), vr: -0.08 * u, flat: 0.4 } });
      break;
    case 'star':
      ps.add({ kind: Math.random() < 0.5 ? 'star' : 'mote', x: x + rand(-0.55, 0.55) * u, y: y + rand(-0.9, 0.1) * u, vy: -rand(0.05, 0.2) * u, vrot: rand(-1, 1), life: rand(0.8, 1.8), size: rand(0.02, 0.04) * u, color: Math.random() < 0.5 ? '#ffffff' : '#ffe39a' });
      break;
  }
}

// ---------------- Círculos de runas y emblemas ----------------

/** Círculo de runas en el suelo/altar (elipse en perspectiva). Más anillos y figuras cuanto más rara la Ofrenda. */
export function drawRuneCircle(ctx: CanvasRenderingContext2D, t: OfferingTheme, x: number, y: number, r: number, flat: number, alpha: number, rot: number, rings = t.runeRings): void {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  ctx.scale(1, flat);
  ctx.lineCap = 'round';
  for (let k = 0; k < rings; k++) {
    const rr = r * (1 - k * 0.22);
    const dir = k % 2 ? -1 : 1;
    const a = alpha * (1 - k * 0.15);
    ctx.strokeStyle = rgba(t.glow, 0.35 * a);
    ctx.lineWidth = r * 0.05;
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = rgba(t.core, 0.85 * a);
    ctx.lineWidth = Math.max(1, r * 0.012);
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, rr * 0.86, 0, Math.PI * 2);
    ctx.stroke();
    // Runas entre los dos aros.
    const n = 10 + k * 4;
    ctx.lineWidth = Math.max(1, r * 0.014);
    for (let i = 0; i < n; i++) {
      const ang = rot * dir + (i / n) * Math.PI * 2;
      drawGlyph(ctx, i + k, Math.cos(ang) * rr * 0.93, Math.sin(ang) * rr * 0.93, rr * 0.045, ang + Math.PI / 2);
    }
  }
  // Figura interior: triángulo (elemental), hexagrama (Primordial), estrella de ocho puntas (Celestial).
  const pts = t.tier === 2 ? 8 : t.tier === 1 ? 6 : 3;
  const step = t.tier === 2 ? 3 : t.tier === 1 ? 2 : 1;
  ctx.strokeStyle = rgba(t.core, 0.6 * alpha);
  ctx.lineWidth = Math.max(1, r * 0.01);
  ctx.beginPath();
  for (let i = 0; i <= pts; i++) {
    const ang = -rot * 0.6 + ((i * step) / pts) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(ang) * r * 0.6;
    const py = Math.sin(ang) * r * 0.6;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

/** Símbolo del elemento en el frente del altar (llama, copo, hoja, humo, ojo arcano, estrella). */
export function drawEmblem(ctx: CanvasRenderingContext2D, t: OfferingTheme, x: number, y: number, r: number, light: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(glowSprite(t.glow), -r * 2.4, -r * 2.4, r * 4.8, r * 4.8);
  ctx.globalCompositeOperation = 'source-over';
  // Disco de piedra con borde de luz.
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = mix(t.deep, '#000000', 0.55);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = rgba(t.main, 0.6 + 0.4 * light);
  ctx.lineWidth = r * 0.12;
  ctx.stroke();
  ctx.fillStyle = rgba(mix(t.main, t.core, 0.4), 0.55 + 0.45 * light);
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = r * 0.14;
  ctx.lineCap = 'round';
  const s = r * 0.6;
  ctx.beginPath();
  switch (t.particle) {
    case 'ember':
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.7, -s * 0.2, s * 0.7, s * 0.6, 0, s * 0.8);
      ctx.bezierCurveTo(-s * 0.7, s * 0.6, -s * 0.7, -s * 0.1, -s * 0.15, -s * 0.4);
      ctx.quadraticCurveTo(-s * 0.05, 0, 0, -s);
      ctx.fill();
      break;
    case 'frost':
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.moveTo(Math.cos(a) * s, Math.sin(a) * s);
        ctx.lineTo(-Math.cos(a) * s, -Math.sin(a) * s);
      }
      ctx.stroke();
      break;
    case 'leaf':
      ctx.ellipse(0, 0, s * 0.45, s * 0.95, 0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'ash':
      ctx.arc(0, 0, s * 0.75, 0.3, Math.PI * 1.7);
      ctx.moveTo(s * 0.3, -s * 0.1);
      ctx.arc(0, 0, s * 0.35, -0.3, Math.PI * 1.2);
      ctx.stroke();
      break;
    case 'arcane':
      ctx.ellipse(0, 0, s, s * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'star':
      star4(ctx, 0, 0, s * 1.1, 0);
      break;
  }
  ctx.restore();
}

/**
 * Ruptura: la imagen de la Ofrenda se parte en trozos (rejilla irregular) que salen despedidos desde su sitio.
 * `x, y` = base de la Ofrenda en pantalla; `h` = alto con que se dibuja; `cover` = qué trozos tienen dibujo.
 */
export function shatterImage(ps: Particles, img: HTMLImageElement, cover: boolean[][], x: number, y: number, h: number, power: number): void {
  const N = cover.length;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const k = h / ih;
  const w = iw * k;
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (!cover[r][c]) continue;
      const sw = iw / N;
      const sh = ih / N;
      const cx = x - w / 2 + (c + 0.5) * sw * k;
      const cy = y - h + (r + 0.5) * sh * k;
      const dx = cx - x;
      const dy = cy - (y - h * 0.5);
      const len = Math.hypot(dx, dy) || 1;
      const sp = rand(0.9, 1.8) * h * power;
      // Polígono irregular de 4–6 vértices: trozos con aristas de rotura, no cuadrados.
      const nv = 4 + Math.floor(rand(0, 3));
      const shape: [number, number][] = Array.from({ length: nv }, (_, i) => {
        const a = (i / nv) * Math.PI * 2 + rand(-0.35, 0.35);
        const rr = rand(0.42, 0.72);
        return [Math.cos(a) * rr, Math.sin(a) * rr];
      });
      ps.add({ kind: 'tile', img, shape, src: [c * sw, r * sh, sw, sh], scale: k * rand(0.9, 1.05), x: cx, y: cy, vx: (dx / len) * sp + rand(-0.2, 0.2) * h, vy: (dy / len) * sp - rand(0.3, 0.8) * h, ay: 1.6 * h, drag: 1.1, vrot: rand(-6, 6), rot: 0, life: rand(0.9, 1.4), size: 1, color: '#ffffff' });
    }
  }
}
