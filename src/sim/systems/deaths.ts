import { triggerAllyDeath, triggerDeath } from '../abilities/runtime';
import { emit } from '../core/events';
import type { Entity, Team, World } from '../types';
import { endMatch } from './match';

function onStructureDestroyed(world: World, s: Entity): void {
  const attacker = (1 - s.team) as Team;
  const type = s.structureType ?? 'post';
  emit(world, { type: 'structureDestroyed', team: s.team, structureType: type, pos: { ...s.pos } });
  if (type === 'core') {
    world.score[attacker] = 3;
    endMatch(world, attacker, 'core');
    return;
  }
  world.score[attacker] += 1;
  // Rescoldo: quien pierde un Farol recibe Lumbre para estabilizarse.
  const owner = world.players[s.team];
  const gained = Math.min(world.rules.rescoldoEnergy, world.rules.energy.max - owner.energy);
  owner.energy += gained;
  emit(world, { type: 'rescoldo', team: s.team, energy: world.rules.rescoldoEnergy });
  if (world.phase === 'overtime') endMatch(world, attacker, 'overtime');
}

/** Retira las entidades sin vida y dispara las consecuencias (habilidades, faros, victoria). */
export function processDeaths(world: World): void {
  const fallen = world.entities.filter((e) => !e.dead && e.hp <= 0);
  if (fallen.length === 0) return;
  for (const e of fallen) {
    e.dead = true;
    emit(world, { type: 'death', entityId: e.id, defId: e.defId, team: e.team, kind: e.kind, pos: { ...e.pos } });
  }
  for (const e of fallen) {
    triggerDeath(world, e);
    for (const ally of world.entities) if (!ally.dead && ally.team === e.team) triggerAllyDeath(world, ally, e);
    if (e.kind === 'structure' && world.phase !== 'ended') onStructureDestroyed(world, e);
  }
  world.entities = world.entities.filter((e) => !e.dead);
  for (const e of fallen) world.index.delete(e.id);
}
