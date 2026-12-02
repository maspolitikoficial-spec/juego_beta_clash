/**
 * Luz sobre las Ofrendas: grietas de la ruptura y halo. (Las Ofrendas son las imágenes oficiales: offering.ts.)
 * Coordenadas: origen en la base; `s` = alto de referencia en px.
 */
import { rgba, type OfferingTheme } from './themes';

type P = [number, number];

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

