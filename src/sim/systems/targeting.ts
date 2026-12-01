import { getEntity, isTargetable } from '../entities';
import { gap, laneOf } from '../geometry';
import { canTarget, structuresOf } from '../queries';
import { effectiveAttackInterval } from '../stats';
import type { Entity, Team, World } from '../types';

/** El objetivo más cercano dentro del alcance de visión (o del alcance de ataque para defensas). */
function acquire(world: World, e: Entity): Entity | null {
  const sight = e.kind === 'unit' ? Math.max(world.rules.sightRange, e.range + 0.5) : e.range;
  let best: Entity | null = null;
  let bestGap = Infinity;
  for (const o of world.entities) {
    if (o.team === e.team || !isTargetable(o) || !canTarget(e, o)) continue;
    const g = gap(e, o);
    if (g <= sight && g < bestGap) {
      best = o;
      bestGap = g;
    }
  }
  return best ?? (e.kind === 'unit' ? laneFallback(world, e) : null);
}

/** Si no ve a nadie, la unidad avanza hacia el Farol de su carril, y si ha caído, hacia el Gran Faro. */
function laneFallback(world: World, e: Entity): Entity | null {
  const enemy = (1 - e.team) as Team;
  const structures = structuresOf(world, enemy);
  const lane = laneOf(world.arena, e.pos.x);
  return (
    structures.find((s) => s.structureType === 'post' && s.lane === lane) ??
    structures.find((s) => s.structureType === 'core') ??
    structures[0] ??
    null
  );
}

export function updateTargeting(world: World): void {
  for (const e of world.entities) {
    if (e.dead || e.deployTimer > 0 || e.damage <= 0 || e.frozenTicks > 0) continue;
    let t = getEntity(world, e.targetId);
    if (t && !isTargetable(t)) t = undefined;
    const inRange = !!t && gap(e, t) <= e.range;
    e.retargetTimer -= world.dt;

    let next: Entity | null = t ?? null;
    if (e.kind === 'unit') {
      // Una unidad que ya está golpeando mantiene su objetivo; si camina, reevalúa periódicamente.
      if (!t || (!inRange && e.retargetTimer <= 0)) {
        next = acquire(world, e);
        e.retargetTimer = world.rules.retargetInterval;
      }
    } else if (!t || !inRange) {
      next = acquire(world, e);
    }

    if (next && next.id !== e.targetId) {
      // Pequeña preparación al cambiar de objetivo: evita golpes instantáneos al llegar.
      e.attackCooldown = Math.max(e.attackCooldown, effectiveAttackInterval(e) * world.rules.windUpFraction);
    }
    e.targetId = next ? next.id : null;
  }
}
