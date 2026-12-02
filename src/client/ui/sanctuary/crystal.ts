/**
 * Cristal de cada Ofrenda dibujado por código (lienzo 2D): gema facetada con luz por cara y soporte propio de su
 * elemento (garras de bronce, escarcha, raíces, metal calcinado, cuernos de oro, halo celestial). Al ser geometría,
 * la apertura puede elevarlo, agrietarlo y romperlo en sus facetas reales.
 *
 * Coordenadas: origen en la base del cristal (donde apoya en el altar); `s` = altura de la gema principal en px.
 */
import { mix, rgba, type OfferingTheme } from './themes';

type P = [number, number];
export interface Facet {
  pts: P[];
  shade: number;
  fill: string;
  top: string;
}

/** Plantilla de una gema: base en (0,0), punta en (0,-1), semiancho hw. Luz desde arriba a la izquierda. */
function gemTemplate(hw: number): { pts: P[]; shade: number }[] {
  const T: P = [0, -1];
  const SL: P = [-hw, -0.72];
  const SR: P = [hw * 0.95, -0.7];
  const ML: P = [-hw * 1.02, -0.3];
  const MR: P = [hw, -0.28];
  const BL: P = [-hw * 0.55, -0.04];
  const BR: P = [hw * 0.5, -0.03];
  const B: P = [0, 0.02];
  const F1: P = [-hw * 0.2, -0.74];
  const F2: P = [hw * 0.32, -0.72];
  const F3: P = [-hw * 0.25, -0.3];
  const F4: P = [hw * 0.3, -0.28];
  const F5: P = [0, -0.06];
  return [
    { pts: [T, SL, F1], shade: 0.78 },
    { pts: [T, F1, F2], shade: 1 },
    { pts: [T, F2, SR], shade: 0.45 },
    { pts: [SL, ML, F3, F1], shade: 0.52 },
    { pts: [F1, F3, F4, F2], shade: 0.86 },
    { pts: [F2, F4, MR, SR], shade: 0.28 },
    { pts: [ML, BL, F5, F3], shade: 0.36 },
    { pts: [F3, F5, F4], shade: 0.66 },
    { pts: [F4, F5, BR, MR], shade: 0.18 },
    { pts: [BL, B, BR, F5], shade: 0.12 },
  ];
}

const place = (p: P, cx: number, cy: number, h: number, rot: number): P => {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const x = p[0] * h;
  const y = p[1] * h;
  return [cx + x * c - y * s, cy + x * s + y * c];
};

const SIDE: { x: number; y: number; rot: number; h: number }[] = [
  { x: -0.22, y: 0.0, rot: -0.45, h: 0.42 },
  { x: 0.23, y: 0.0, rot: 0.42, h: 0.38 },
  { x: -0.1, y: 0.03, rot: -0.18, h: 0.34 },
  { x: 0.11, y: 0.03, rot: 0.2, h: 0.32 },
];

/** Todas las facetas del cristal (laterales primero, detrás de la principal), en unidades de la gema principal. */
export function facets(t: OfferingTheme): Facet[] {
  const out: Facet[] = [];
  const add = (cx: number, cy: number, h: number, rot: number, hw: number, dim: number) => {
    for (const f of gemTemplate(hw)) {
      const shade = f.shade * dim;
      const fill = shade < 0.5 ? mix(t.deep, t.main, shade / 0.5) : mix(t.main, t.core, ((shade - 0.5) / 0.5) * 0.75);
      out.push({ pts: f.pts.map((p) => place(p, cx, cy, h, rot)), shade, fill, top: mix(fill, t.core, 0.18) });
    }
  };
  for (let i = 0; i < Math.min(t.sideGems, SIDE.length); i++) {
    const g = SIDE[i];
    add(g.x, g.y - 0.02, g.h, g.rot, t.gemWidth * (t.holder === 'ice' ? 0.8 : 1), 0.85);
  }
  add(0, -0.04, 1, 0, t.gemWidth / 2, 1);
  return out;
}

const facetCache = new Map<string, Facet[]>();
export const facetsOf = (t: OfferingTheme): Facet[] => {
  let f = facetCache.get(t.kind);
  if (!f) facetCache.set(t.kind, (f = facets(t)));
  return f;
};

export function centroid(pts: P[]): P {
  let x = 0;
  let y = 0;
  for (const p of pts) {
    x += p[0];
    y += p[1];
  }
  return [x / pts.length, y / pts.length];
}

function poly(ctx: CanvasRenderingContext2D, pts: P[], s: number): void {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0] * s, p[1] * s) : ctx.moveTo(p[0] * s, p[1] * s)));
  ctx.closePath();
}

/** Una faceta con su degradado y el filo de luz. */
export function drawFacet(ctx: CanvasRenderingContext2D, f: Facet, s: number, t: OfferingTheme, edge = 0.55): void {
  const ys = f.pts.map((p) => p[1] * s);
  const g = ctx.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
  g.addColorStop(0, f.top);
  g.addColorStop(1, f.fill);
  ctx.fillStyle = g;
  poly(ctx, f.pts, s);
  ctx.fill();
  ctx.strokeStyle = rgba(t.core, edge * (0.4 + f.shade * 0.6));
  ctx.lineWidth = Math.max(0.6, s * 0.012);
  ctx.stroke();
}

/** Talón curvo (garra, cuerno, raíz) de la base a la punta, grueso abajo y afilado arriba. */
function talon(ctx: CanvasRenderingContext2D, s: number, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w: number): void {
  const n = 14;
  const left: P[] = [];
  const right: P[] = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const u = 1 - k;
    const x = u * u * x0 + 2 * u * k * cx + k * k * x1;
    const y = u * u * y0 + 2 * u * k * cy + k * k * y1;
    const dx = 2 * u * (cx - x0) + 2 * k * (x1 - cx);
    const dy = 2 * u * (cy - y0) + 2 * k * (y1 - cy);
    const len = Math.hypot(dx, dy) || 1;
    const ww = w * (1 - k * 0.92);
    left.push([x - (dy / len) * ww, y + (dx / len) * ww]);
    right.push([x + (dy / len) * ww, y - (dx / len) * ww]);
  }
  poly(ctx, [...left, ...right.reverse()], s);
}

function metal(ctx: CanvasRenderingContext2D, s: number, dark: string, light: string, y0 = 0.1, y1 = -0.6): CanvasGradient {
  const g = ctx.createLinearGradient(-0.3 * s, y0 * s, 0.25 * s, y1 * s);
  g.addColorStop(0, dark);
  g.addColorStop(0.55, light);
  g.addColorStop(1, mix(light, '#ffffff', 0.35));
  return g;
}

const PALETTE: Record<OfferingTheme['holder'], { dark: string; light: string; line: string }> = {
  claws: { dark: '#1e1209', light: '#8a5c2e', line: '#0c0704' },
  ice: { dark: '#141c30', light: '#6f8db8', line: '#070b16' },
  roots: { dark: '#1c1209', light: '#6e4a28', line: '#0c0704' },
  charred: { dark: '#0c0b0e', light: '#3e3a44', line: '#030304' },
  horns: { dark: '#170b28', light: '#5a3596', line: '#08040f' },
  halo: { dark: '#6a4a14', light: '#f3d98e', line: '#3a280a' },
};

/**
 * Jaula de garras (referencia del usuario): costillas curvas que salen de la copa, se abren alrededor de la gema y
 * se cierran por encima como un capullo. Las de detrás se dibujan antes que la gema y las de delante después.
 * `open` (0–1) abre la jaula como una flor (inicio de la ruptura).
 */
const RIBS = 5;
function ribs(ctx: CanvasRenderingContext2D, t: OfferingTheme, s: number, time: number, front: boolean, open: number): void {
  const p = PALETTE[t.holder];
  const top = 1.06 - open * 0.25;
  const r0 = 0.25;
  const rmax = 0.5 + open * 0.25;
  const rtop = 0.1 + open * 0.75;
  for (let i = 0; i < RIBS; i++) {
    const a = -Math.PI / 2 + i * ((Math.PI * 2) / RIBS) + Math.PI / RIBS * 0.5 + Math.sin(time * 0.4) * 0.03;
    const depth = Math.sin(a);
    if (front !== depth >= 0) continue;
    const cx = Math.cos(a);
    // Curva en (radio, altura) proyectada: x = R·cos(a); la profundidad sube/baja un poco el trazo (perspectiva).
    const n = 18;
    const pts: P[] = [];
    for (let k = 0; k <= n; k++) {
      const q = k / n;
      const u = 1 - q;
      const R = u * u * r0 + 2 * u * q * rmax * 1.15 + q * q * rtop;
      const y = -(2 * u * q * 0.5 + q * q * top) + depth * 0.06 * Math.sin(Math.PI * q);
      pts.push([R * cx, y]);
    }
    const w0 = (front ? 0.036 : 0.028) * (0.7 + 0.3 * Math.abs(depth));
    const left: P[] = [];
    const right: P[] = [];
    pts.forEach((pt, k) => {
      const nx = pts[Math.min(n, k + 1)];
      const pv = pts[Math.max(0, k - 1)];
      const dx = nx[0] - pv[0];
      const dy = nx[1] - pv[1];
      const len = Math.hypot(dx, dy) || 1;
      const ww = w0 * (1 - (k / n) * 0.92);
      left.push([pt[0] - (dy / len) * ww, pt[1] + (dx / len) * ww]);
      right.push([pt[0] + (dy / len) * ww, pt[1] - (dx / len) * ww]);
    });
    const shade = front ? 1 : 0.55;
    const g = ctx.createLinearGradient(-0.5 * s, 0, 0.5 * s, -0.6 * s);
    g.addColorStop(0, mix(p.dark, '#000000', 1 - shade));
    g.addColorStop(0.5 + cx * 0.3, mix(p.light, p.dark, 1 - shade));
    g.addColorStop(1, mix(p.dark, '#000000', 1 - shade));
    ctx.fillStyle = g;
    poly(ctx, [...left, ...right.reverse()], s);
    ctx.fill();
    ctx.strokeStyle = p.line;
    ctx.lineWidth = s * 0.009;
    ctx.stroke();
    if (front) {
      // Filo de luz (cálido por el brillo de la gema) y nudos ornamentales.
      ctx.strokeStyle = rgba(mix(p.light, t.glow, 0.35), 0.75);
      ctx.lineWidth = s * 0.008;
      ctx.beginPath();
      pts.forEach((pt, k) => (k ? ctx.lineTo((pt[0] - 0.01) * s, pt[1] * s) : ctx.moveTo((pt[0] - 0.01) * s, pt[1] * s)));
      ctx.stroke();
      for (const q of [0.22]) {
        const pt = pts[Math.round(q * n)];
        ctx.fillStyle = mix(p.light, '#ffffff', 0.25);
        ctx.beginPath();
        ctx.ellipse(pt[0] * s, pt[1] * s, w0 * 1.25 * s, w0 * 0.7 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = p.line;
        ctx.stroke();
      }
    }
    if (t.holder === 'charred' && front) {
      ctx.strokeStyle = rgba(t.accent, 0.5 + 0.3 * Math.sin(time * 3 + i));
      ctx.lineWidth = s * 0.006;
      ctx.beginPath();
      pts.slice(2, 12).forEach((pt, k) => (k ? ctx.lineTo(pt[0] * s, pt[1] * s) : ctx.moveTo(pt[0] * s, pt[1] * s)));
      ctx.stroke();
    }
    if (t.holder === 'roots' && front) {
      const pt = pts[Math.round(n * (0.35 + (i % 3) * 0.15))];
      ctx.save();
      ctx.translate(pt[0] * s, pt[1] * s);
      ctx.rotate(cx * 0.9 + Math.sin(time * 2 + i) * 0.15);
      const lg = ctx.createLinearGradient(-0.07 * s, 0, 0.07 * s, 0);
      lg.addColorStop(0, '#2f8a2a');
      lg.addColorStop(1, '#b7f36a');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.ellipse(0.05 * s * Math.sign(cx || 1), 0, 0.07 * s, 0.03 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (t.holder === 'ice' && front) {
      const pt = pts[Math.round(n * 0.55)];
      ctx.fillStyle = 'rgba(235,248,255,.85)';
      poly(ctx, [[pt[0] - 0.02, pt[1]], [pt[0] + cx * 0.09, pt[1] - 0.06], [pt[0] + 0.02, pt[1] + 0.02]], s);
      ctx.fill();
    }
  }
  // Remate de la jaula (cerrada): piña de oro sobre la punta.
  if (front && open < 0.3) {
    ctx.globalAlpha *= 1 - open / 0.3;
    ctx.fillStyle = metal(ctx, s, p.dark, p.light, -0.9, -1.25);
    ctx.beginPath();
    ctx.moveTo(-0.05 * s, -top * s + 0.02 * s);
    ctx.quadraticCurveTo(0, -(top + 0.16) * s, 0.05 * s, -top * s + 0.02 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = p.line;
    ctx.lineWidth = s * 0.008;
    ctx.stroke();
  }
}

/** Parte del soporte que va DETRÁS de la gema (halo, rayos, cuernos y costillas traseras de la jaula). */
export function drawHolderBack(ctx: CanvasRenderingContext2D, t: OfferingTheme, s: number, time: number, alpha = 1, open = 0): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (t.holder === 'halo') {
    ctx.save();
    ctx.translate(0, -0.6 * s);
    ctx.rotate(Math.sin(time * 0.6) * 0.06);
    for (const [r, w, a] of [[0.72, 0.045, 0.9], [0.8, 0.016, 0.6]] as const) {
      ctx.strokeStyle = rgba('#ffe6a0', a);
      ctx.lineWidth = w * s;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * s, r * 0.3 * s, -0.12, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) {
      const ang = -Math.PI / 2 + (i - 5.5) * 0.26 + Math.sin(time * 0.8 + i) * 0.02;
      const len = (i % 2 ? 0.8 : 1.15) * s;
      ctx.save();
      ctx.translate(0, -0.55 * s);
      ctx.rotate(ang);
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, rgba('#fff6d8', 0.6));
      g.addColorStop(1, rgba('#ffe39a', 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -0.022 * s);
      ctx.lineTo(len, 0);
      ctx.lineTo(0, 0.022 * s);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  if (t.holder === 'horns') {
    for (const side of [-1, 1]) {
      ctx.fillStyle = metal(ctx, s, '#6a4a10', '#ffd56a');
      talon(ctx, s, side * 0.2, -0.08, side * 0.66, -0.28, side * 0.5, -0.86, 0.06);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,20,0,.6)';
      ctx.lineWidth = s * 0.01;
      ctx.stroke();
    }
  }
  ribs(ctx, t, s, time, false, open);
  ctx.restore();
}

/** Parte del soporte que va DELANTE: costillas delanteras, copa y anillo de la base. */
export function drawHolderFront(ctx: CanvasRenderingContext2D, t: OfferingTheme, s: number, time: number, alpha = 1, open = 0): void {
  const p = PALETTE[t.holder];
  ctx.save();
  ctx.globalAlpha *= alpha;
  ribs(ctx, t, s, time, true, open);
  // Copa de metal donde se engasta la gema.
  const cup = ctx.createLinearGradient(-0.32 * s, 0, 0.32 * s, 0);
  cup.addColorStop(0, p.dark);
  cup.addColorStop(0.35, p.light);
  cup.addColorStop(0.6, mix(p.light, p.dark, 0.4));
  cup.addColorStop(1, p.dark);
  ctx.fillStyle = cup;
  ctx.beginPath();
  ctx.moveTo(-0.31 * s, -0.08 * s);
  ctx.quadraticCurveTo(-0.3 * s, 0.06 * s, -0.19 * s, 0.09 * s);
  ctx.lineTo(0.19 * s, 0.09 * s);
  ctx.quadraticCurveTo(0.3 * s, 0.06 * s, 0.31 * s, -0.08 * s);
  ctx.quadraticCurveTo(0, -0.01 * s, -0.31 * s, -0.08 * s);
  ctx.fill();
  ctx.strokeStyle = p.line;
  ctx.lineWidth = s * 0.012;
  ctx.stroke();
  ctx.strokeStyle = rgba(mix(p.light, '#ffffff', 0.4), 0.8);
  ctx.lineWidth = s * 0.008;
  ctx.beginPath();
  ctx.moveTo(-0.29 * s, -0.07 * s);
  ctx.quadraticCurveTo(0, 0, 0.29 * s, -0.07 * s);
  ctx.stroke();
  // Gema engastada en la copa.
  ctx.fillStyle = t.holder === 'ice' ? '#e6f6ff' : t.holder === 'roots' ? '#b7f36a' : t.holder === 'charred' ? t.accent : t.holder === 'horns' ? '#ffd56a' : '#ffe39a';
  ctx.beginPath();
  ctx.ellipse(0, 0.04 * s, 0.035 * s, 0.025 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Grietas de luz sobre la gema (inicio de la ruptura): `k` 0–1. Se dibujan en mezcla aditiva. */
export function drawCracks(ctx: CanvasRenderingContext2D, t: OfferingTheme, s: number, k: number): void {
  if (k <= 0) return;
  const lines: P[][] = [
    [[0, -0.95], [-0.04, -0.7], [0.03, -0.5], [-0.02, -0.25], [0.02, -0.05]],
    [[-0.04, -0.7], [-0.2, -0.55], [-0.26, -0.35]],
    [[0.03, -0.5], [0.18, -0.42], [0.25, -0.25]],
    [[-0.02, -0.25], [-0.16, -0.12]],
    [[0.02, -0.75], [0.14, -0.68]],
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  lines.forEach((ln, i) => {
    const show = Math.max(0, Math.min(1, k * 1.6 - i * 0.15));
    if (!show) return;
    const n = Math.max(2, Math.ceil(ln.length * show));
    for (const [w, a, c] of [[0.05, 0.35, t.glow], [0.018, 0.95, t.core]] as const) {
      ctx.strokeStyle = rgba(c, a * show);
      ctx.lineWidth = w * s;
      ctx.beginPath();
      ln.slice(0, n).forEach((p, j) => (j ? ctx.lineTo(p[0] * s, p[1] * s) : ctx.moveTo(p[0] * s, p[1] * s)));
      ctx.stroke();
    }
  });
  ctx.restore();
}

/** Halo de luz alrededor del cristal (aditivo). `k` = intensidad. */
export function drawGlow(ctx: CanvasRenderingContext2D, t: OfferingTheme, s: number, k: number, cy = -0.5): void {
  if (k <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const r = s * (0.9 + k * 0.5);
  const g = ctx.createRadialGradient(0, cy * s, 0, 0, cy * s, r);
  g.addColorStop(0, rgba(t.core, 0.55 * k));
  g.addColorStop(0.25, rgba(t.glow, 0.42 * k));
  g.addColorStop(1, rgba(t.glow, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-r, cy * s - r, r * 2, r * 2);
  ctx.restore();
}

/**
 * Cristal completo en (x, y) con altura `s`. `inner` = brillo interior extra (0–1), `crack` = grietas (0–1),
 * `holder` = opacidad del soporte (se disuelve en la ruptura).
 */
export function drawCrystal(ctx: CanvasRenderingContext2D, t: OfferingTheme, x: number, y: number, s: number, time: number, o: { inner?: number; crack?: number; holder?: number; glow?: number; open?: number } = {}): void {
  ctx.save();
  ctx.translate(x, y);
  drawGlow(ctx, t, s, o.glow ?? 0.6);
  drawHolderBack(ctx, t, s, time, o.holder ?? 1, o.open ?? 0);
  for (const f of facetsOf(t)) drawFacet(ctx, f, s, t);
  // Luz interior: el núcleo late (más fuerte al cargar energía).
  const inner = o.inner ?? 0;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 0.25 + 0.1 * Math.sin(time * 3) + inner * 0.75;
  const g = ctx.createRadialGradient(0, -0.48 * s, 0, 0, -0.48 * s, s * 0.42);
  g.addColorStop(0, rgba(t.core, 0.8 * pulse));
  g.addColorStop(0.5, rgba(t.main, 0.35 * pulse));
  g.addColorStop(1, rgba(t.main, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, -0.48 * s, s * 0.34, s * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Destello en la arista superior.
  const tw = 0.5 + 0.5 * Math.sin(time * 2.3);
  ctx.fillStyle = rgba('#ffffff', 0.5 * tw);
  ctx.beginPath();
  ctx.ellipse(-0.06 * s, -0.78 * s, 0.012 * s, 0.07 * s, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawCracks(ctx, t, s, o.crack ?? 0);
  drawHolderFront(ctx, t, s, time, o.holder ?? 1, o.open ?? 0);
  ctx.restore();
}
