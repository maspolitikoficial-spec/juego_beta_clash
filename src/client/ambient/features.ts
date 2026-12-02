/**
 * Elementos animados de cada mapa, colocados sobre lo que ya está pintado en la imagen (coordenadas en
 * píxeles de la imagen de 1199 × 1312). No se redibuja el mapa: solo se añade movimiento encima.
 */
import type { BiomeId } from './biomes';

export type Feature =
  /** Cascada: chorros de luz que bajan, espuma, gotas y bruma en la base. */
  | { kind: 'waterfall'; x: number; top: number; bottom: number; w: number; color?: number }
  /** Cascada helada: destellos en el hielo y bruma fría. */
  | { kind: 'icefall'; x: number; top: number; bottom: number; w: number }
  /** Llama (brasero, antorcha grande): luz que parpadea y chispas que suben. */
  | { kind: 'fire'; x: number; y: number; color: number; size?: number }
  /** Cristal mágico: brillo que late y destellos alrededor. */
  | { kind: 'crystal'; x: number; y: number; color: number; size?: number }
  /** Portal o runa: motas que suben en espiral. */
  | { kind: 'portal'; x: number; y: number; color: number }
  /** Chimenea: humo que sube y se lo lleva el viento (`dark`: humo volcánico, más denso y oscuro). */
  | { kind: 'smoke'; x: number; y: number; dark?: boolean }
  /** Volcán: columna de humo y, de vez en cuando, una pequeña erupción con destello y gotas de lava. */
  | { kind: 'volcano'; x: number; y: number; size?: number }
  /** Charco o cauce de lava (rectángulo w × h centrado): brillo que late, burbujas que revientan y salpicaduras. */
  | { kind: 'lava'; x: number; y: number; w: number; h: number }
  /** Copa de árbol: hojas o pétalos que caen de ella. */
  | { kind: 'canopy'; x: number; y: number; r: number; colors: number[] };

export interface MapLife {
  features: Feature[];
  /** Mariposas que revolotean por el campo. */
  butterflies?: { count: number; colors: number[] };
  /** Bandadas que cruzan el cielo de vez en cuando. */
  flocks?: { kind: 'bird' | 'bat'; color: number; every: [number, number] };
  /** Rayos de luz que entran en diagonal. */
  sunbeams?: { color: number; alpha: number };
  /** Ráfagas de nieve en el aire (líneas de viento). */
  gusts?: boolean;
  /** Destellos en el agua del río. */
  riverGlints: number;
  /** Color de esos destellos (blanco si no se indica; en Nido, chispas de lava). */
  riverGlintColor?: number;
  /** Halo que late en un punto del cielo (eclipse). */
  halo?: { x: number; y: number; r: number; color: number };
}

const AMBER = 0xffa53a;
const VIOLET = 0xd16bff;
const MAGMA = 0xff8a1f;
const LAVA = 0xffa040;

export const MAP_LIFE: Record<BiomeId, MapLife> = {
  santuario: {
    features: [
      { kind: 'waterfall', x: 70, top: 410, bottom: 610, w: 46 },
      { kind: 'waterfall', x: 600, top: 585, bottom: 650, w: 70 },
      { kind: 'waterfall', x: 528, top: 1110, bottom: 1215, w: 26 },
      { kind: 'waterfall', x: 672, top: 1110, bottom: 1215, w: 26 },
      { kind: 'crystal', x: 600, y: 530, color: 0x7dd3fc, size: 1.2 },
      { kind: 'crystal', x: 600, y: 905, color: 0x93c5fd },
      { kind: 'crystal', x: 965, y: 618, color: 0x7dd3fc, size: 0.6 },
      { kind: 'portal', x: 1110, y: 455, color: 0x67e8f9 },
      { kind: 'portal', x: 1118, y: 1050, color: 0x67e8f9 },
      { kind: 'portal', x: 600, y: 1235, color: 0x93c5fd },
      { kind: 'fire', x: 600, y: 55, color: AMBER, size: 1.4 },
      { kind: 'fire', x: 110, y: 1112, color: AMBER, size: 0.7 },
      { kind: 'fire', x: 200, y: 1112, color: AMBER, size: 0.7 },
      { kind: 'smoke', x: 88, y: 92 },
      { kind: 'canopy', x: 70, y: 40, r: 110, colors: [0xdc2626, 0xef4444, 0xf97316] },
      { kind: 'canopy', x: 920, y: 50, r: 130, colors: [0xdc2626, 0xef4444, 0xf97316] },
      { kind: 'canopy', x: 1110, y: 740, r: 110, colors: [0xf9c6e8, 0xf0a3d6, 0xffffff] },
      { kind: 'canopy', x: 110, y: 1250, r: 110, colors: [0xf9c6e8, 0xf0a3d6, 0xffffff] },
    ],
    butterflies: { count: 4, colors: [0xfde047, 0xf9a8d4, 0xffffff, 0xfb923c] },
    flocks: { kind: 'bird', color: 0x3b2a20, every: [14, 24] },
    sunbeams: { color: 0xffe2a8, alpha: 0.07 },
    riverGlints: 7,
  },
  bosque: {
    features: [
      { kind: 'waterfall', x: 133, top: 300, bottom: 380, w: 26 },
      { kind: 'waterfall', x: 195, top: 420, bottom: 615, w: 26 },
      { kind: 'waterfall', x: 1055, top: 245, bottom: 300, w: 26 },
      { kind: 'waterfall', x: 1098, top: 460, bottom: 640, w: 34 },
      { kind: 'waterfall', x: 1040, top: 790, bottom: 890, w: 24 },
      { kind: 'waterfall', x: 1068, top: 1040, bottom: 1100, w: 24 },
      { kind: 'waterfall', x: 526, top: 1115, bottom: 1180, w: 22 },
      { kind: 'waterfall', x: 676, top: 1115, bottom: 1180, w: 22 },
      { kind: 'waterfall', x: 373, top: 1170, bottom: 1240, w: 22 },
      { kind: 'waterfall', x: 826, top: 1170, bottom: 1240, w: 22 },
      { kind: 'crystal', x: 600, y: 65, color: 0x86efac, size: 1.2 },
      { kind: 'crystal', x: 380, y: 245, color: 0x86efac, size: 0.8 },
      { kind: 'crystal', x: 815, y: 245, color: 0x86efac, size: 0.8 },
      { kind: 'crystal', x: 600, y: 890, color: 0x86efac, size: 1.1 },
      { kind: 'crystal', x: 600, y: 1040, color: 0xbef264, size: 0.8 },
      { kind: 'canopy', x: 600, y: 10, r: 230, colors: [0xf0abfc, 0xe9d5ff, 0xf9a8d4] },
      { kind: 'canopy', x: 1120, y: 410, r: 80, colors: [0xf0abfc, 0xe9d5ff] },
      { kind: 'canopy', x: 1010, y: 1170, r: 80, colors: [0xf0abfc, 0xe9d5ff] },
      { kind: 'canopy', x: 60, y: 230, r: 120, colors: [0x5cb845, 0x84cc16, 0x3f9a34] },
      { kind: 'canopy', x: 60, y: 900, r: 120, colors: [0x5cb845, 0x84cc16, 0x3f9a34] },
    ],
    butterflies: { count: 7, colors: [0xf0abfc, 0xfde047, 0x86efac, 0xffffff, 0x93c5fd] },
    sunbeams: { color: 0xeaffb0, alpha: 0.09 },
    riverGlints: 6,
  },
  cumbre: {
    features: [
      { kind: 'icefall', x: 100, top: 430, bottom: 610, w: 46 },
      { kind: 'icefall', x: 986, top: 525, bottom: 615, w: 36 },
      { kind: 'crystal', x: 600, y: 40, color: 0xc4b5fd, size: 1.4 },
      { kind: 'crystal', x: 480, y: 40, color: 0x93c5fd, size: 0.9 },
      { kind: 'crystal', x: 746, y: 40, color: 0x93c5fd, size: 0.9 },
      { kind: 'crystal', x: 383, y: 245, color: 0x93c5fd, size: 0.8 },
      { kind: 'crystal', x: 815, y: 245, color: 0x93c5fd, size: 0.8 },
      { kind: 'crystal', x: 600, y: 885, color: 0xa5b4fc, size: 1.1 },
      { kind: 'portal', x: 60, y: 386, color: 0x67e8f9 },
      { kind: 'portal', x: 93, y: 853, color: 0x67e8f9 },
      { kind: 'portal', x: 373, y: 1172, color: 0x67e8f9 },
      { kind: 'portal', x: 840, y: 1172, color: 0x67e8f9 },
      { kind: 'smoke', x: 165, y: 40 },
      { kind: 'smoke', x: 1150, y: 950 },
      { kind: 'fire', x: 600, y: 190, color: AMBER, size: 0.8 },
      { kind: 'fire', x: 600, y: 1140, color: AMBER, size: 0.9 },
    ],
    flocks: { kind: 'bird', color: 0x334155, every: [18, 30] },
    gusts: true,
    riverGlints: 9,
  },
  ruinas: {
    features: [
      { kind: 'waterfall', x: 133, top: 575, bottom: 670, w: 34, color: 0xe9b8ff },
      { kind: 'waterfall', x: 1066, top: 620, bottom: 710, w: 30, color: 0xe9b8ff },
      { kind: 'waterfall', x: 286, top: 1110, bottom: 1225, w: 22, color: 0xe9b8ff },
      { kind: 'waterfall', x: 906, top: 1110, bottom: 1225, w: 22, color: 0xe9b8ff },
      { kind: 'waterfall', x: 1172, top: 430, bottom: 490, w: 18, color: 0xe9b8ff },
      { kind: 'fire', x: 373, y: 170, color: VIOLET },
      { kind: 'fire', x: 819, y: 138, color: VIOLET },
      { kind: 'fire', x: 506, y: 1170, color: VIOLET },
      { kind: 'fire', x: 693, y: 1170, color: VIOLET },
      { kind: 'crystal', x: 600, y: 80, color: 0xe879f9 },
      { kind: 'crystal', x: 373, y: 286, color: 0xc084fc, size: 0.8 },
      { kind: 'crystal', x: 815, y: 286, color: 0xc084fc, size: 0.8 },
      { kind: 'crystal', x: 600, y: 900, color: 0xd8b4fe, size: 1.3 },
      { kind: 'portal', x: 107, y: 893, color: 0xe879f9 },
      { kind: 'portal', x: 1039, y: 1066, color: 0xe879f9 },
      { kind: 'portal', x: 600, y: 1150, color: 0xc084fc },
      { kind: 'canopy', x: 50, y: 470, r: 120, colors: [0xe11d48, 0xbe123c, 0x9f1239] },
      { kind: 'canopy', x: 1150, y: 640, r: 100, colors: [0xe11d48, 0xbe123c] },
      { kind: 'canopy', x: 1120, y: 1240, r: 120, colors: [0xe11d48, 0xbe123c] },
      { kind: 'canopy', x: 70, y: 1050, r: 120, colors: [0xe11d48, 0xbe123c, 0x9f1239] },
    ],
    flocks: { kind: 'bat', color: 0x1e1029, every: [12, 22] },
    riverGlints: 8,
    halo: { x: 872, y: 27, r: 70, color: 0xd8b4fe },
  },
  nido: {
    features: [
      // Cascadas de lava (posiciones medidas sobre la imagen).
      { kind: 'waterfall', x: 270, top: 170, bottom: 262, w: 30, color: LAVA },
      { kind: 'waterfall', x: 918, top: 145, bottom: 245, w: 36, color: LAVA },
      { kind: 'waterfall', x: 1100, top: 325, bottom: 420, w: 28, color: LAVA },
      { kind: 'waterfall', x: 165, top: 565, bottom: 690, w: 34, color: LAVA },
      { kind: 'waterfall', x: 940, top: 640, bottom: 700, w: 30, color: LAVA },
      { kind: 'waterfall', x: 1085, top: 670, bottom: 790, w: 30, color: LAVA },
      { kind: 'waterfall', x: 182, top: 1000, bottom: 1100, w: 28, color: LAVA },
      { kind: 'waterfall', x: 1078, top: 1025, bottom: 1120, w: 30, color: LAVA },
      { kind: 'waterfall', x: 290, top: 1110, bottom: 1215, w: 22, color: LAVA },
      { kind: 'waterfall', x: 935, top: 1110, bottom: 1200, w: 22, color: LAVA },
      // Lava que borbotea: el cauce al pie del acantilado (fuera de los puentes) y los charcos.
      { kind: 'lava', x: 255, y: 692, w: 170, h: 26 },
      { kind: 'lava', x: 596, y: 690, w: 260, h: 26 },
      { kind: 'lava', x: 950, y: 700, w: 160, h: 26 },
      { kind: 'lava', x: 300, y: 1225, w: 130, h: 40 },
      { kind: 'lava', x: 925, y: 1215, w: 130, h: 40 },
      { kind: 'lava', x: 1060, y: 1260, w: 140, h: 40 },
      { kind: 'lava', x: 140, y: 1260, w: 140, h: 40 },
      // Volcanes del fondo: humo y pequeñas erupciones.
      { kind: 'volcano', x: 205, y: 38, size: 1.1 },
      { kind: 'volcano', x: 1005, y: 48, size: 0.9 },
      { kind: 'smoke', x: 860, y: 70, dark: true },
      { kind: 'smoke', x: 1150, y: 80, dark: true },
      // Altares con cristales ígneos.
      { kind: 'crystal', x: 600, y: 95, color: 0xffb347, size: 1.3 },
      { kind: 'crystal', x: 385, y: 272, color: 0xff9a2a, size: 0.8 },
      { kind: 'crystal', x: 795, y: 272, color: 0xff9a2a, size: 0.8 },
      { kind: 'crystal', x: 600, y: 885, color: 0xffb347, size: 1.3 },
      { kind: 'crystal', x: 45, y: 950, color: 0xff5a3a, size: 0.7 },
      { kind: 'crystal', x: 178, y: 828, color: 0xff5a3a, size: 0.6 },
      { kind: 'crystal', x: 440, y: 1212, color: 0xff5a3a, size: 0.6 },
      { kind: 'crystal', x: 742, y: 1212, color: 0xff5a3a, size: 0.6 },
      // Fraguas, braseros y antorchas.
      { kind: 'fire', x: 600, y: 190, color: MAGMA, size: 1.1 },
      { kind: 'fire', x: 75, y: 458, color: MAGMA, size: 0.9 },
      { kind: 'fire', x: 1128, y: 515, color: MAGMA, size: 0.8 },
      { kind: 'fire', x: 92, y: 820, color: MAGMA, size: 0.9 },
      { kind: 'fire', x: 1130, y: 935, color: MAGMA, size: 0.8 },
      { kind: 'fire', x: 600, y: 1100, color: MAGMA, size: 1 },
      { kind: 'fire', x: 600, y: 990, color: 0xffd27a, size: 0.9 },
      { kind: 'fire', x: 40, y: 205, color: MAGMA, size: 0.6 },
      { kind: 'fire', x: 1040, y: 252, color: 0xff5a1a, size: 0.5 },
    ],
    flocks: { kind: 'bat', color: 0x1a0d0a, every: [16, 28] },
    riverGlints: 10,
    riverGlintColor: 0xffc46b,
  },
};
