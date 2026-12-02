/**
 * Configuración visual y ambiental de cada mapa. Solo afecta al aspecto: las reglas son idénticas en todos.
 * Referencias en docs/referencias/ y criterios en docs/direccion-de-arte.md.
 */
import type { Flame, MapEventKind } from '../../sim';
import jadeUrl from '../assets/maps/corazon-de-jade.webp';
import cumbreUrl from '../assets/maps/cumbre-de-cobalto.webp';
import ruinasUrl from '../assets/maps/ruinas-del-eclipse.webp';
import santuarioUrl from '../assets/maps/santuario-de-la-ascua.webp';
import nidoUrl from '../assets/maps/nido.webp';
import type { Knots } from '../maps/projection';

/** Tamaño de las imágenes de los mapas, en píxeles. */
export const MAP_SIZE = { width: 1199, height: 1312 };

/** Puntos de referencia comunes a Jade, Cobalto y Eclipse (medidos sobre las imágenes). */
const COMMON_X: Knots = [[0, 240], [3.5, 380], [9, 600], [14.5, 820], [18, 960]];
const COMMON_Y: Knots = [[0, 90], [2.7, 165], [6, 330], [14, 595], [16, 690], [24, 875], [27.3, 1060], [30, 1200]];

export type BiomeId = 'santuario' | 'bosque' | 'cumbre' | 'ruinas' | 'nido';

export interface EmitterDef {
  /** fall: cae desde lo alto · rise: sube desde el suelo · wander: vaga a poca altura (luciérnagas, fuegos fatuos). */
  kind: 'fall' | 'rise' | 'wander';
  /** Partículas por segundo en todo el mapa. */
  rate: number;
  colors: number[];
  /** Tamaño en píxeles lógicos (1 píxel de juego = 2 lógicos). */
  size: [number, number];
  life: [number, number];
  /** Aceleración vertical en px/s² (positiva hacia el suelo; negativa = flota hacia arriba). */
  gravity: number;
  /** Cuánto le afecta el viento (0-1,5). */
  wind: number;
  /** Rozamiento con el aire: cuanto mayor, antes adopta la velocidad del viento. */
  drag: number;
  /** Oscilación lateral (hojas que planean), en px/s. */
  flutter: number;
  /** Segundos que permanece posada en el suelo (0 = desaparece al tocarlo). */
  settle: number;
  startZ: [number, number];
  glow?: boolean;
}

export interface TreeStyle {
  shape: 'round' | 'pine' | 'dead';
  trunk: number;
  palettes: number[][];
}

export interface Biome {
  id: BiomeId;
  name: string;
  /** Llama de la arena, o null si no tiene (Nido: sin afinidad definida por el usuario). */
  flame: Flame | null;
  /** Texto bajo "Arena" en el menú cuando no hay Llama. */
  kicker?: string;
  /** Imagen del mapa: se muestra tal cual. */
  image: string;
  /** Correspondencia casillas de la simulación → píxeles de la imagen (ver maps/projection.ts). */
  knots: { x: Knots; y: Knots };
  /** Píxeles por casilla para el tamaño de las figuras. */
  unit: number;
  ground: { base: number; light: number; dark: number; speck: number };
  path: { base: number; light: number; dark: number; snow?: number };
  river: { deep: number; shallow: number; foam: number; glow?: number; floes?: number };
  bank: { stone: number; light: number };
  bridge: { deck: number; plank: number; rail: number };
  lantern: number;
  trees: TreeStyle;
  flowers: number[];
  rune: number | null;
  islet: 'crystal' | 'lilies' | 'ice' | 'ruin';
  wind: { base: number; gust: number; angle: number };
  /** Evento ambiental propio de la arena (lógica en src/sim/systems/mapEvents.ts). */
  mapEvent?: MapEventKind;
  grass: { color: number; tip: number; count: number } | null;
  footprints: { color: number } | null;
  /** Polvo que levantan las tropas al caminar. */
  kick: number | null;
  fog: { color: number; alpha: number } | null;
  /** Tinte de luz sobre todo el campo. */
  light: { color: number; alpha: number } | null;
  emitters: EmitterDef[];
  /** Contorno de las tropas (más marcado en mapas oscuros). */
  unitOutline: number;
}

export const BIOMES: Record<BiomeId, Biome> = {
  santuario: {
    id: 'santuario',
    image: santuarioUrl,
    mapEvent: 'quake',
    knots: { x: [[0, 216], [3.5, 365], [9, 600], [14.5, 838], [18, 985]], y: [[0, 100], [2.7, 175], [6, 320], [14, 600], [16, 690], [24, 855], [27.3, 1030], [30, 1180]] },
    unit: 43,
    name: 'Santuario de la Ascua',
    flame: 'amber',
    ground: { base: 0x4a7a2c, light: 0x5a8f36, dark: 0x3f6b25, speck: 0x7cad47 },
    path: { base: 0xa89a7e, light: 0xbcae92, dark: 0x8f8268 },
    river: { deep: 0x1597a8, shallow: 0x22c3d6, foam: 0xbaf7ff },
    bank: { stone: 0x7b8089, light: 0x969ba5 },
    bridge: { deck: 0xb3b0a6, plank: 0x8b8f99, rail: 0x6b6f78 },
    lantern: 0xfbbf24,
    trees: { shape: 'round', trunk: 0x5a3a22, palettes: [[0xb91c1c, 0xdc2626, 0xef4444], [0xf0a3d6, 0xe879c9, 0xf9c6e8], [0x2f6b2a, 0x3f8a34, 0x4d9c3e]] },
    flowers: [0xffffff, 0xfde047, 0xf0abfc, 0xc4b5fd],
    rune: null,
    islet: 'crystal',
    wind: { base: 10, gust: 16, angle: 0.25 },
    grass: null,
    footprints: null,
    kick: null,
    fog: null,
    light: null,
    unitOutline: 0x0b0f1a,
    emitters: [
      { kind: 'fall', rate: 3.5, colors: [0xf9c6e8, 0xf0a3d6, 0xdc2626], size: [2, 3], life: [9, 13], gravity: 14, wind: 1, drag: 1.4, flutter: 16, settle: 7, startZ: [60, 140] },
      { kind: 'wander', rate: 0.8, colors: [0xfde68a], size: [2, 2], life: [6, 10], gravity: 0, wind: 0.2, drag: 1, flutter: 0, settle: 0, startZ: [8, 22], glow: true },
    ],
  },
  bosque: {
    id: 'bosque',
    image: jadeUrl,
    mapEvent: 'roots',
    knots: { x: COMMON_X, y: COMMON_Y },
    unit: 40,
    name: 'Corazón de Jade',
    flame: 'jade',
    ground: { base: 0x5c9a2e, light: 0x6aab37, dark: 0x4d8726, speck: 0x9ccf4f },
    path: { base: 0xb39b78, light: 0xc6b08c, dark: 0x967f5f },
    river: { deep: 0x139b9b, shallow: 0x2ec4b6, foam: 0xc8fff4, floes: 0x3f8f3a },
    bank: { stone: 0x7d7f75, light: 0x9a9c90 },
    bridge: { deck: 0x8a5a35, plank: 0x6b4426, rail: 0x4a2e18 },
    lantern: 0xfbbf24,
    trees: { shape: 'round', trunk: 0x6b4226, palettes: [[0x2f7a2a, 0x3f9a34, 0x5cb845], [0xc48ad6, 0xd8a5e6, 0x2f7a2a], [0x24612a, 0x3a8a3a, 0x63b14b]] },
    flowers: [0xffffff, 0xf0abfc, 0xfde047, 0xd8b4fe],
    rune: 0x4d8a2a,
    islet: 'lilies',
    wind: { base: 8, gust: 12, angle: 0.4 },
    grass: null,
    footprints: null,
    kick: null,
    fog: null,
    light: { color: 0xfff3b0, alpha: 0.04 },
    unitOutline: 0x0b0f1a,
    emitters: [
      { kind: 'fall', rate: 2.5, colors: [0x7fb03a, 0xc9d65a, 0x5c9a2e], size: [2, 3], life: [9, 13], gravity: 16, wind: 0.9, drag: 1.4, flutter: 20, settle: 6, startZ: [60, 140] },
      { kind: 'rise', rate: 2, colors: [0xd9f99d, 0xa7f3d0], size: [2, 2], life: [4, 7], gravity: -6, wind: 0.5, drag: 1, flutter: 6, settle: 0, startZ: [0, 4], glow: true },
      { kind: 'wander', rate: 0.5, colors: [0xf9a8d4, 0xffffff, 0xfde047], size: [3, 3], life: [7, 11], gravity: 0, wind: 0.3, drag: 1, flutter: 0, settle: 0, startZ: [10, 26] },
    ],
  },
  cumbre: {
    id: 'cumbre',
    image: cumbreUrl,
    mapEvent: 'frost',
    knots: { x: COMMON_X, y: COMMON_Y },
    unit: 40,
    name: 'Cumbre de Cobalto',
    flame: 'cobalt',
    ground: { base: 0xdbe5f0, light: 0xeaf1f8, dark: 0xc5d2e2, speck: 0xffffff },
    path: { base: 0x9aa6ba, light: 0xb3bdcd, dark: 0x838fa3, snow: 0xe6eef7 },
    river: { deep: 0x1d8fb3, shallow: 0x46c4e0, foam: 0xe0fbff, floes: 0xf0f8ff },
    bank: { stone: 0x6f7c92, light: 0x8d99ad },
    bridge: { deck: 0x8a5a35, plank: 0x6b4426, rail: 0x4a2e18 },
    lantern: 0xfbbf24,
    trees: { shape: 'pine', trunk: 0x4a3426, palettes: [[0x1f4d3a, 0x2a6247, 0xf3f8fc], [0x1a4433, 0x255a40, 0xffffff]] },
    flowers: [0xbfdbfe, 0xe0e7ff],
    rune: 0xb7c4d6,
    islet: 'ice',
    wind: { base: 20, gust: 34, angle: 0.35 },
    grass: null,
    footprints: { color: 0xa9b8cc },
    kick: 0xffffff,
    fog: null,
    light: { color: 0x9fc5ff, alpha: 0.07 },
    unitOutline: 0x0b0f1a,
    emitters: [
      { kind: 'fall', rate: 34, colors: [0xffffff, 0xeef4ff, 0xdbe7ff], size: [1.5, 2.5], life: [8, 12], gravity: 9, wind: 1.3, drag: 1.1, flutter: 8, settle: 10, startZ: [50, 150] },
      { kind: 'wander', rate: 1.2, colors: [0xbae6fd, 0xffffff], size: [1.5, 1.5], life: [2, 4], gravity: 0, wind: 0.2, drag: 1, flutter: 0, settle: 0, startZ: [2, 10], glow: true },
    ],
  },
  ruinas: {
    id: 'ruinas',
    image: ruinasUrl,
    mapEvent: 'fog',
    knots: { x: COMMON_X, y: COMMON_Y },
    unit: 40,
    name: 'Ruinas del Eclipse',
    flame: 'ash',
    ground: { base: 0x4a4158, light: 0x554b64, dark: 0x3e364b, speck: 0x5f6b3c },
    path: { base: 0x6f6680, light: 0x807792, dark: 0x5b536b },
    river: { deep: 0x3b1475, shallow: 0x6d28d9, foam: 0xd8b4fe, glow: 0xc084fc },
    bank: { stone: 0x5d5568, light: 0x756c82 },
    bridge: { deck: 0x7a7088, plank: 0x5f566c, rail: 0x463f52 },
    lantern: 0xd946ef,
    trees: { shape: 'dead', trunk: 0x3b2a2e, palettes: [[0x9f1239, 0xbe123c, 0xe11d48], [0x881337, 0xa21caf, 0xbe123c]] },
    flowers: [0xe11d48, 0xc084fc],
    rune: 0x8b7aa8,
    islet: 'ruin',
    wind: { base: 6, gust: 10, angle: -0.2 },
    grass: null,
    footprints: null,
    kick: null,
    fog: { color: 0xa78bfa, alpha: 0.09 },
    light: { color: 0x2e1065, alpha: 0.12 },
    unitOutline: 0xf5f3ff,
    emitters: [
      { kind: 'rise', rate: 5, colors: [0x9d8fb0, 0x7c6f91, 0xc4b5fd], size: [1.5, 2.5], life: [6, 9], gravity: -7, wind: 0.8, drag: 1, flutter: 10, settle: 0, startZ: [0, 6] },
      { kind: 'wander', rate: 0.9, colors: [0xe879f9, 0xc084fc], size: [2, 3], life: [6, 10], gravity: 0, wind: 0.3, drag: 1, flutter: 0, settle: 0, startZ: [8, 24], glow: true },
    ],
  },
  /**
   * NIDO: fortaleza volcánica y dracónica (imagen del usuario, docs/decisiones.md). Sin Llama ni evento de arena:
   * el usuario no los ha definido. Faros: torres de cristal ígneo (arriba) y estatuas de dragón (abajo);
   * núcleos: los dos santuarios; el "río" es el cauce de lava al pie del acantilado, con las escalinatas de puente.
   */
  nido: {
    id: 'nido',
    image: nidoUrl,
    mapEvent: 'dragon',
    knots: { x: [[0, 180], [3.5, 388], [9, 596], [14.5, 800], [18, 1008]], y: [[0, 95], [2.7, 205], [6, 378], [14, 610], [16, 705], [24, 860], [27.3, 1080], [30, 1215]] },
    unit: 40,
    name: 'NIDO',
    flame: null,
    kicker: 'Territorio volcánico',
    ground: { base: 0x4a3c3c, light: 0x5c4a48, dark: 0x382c2e, speck: 0xff7a1a },
    path: { base: 0x6e6060, light: 0x857472, dark: 0x564a4a },
    river: { deep: 0xb83a0a, shallow: 0xff7a1a, foam: 0xffd27a, glow: 0xff9a2a },
    bank: { stone: 0x3a3236, light: 0x5a4c50 },
    bridge: { deck: 0x7a6a66, plank: 0x5e504c, rail: 0x3e3436 },
    lantern: 0xff8a1f,
    trees: { shape: 'dead', trunk: 0x2a2024, palettes: [[0x3a2a2a, 0x4a3434, 0x5a3c34]] },
    flowers: [0xff7a1a, 0xfbbf24],
    rune: 0x7a5a4a,
    islet: 'ruin',
    wind: { base: 8, gust: 12, angle: -0.35 },
    grass: null,
    footprints: null,
    kick: 0x6e5a54,
    fog: null,
    light: { color: 0xff6a1a, alpha: 0.06 },
    unitOutline: 0x0b0f1a,
    emitters: [
      // Brasas que suben del suelo y flotan con el aire caliente.
      { kind: 'rise', rate: 9, colors: [0xff8a1f, 0xffb347, 0xff5a1a, 0xffd27a], size: [1.5, 2.5], life: [3, 6], gravity: -12, wind: 0.6, drag: 1, flutter: 12, settle: 0, startZ: [0, 6], glow: true },
      // Ceniza gris que cae despacio del volcán.
      { kind: 'fall', rate: 6, colors: [0x8a807c, 0x6e6662, 0xa39a94], size: [1.5, 2], life: [8, 12], gravity: 8, wind: 1, drag: 1.2, flutter: 10, settle: 4, startZ: [50, 140] },
    ],
  },
};

export const BIOME_ORDER: BiomeId[] = ['santuario', 'bosque', 'cumbre', 'ruinas', 'nido'];
