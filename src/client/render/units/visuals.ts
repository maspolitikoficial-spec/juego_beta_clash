/**
 * Ficha visual de cada personaje: sprite, tamaño en pantalla y estilo de sus animaciones.
 * Añadir un personaje con arte nuevo = poner su imagen (WebP) en assets/sprites/ y una entrada aquí.
 */
const SPRITES = import.meta.glob<string>('../../assets/sprites/*.webp', { eager: true, import: 'default' });

/** Cómo ataca: define la anticipación, el golpe y su efecto. */
export type AttackStyle = 'slash' | 'slam' | 'bow' | 'throw' | 'stab' | 'bite' | 'cast';
/** Cómo se rompe al morir. */
export type DeathStyle = 'embers' | 'ice' | 'leaves' | 'shadow' | 'stone';
/** Aspecto, vuelo e impacto de sus proyectiles. */
export type ProjectileStyle = 'arrow' | 'fireball' | 'crystal' | 'bolt';

export interface CharacterVisual {
  sprite?: string;
  /** Altura de la figura en casillas. */
  height: number;
  attack: AttackStyle;
  death: DeathStyle;
  projectile?: ProjectileStyle;
  /** Color de los efectos (estelas, tajos, destellos). */
  color: number;
  /** Punto de disparo o de arma, en fracciones de la figura (x desde el centro hacia delante, y desde los pies hacia arriba). */
  muzzle: [number, number];
}

const sprite = (id: string): string | undefined => SPRITES[`../../assets/sprites/${id}.webp`];

const VISUALS: Record<string, CharacterVisual> = {
  kaelo: { sprite: sprite('kaelo'), height: 2.2, attack: 'slash', death: 'embers', color: 0xfb923c, muzzle: [0.35, 0.3] },
  pira: { sprite: sprite('pira'), height: 2.15, attack: 'throw', death: 'embers', projectile: 'fireball', color: 0xf97316, muzzle: [0.33, 0.62] },
  nerea: { sprite: sprite('nerea'), height: 2.2, attack: 'bow', death: 'ice', projectile: 'arrow', color: 0x7dd3fc, muzzle: [0.3, 0.55] },
  brontar: { sprite: sprite('brontar'), height: 2.9, attack: 'slam', death: 'ice', color: 0x93c5fd, muzzle: [0.38, 0.72] },
  ombu: { sprite: sprite('ombu'), height: 2.9, attack: 'slam', death: 'leaves', color: 0xa3e635, muzzle: [0.35, 0.6] },
  vey: { sprite: sprite('vey'), height: 2.05, attack: 'stab', death: 'shadow', color: 0xc084fc, muzzle: [0.3, 0.4] },
  retono: { height: 1.0, attack: 'bite', death: 'leaves', color: 0x84cc16, muzzle: [0.3, 0.4] },
  hollin: { height: 1.2, attack: 'stab', death: 'stone', color: 0xe5e7eb, muzzle: [0.3, 0.4] },
  torreta: { sprite: sprite('torreta'), height: 2.4, attack: 'cast', death: 'stone', projectile: 'crystal', color: 0x7dd3fc, muzzle: [0.35, 0.62] },
  atalaya: { height: 2.3, attack: 'cast', death: 'stone', projectile: 'crystal', color: 0x67e8f9, muzzle: [0, 0.9] },
};

/** Las figuras se ven más grandes que su cuerpo de colisión para leerse bien en el móvil. */
const SIZE = 1.1;

const FALLBACK: CharacterVisual = { height: 1.8, attack: 'slash', death: 'stone', color: 0xffffff, muzzle: [0.3, 0.5] };

export function getVisual(id: string): CharacterVisual {
  const v = VISUALS[id] ?? FALLBACK;
  return { ...v, height: v.height * SIZE };
}
