import { emit } from '../core/events';
import type { EndReason, Team, World } from '../types';

/** Porcentaje (0-1) de la vida total inicial de estructuras que conserva cada jugador. */
export function structureHealth(world: World): [number, number] {
  const sum: [number, number] = [0, 0];
  for (const e of world.entities) if (e.kind === 'structure' && !e.dead) sum[e.team] += Math.max(0, e.hp);
  return [sum[0] / world.structureMaxTotal[0], sum[1] / world.structureMaxTotal[1]];
}

export function endMatch(world: World, winner: Team | -1, reason: EndReason): void {
  if (world.phase === 'ended') return;
  world.phase = 'ended';
  world.result = { winner, reason, score: [...world.score], structureHealth: structureHealth(world) };
  emit(world, { type: 'matchEnd', result: world.result });
}

/** Segundos que quedan en la fase actual (tiempo normal o Noche Cerrada). */
export function remainingTime(world: World): number {
  const { matchDuration, overtimeDuration } = world.rules;
  const end = world.phase === 'overtime' ? matchDuration + overtimeDuration : matchDuration;
  return Math.max(0, end - world.time);
}

/** Al empezar cada paso: activa el Crepúsculo (Lumbre x2). */
export function updateClock(world: World): void {
  if (!world.doubleEnergy && world.time >= world.rules.doubleEnergyFrom) {
    world.doubleEnergy = true;
    emit(world, { type: 'phase', phase: 'double' });
  }
}

/** Al terminar cada paso: fin del tiempo normal, Noche Cerrada y desempate. */
export function checkTimeEnd(world: World): void {
  const { matchDuration, overtimeDuration } = world.rules;
  if (world.phase === 'regular' && world.time >= matchDuration - 1e-9) {
    const [a, b] = world.score;
    if (a !== b) endMatch(world, a > b ? 0 : 1, 'score');
    else {
      world.phase = 'overtime';
      world.doubleEnergy = true;
      emit(world, { type: 'phase', phase: 'overtime' });
    }
  } else if (world.phase === 'overtime' && world.time >= matchDuration + overtimeDuration - 1e-9) {
    const [ha, hb] = structureHealth(world);
    if (Math.abs(ha - hb) < 1e-9) endMatch(world, -1, 'draw');
    else endMatch(world, ha > hb ? 0 : 1, 'tiebreak');
  }
}
