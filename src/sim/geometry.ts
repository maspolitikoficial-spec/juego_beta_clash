import type { ArenaDef, Entity, Team, Vec } from './types';

export const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

/**
 * Longitud de un vector. Se usa Math.sqrt (resultado exacto según IEEE-754 en todos los motores) en vez de
 * Math.hypot (su precisión depende del navegador): así un servidor y cualquier móvil simulan exactamente igual.
 */
export const vlen = (dx: number, dy: number): number => Math.sqrt(dx * dx + dy * dy);

export const dist = (a: Vec, b: Vec): number => vlen(a.x - b.x, a.y - b.y);

/** Distancia de borde a borde entre dos entidades (negativa si se solapan). */
export const gap = (a: Entity, b: Entity): number => dist(a.pos, b.pos) - a.radius - b.radius;

export const riverMid = (arena: ArenaDef): number => (arena.river.top + arena.river.bottom) / 2;

export function nearestBridge(arena: ArenaDef, x: number): { x: number; halfWidth: number } {
  let best = arena.bridges[0];
  for (const b of arena.bridges) if (Math.abs(b.x - x) < Math.abs(best.x - x)) best = b;
  return best;
}

/**
 * Convierte una coordenada Y "local" (como si el equipo jugase abajo) a coordenada de mundo, y viceversa.
 * El equipo 0 juega abajo y el equipo 1 arriba, en espejo.
 */
export function toWorldY(arena: ArenaDef, team: Team, y: number): number {
  return team === 0 ? y : arena.height - y;
}

export const laneOf = (arena: ArenaDef, x: number): 0 | 1 => (x < arena.width / 2 ? 0 : 1);
