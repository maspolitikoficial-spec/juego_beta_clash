/**
 * Las seis Ofrendas OFICIALES (el diseño de la Ruta de Velaria, docs/referencias/ofrendas/), recortadas y ampliadas
 * por tools/cut-offering-models.py. Se dibujan tal cual; la luz, el brillo interior, las grietas y la ruptura en
 * trozos se hacen ENCIMA y a partir de la propia imagen, sin redibujar la Ofrenda.
 */
import type { OfferingKind } from '../../../economy/config';
import { drawCracks, drawGlow } from './crystal';
import { rgba, type OfferingTheme } from './themes';

const URLS = import.meta.glob<string>('../../assets/sanctuary/ofrenda-*.webp', { eager: true, import: 'default' });
export const offeringUrl = (k: OfferingKind): string => URLS[`../../assets/sanctuary/ofrenda-${k}.webp`] ?? '';

const imgs = new Map<OfferingKind, HTMLImageElement>();
const covers = new Map<OfferingKind, boolean[][]>();
/** Celdas por lado de la rejilla de trozos de la ruptura. */
export const SHARDS = 6;

export function offeringImage(k: OfferingKind): HTMLImageElement {
  let im = imgs.get(k);
  if (!im) {
    im = new Image();
    im.decoding = 'async';
    im.src = offeringUrl(k);
    imgs.set(k, im);
  }
  return im;
}

/** Qué celdas de la rejilla tienen dibujo (para no lanzar trozos vacíos). */
export function coverOf(k: OfferingKind): boolean[][] {
  const hit = covers.get(k);
  if (hit) return hit;
  const im = offeringImage(k);
  const N = SHARDS;
  const out = Array.from({ length: N }, () => Array.from({ length: N }, () => true));
  if (!im.complete || !im.naturalWidth) return out;
  const c = document.createElement('canvas');
  c.width = N * 8;
  c.height = N * 8;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(im, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  for (let r = 0; r < N; r++) {
    for (let col = 0; col < N; col++) {
      let a = 0;
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) a += d[((r * 8 + y) * c.width + col * 8 + x) * 4 + 3];
      out[r][col] = a / 64 > 60;
    }
  }
  covers.set(k, out);
  return out;
}

/** Ancho con el que se dibuja la Ofrenda de alto `h`. */
export const offeringWidth = (k: OfferingKind, h: number): number => {
  const im = offeringImage(k);
  return im.naturalWidth ? (h * im.naturalWidth) / im.naturalHeight : h;
};

/**
 * Dibuja la Ofrenda con la base en (x, y) y alto `h`. `glow` = halo; `inner` = la Ofrenda se enciende por dentro
 * (energía acumulada); `crack` = grietas de luz (inicio de la ruptura); `alpha` = opacidad.
 */
export function drawOffering(ctx: CanvasRenderingContext2D, t: OfferingTheme, x: number, y: number, h: number, time: number, o: { glow?: number; inner?: number; crack?: number; alpha?: number } = {}): void {
  const im = offeringImage(t.kind);
  if (!im.complete || !im.naturalWidth) return;
  const w = offeringWidth(t.kind, h);
  ctx.save();
  ctx.globalAlpha *= o.alpha ?? 1;
  ctx.translate(x, y);
  drawGlow(ctx, t, h * 0.85, o.glow ?? 0.6, -0.6);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(im, -w / 2, -h, w, h);
  // Energía: la propia Ofrenda brilla (la imagen sumada sobre sí misma) y la gema de arriba destella.
  const inner = (o.inner ?? 0) + 0.12 + 0.06 * Math.sin(time * 3);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.min(0.85, inner * 0.7) * (o.alpha ?? 1);
  ctx.drawImage(im, -w / 2, -h, w, h);
  ctx.globalAlpha = (o.alpha ?? 1);
  const g = ctx.createRadialGradient(0, -h * 0.82, 0, 0, -h * 0.82, h * 0.38);
  g.addColorStop(0, rgba(t.core, 0.55 * Math.min(1, inner)));
  g.addColorStop(0.4, rgba(t.glow, 0.3 * Math.min(1, inner)));
  g.addColorStop(1, rgba(t.glow, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-h * 0.4, -h * 1.2, h * 0.8, h * 0.8);
  ctx.globalCompositeOperation = 'source-over';
  drawCracks(ctx, t, h * 0.9, o.crack ?? 0);
  ctx.restore();
}
