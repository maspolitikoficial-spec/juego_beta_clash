/**
 * Pixel art nítido para las figuras del campo (petición del usuario: "como en sus cartas, pero sin exagerar y sin
 * difuminar"). El sprite del usuario (unos 120 píxeles de arte de alto) se reducía con suavizado a menos de la
 * mitad y sus píxeles se emborronaban. Aquí se rehace una vez al cargar:
 *  1. Se reduce a una densidad fija: 1 píxel de arte = PIXEL_SIZE píxeles del mapa, igual para todos los Guardianes
 *     (Brontar, más alto, tiene más filas; nadie tiene píxeles más gordos que otro).
 *  2. Cada color se ajusta a la paleta del arte original: sin tonos intermedios borrosos.
 *  3. Transparencia de todo o nada y contorno oscuro de un píxel, como en las cartas.
 *  4. Se dibuja sin suavizado (muestreo "nearest"): bordes duros a cualquier tamaño.
 */
import { Texture } from 'pixi.js';

/** Píxeles del mapa por píxel de arte. 2 = pixel art visible pero sin exagerar. */
export const PIXEL_SIZE = 2;
/** Píxeles del mapa por casilla (media de las arenas; ver biomes.ts → unit). */
const MAP_UNIT = 42;

type RGB = [number, number, number];

/** Paleta del arte original: los colores más frecuentes (agrupados de 16 en 16 por canal). */
function paletteOf(data: Uint8ClampedArray, max = 56): RGB[] {
  const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    const k = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
    k.n++; k.r += data[i]; k.g += data[i + 1]; k.b += data[i + 2];
    buckets.set(key, k);
  }
  return [...buckets.values()].sort((a, b) => b.n - a.n).slice(0, max).map((k) => [k.r / k.n, k.g / k.n, k.b / k.n].map(Math.round) as RGB);
}

function nearest(p: RGB[], r: number, g: number, b: number): RGB {
  let best = p[0];
  let bd = Infinity;
  for (const c of p) {
    // Distancia ponderada por la sensibilidad del ojo (más al verde, menos al azul).
    const d = 2 * (c[0] - r) ** 2 + 4 * (c[1] - g) ** 2 + 3 * (c[2] - b) ** 2;
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}

/** Crea la textura pixel art de una figura de `heightTiles` casillas de alto. */
export async function pixelArtTexture(url: string, heightTiles: number): Promise<Texture> {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  await img.decode();
  const rows = Math.max(24, Math.round((heightTiles * MAP_UNIT) / PIXEL_SIZE));
  const cols = Math.max(8, Math.round((img.width * rows) / img.height));

  const src = document.createElement('canvas');
  src.width = img.width;
  src.height = img.height;
  const sctx = src.getContext('2d', { willReadFrequently: true })!;
  sctx.drawImage(img, 0, 0);
  const palette = paletteOf(sctx.getImageData(0, 0, src.width, src.height).data);

  const c = document.createElement('canvas');
  c.width = cols + 2; // 1 píxel de margen para el contorno
  c.height = rows + 2;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 1, 1, cols, rows);
  const id = ctx.getImageData(0, 0, c.width, c.height);
  const d = id.data;
  const W = c.width;
  const H = c.height;
  const solid = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) solid[i] = d[i * 4 + 3] >= 120 ? 1 : 0;
  // Darkest de la paleta: tinta del contorno.
  const ink = palette.reduce((a, p) => (p[0] + p[1] + p[2] < a[0] + a[1] + a[2] ? p : a), palette[0]);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const o = i * 4;
      if (!solid[i]) { d[o + 3] = 0; continue; }
      const edge = !solid[i - 1] || !solid[i + 1] || !solid[i - W] || !solid[i + W];
      let r = d[o], g = d[o + 1], b = d[o + 2];
      // Contorno: los píxeles del borde se oscurecen hacia la tinta (como el trazo de las cartas).
      if (edge) { r = r * 0.45 + ink[0] * 0.55; g = g * 0.45 + ink[1] * 0.55; b = b * 0.45 + ink[2] * 0.55; }
      const [nr, ng, nb] = nearest(palette, r, g, b);
      d[o] = nr; d[o + 1] = ng; d[o + 2] = nb; d[o + 3] = 255;
    }
  }
  ctx.putImageData(id, 0, 0);
  const t = Texture.from(c);
  t.source.scaleMode = 'nearest';
  return t;
}
