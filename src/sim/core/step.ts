import { applyDeploy } from '../systems/deploy';
import { resolveCollisions } from '../systems/collision';
import { updateCombat, updateProjectiles } from '../systems/combat';
import { processDeaths } from '../systems/deaths';
import { updateEnergy } from '../systems/energy';
import { updateMapEvents } from '../systems/mapEvents';
import { checkTimeEnd, updateClock } from '../systems/match';
import { measureProgress, updateMovement } from '../systems/movement';
import { updateStatus } from '../systems/status';
import { updateTargeting } from '../systems/targeting';
import { updateZones } from '../systems/zones';
import type { Action, World } from '../types';

/**
 * Avanza la partida un paso fijo (1 / tickRate segundos).
 * El orden de los sistemas es parte de las reglas: cambiarlo cambia el resultado de los combates.
 */
export function step(world: World, actions: readonly Action[] = []): void {
  world.events = [];
  if (world.phase === 'ended') return;
  world.tick += 1;
  world.time = world.tick * world.dt;
  for (const e of world.entities) {
    e.prevPos.x = e.pos.x;
    e.prevPos.y = e.pos.y;
  }

  updateClock(world);
  for (const a of actions) if (a.type === 'deploy') applyDeploy(world, a);
  updateEnergy(world);
  updateMapEvents(world);
  updateStatus(world);
  updateTargeting(world);
  updateMovement(world);
  resolveCollisions(world);
  measureProgress(world);
  updateCombat(world);
  updateProjectiles(world);
  updateZones(world);
  processDeaths(world);
  checkTimeEnd(world);
}
