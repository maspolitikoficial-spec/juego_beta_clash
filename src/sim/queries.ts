import { isTargetable } from './entities';
import { dist } from './geometry';
import type { Entity, Team, Vec, World } from './types';

interface AttackProfile {
  targetsAir: boolean;
  onlyStructures: boolean;
}

/** ¿Puede este atacante dañar a este objetivo? (capa aérea y restricción "solo estructuras"). */
export function canTarget(attacker: AttackProfile, target: Entity): boolean {
  if (target.stealthed) return false;
  if (target.flying && !attacker.targetsAir) return false;
  if (attacker.onlyStructures && target.kind === 'unit') return false;
  return true;
}

/** Enemigos atacables cuyo cuerpo toca el círculo indicado. */
export function enemiesInRadius(world: World, team: Team, center: Vec, radius: number, filter?: (e: Entity) => boolean): Entity[] {
  return world.entities.filter(
    (e) => e.team !== team && isTargetable(e) && dist(center, e.pos) <= radius + e.radius && (!filter || filter(e)),
  );
}

export function structuresOf(world: World, team: Team): Entity[] {
  return world.entities.filter((e) => e.team === team && e.kind === 'structure' && !e.dead);
}

export function postAlive(world: World, team: Team, lane: 0 | 1): boolean {
  return world.entities.some((e) => e.team === team && e.structureType === 'post' && e.lane === lane && !e.dead);
}
