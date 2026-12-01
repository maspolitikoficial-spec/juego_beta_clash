/**
 * Utilidades del estilo HD-2D: pixel art dentro de una escena con profundidad e iluminación.
 * - El mapa se "hornea" una sola vez con resplandor (bloom) y desenfoque de cámara (tilt-shift) en los bordes
 *   superior e inferior. Al ser estático, no cuesta nada por fotograma.
 * - Las luces son texturas radiales con mezcla aditiva que laten y se apagan cuando cae su faro.
 * - Una viñeta oscurece los bordes para centrar la mirada.
 */
import { Container, Sprite, Texture, type Application, type Filter } from 'pixi.js';
import { AdvancedBloomFilter, TiltShiftFilter } from 'pixi-filters';

/** Textura de degradado radial (blanco en el centro → transparente) para luces y sombras suaves. */
export function radialTexture(size = 128, inner = 0.0, stops: [number, number][] = [[0, 1], [0.35, 0.55], [1, 0]]): Texture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, size * inner * 0.5, size / 2, size / 2, size / 2);
  for (const [at, a] of stops) g.addColorStop(at, `rgba(255,255,255,${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return Texture.from(c);
}

/** Viñeta: bordes oscuros, centro transparente. */
export function vignetteTexture(width: number, height: number, strength: number): Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = Math.round((256 * height) / width);
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(c.width / 2, c.height / 2, c.width * 0.35, c.width / 2, c.height / 2, c.width * 0.85);
  g.addColorStop(0, 'rgba(5,7,15,0)');
  g.addColorStop(1, `rgba(5,7,15,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, c.width, c.height);
  return Texture.from(c);
}

/** Carga una imagen (también data: URL) como textura. */
export async function loadImageTexture(url: string): Promise<Texture> {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;
  await img.decode();
  return Texture.from(img);
}

/**
 * Devuelve el mapa con el tratamiento HD-2D aplicado una vez.
 * El desenfoque es suave y solo en los extremos: el campo de juego queda nítido.
 */
export function bakeMap(app: Application, source: Texture, reduced: boolean): Texture {
  const W = source.width;
  const H = source.height;
  const wrapper = new Container();
  const sprite = new Sprite(source);
  const filters: Filter[] = [new AdvancedBloomFilter({ threshold: 0.82, bloomScale: 0.55, brightness: 1.0, blur: 5, quality: 6 })];
  if (!reduced) {
    // Línea de foco horizontal en el centro; el desenfoque crece hacia arriba y hacia abajo.
    filters.push(new TiltShiftFilter({ blur: 14, gradientBlur: H * 0.9, start: { x: 0, y: H * 0.47 }, end: { x: W, y: H * 0.47 } }));
  }
  sprite.filters = filters;
  wrapper.addChild(sprite);
  const baked = app.renderer.generateTexture({ target: wrapper, resolution: 1 });
  wrapper.destroy({ children: true });
  return baked;
}
