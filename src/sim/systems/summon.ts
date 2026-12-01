import { emit } from '../core/events';
import { spawnCharacter } from '../entities';
import type { Entity, World } from '../types';

/** Invoca unidades alrededor de una entidad (Retoños de Ombú, etc.). Respeta el límite de unidades. */
export function summonAround(world: World, owner: Entity, defId: string, count: number, deployTime = 0.3): Entity[] {
  const def = world.content.characters[defId];
  if (!def) return [];
  const active = world.entities.filter((e) => e.team === owner.team && e.kind !== 'structure' && !e.dead).length;
  const n = Math.min(count, world.rules.unitCap - active);
  const out: Entity[] = [];
  const squad = world.nextId++;
  for (let i = 0; i < n; i++) {
    const a = world.rng.range(0, Math.PI * 2);
    const d = owner.radius + def.stats.radius + 0.1;
    const e = spawnCharacter(world, owner.team, def, { x: owner.pos.x + Math.cos(a) * d, y: owner.pos.y + Math.sin(a) * d }, squad);
    e.deployTimer = deployTime;
    out.push(e);
  }
  if (out.length) emit(world, { type: 'deploy', team: owner.team, defId, pos: { ...owner.pos }, entityIds: out.map((e) => e.id) });
  return out;
}
