/**
 * Identidad visual de cada Ofrenda en el Santuario (referencias: docs/referencias/santuario/). Una sola estructura
 * de animación para las seis; aquí cambian materiales, luz, partículas, soporte del cristal y la intensidad por
 * rareza. Solo aspecto: nada de esto toca la economía.
 */
import type { OfferingKind } from '../../../economy/config';

export type Particle = 'ember' | 'frost' | 'leaf' | 'ash' | 'arcane' | 'star';
export type Holder = 'claws' | 'ice' | 'roots' | 'charred' | 'horns' | 'halo';

export interface OfferingTheme {
  kind: OfferingKind;
  /** Núcleo (casi blanco), color principal, sombra profunda y halo. */
  core: string;
  main: string;
  deep: string;
  glow: string;
  /** Color secundario: oro en Ámbar/Primordial/Celestial, escarcha en Cobalto, hojas en Jade, brasa en Ceniza. */
  accent: string;
  holder: Holder;
  particle: Particle;
  /** 0 = elemental · 1 = Primordial · 2 = Celestial. */
  tier: 0 | 1 | 2;
  /** Forma del cristal: anchura relativa y cristales laterales. */
  gemWidth: number;
  sideGems: number;
  /** Multiplicador de la duración de la apertura (las fases de acumulación y revelado se alargan). */
  pace: number;
  /** Cantidad de partículas, sacudida de cámara (px) y anillos de runas. */
  density: number;
  shake: number;
  runeRings: number;
  /** El humo de Ceniza tapa (mezcla normal); el resto de energía suma luz (aditiva). */
  smoky: boolean;
}

const base = { tier: 0 as const, pace: 1, density: 1, shake: 6, runeRings: 1, sideGems: 0, gemWidth: 0.64, smoky: false };

export const THEMES: Record<OfferingKind, OfferingTheme> = {
  // Colores del arte oficial de cada Ofrenda (docs/referencias/ofrendas/, el de la Ruta de Velaria).
  ambar: { ...base, kind: 'ambar', core: '#fff4c8', main: '#ff951f', deep: '#7a2a05', glow: '#ff9a2a', accent: '#ffd56a', holder: 'claws', particle: 'ember' },
  cobalto: { ...base, kind: 'cobalto', core: '#eef8ff', main: '#4fb4ff', deep: '#0b2a75', glow: '#3d8bff', accent: '#d8f1ff', holder: 'ice', particle: 'frost' },
  jade: { ...base, kind: 'jade', core: '#efffe0', main: '#5fe07a', deep: '#07502a', glow: '#3fdc6a', accent: '#b7f36a', holder: 'roots', particle: 'leaf' },
  ceniza: { ...base, kind: 'ceniza', core: '#f6e8ff', main: '#b46bff', deep: '#2a0f45', glow: '#a855f7', accent: '#8a847c', holder: 'charred', particle: 'ash', smoky: true },
  primordial: { ...base, kind: 'primordial', core: '#ffffff', main: '#ffe39a', deep: '#8a5c14', glow: '#ffd56a', accent: '#ffffff', holder: 'halo', particle: 'star', tier: 1, pace: 1.25, density: 1.6, shake: 11, runeRings: 2 },
  celestial: { ...base, kind: 'celestial', core: '#f8ecff', main: '#a77bff', deep: '#24104f', glow: '#9d6bff', accent: '#ffd56a', holder: 'horns', particle: 'arcane', tier: 2, pace: 1.5, density: 2.3, shake: 15, runeRings: 3 },
};

/** "#rrggbb" + alfa → "rgba(...)". */
export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

/** Mezcla de dos colores "#rrggbb" (k = 0 → a, 1 → b). */
export function mix(a: string, b: string, k: number): string {
  const x = parseInt(a.slice(1), 16);
  const y = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((x >> s) & 255) + (((y >> s) & 255) - ((x >> s) & 255)) * k);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

/** Posición de los tres altares en el escenario (fracción del ancho/alto de escena.webp; ver tools/cut-sanctuary.py). */
export const ALTARS = [
  { x: 0.228, y: 0.535 },
  { x: 0.484, y: 0.535 },
  { x: 0.741, y: 0.535 },
];
/** Medidas del altar en fracción del ancho de la escena: semiancho del borde superior y altura hasta el suelo. */
export const ALTAR_RX = 0.083;
export const ALTAR_H = 0.255;
/** Emblema del frente del altar (fracción del alto, por debajo del borde). */
export const ALTAR_EMBLEM_DY = 0.065;
export const SCENE_ASPECT = 2736 / 1260;
