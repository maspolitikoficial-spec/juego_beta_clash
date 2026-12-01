import { getEntity } from '../entities';
import { gap, nearestBridge, riverMid } from '../geometry';
import { effectiveMoveSpeed } from '../stats';
import type { Entity, Vec, World } from '../types';

/**
 * Siguiente punto de paso hacia el objetivo. Las unidades terrestres solo cruzan la Grieta por los puentes:
 * primero van a la orilla junto al puente más cercano, cruzan en línea recta y siguen hacia el objetivo.
 */
export function pathGoal(world: World, e: Entity, target: Vec): Vec {
  if (e.flying) return target;
  const { top, bottom } = world.arena.river;
  const mid = riverMid(world.arena);
  const bridge = nearestBridge(world.arena, e.pos.x);
  const targetNorth = target.y < mid;
  const selfNorth = e.pos.y < mid;
  const inRiver = e.pos.y > top - 0.25 && e.pos.y < bottom + 0.25;

  if (inRiver) return { x: bridge.x, y: targetNorth ? top - 0.6 : bottom + 0.6 };
  if (selfNorth !== targetNorth) {
    const bankY = selfNorth ? top - 0.35 : bottom + 0.35;
    if (Math.abs(e.pos.x - bridge.x) < 0.2 && Math.abs(e.pos.y - bankY) < 0.2) {
      return { x: bridge.x, y: selfNorth ? bottom + 0.6 : top - 0.6 };
    }
    return { x: bridge.x, y: bankY };
  }
  return target;
}

export function updateMovement(world: World): void {
  for (const e of world.entities) {
    if (e.kind !== 'unit' || e.dead || e.deployTimer > 0 || e.stunTimer > 0 || e.frozenTicks > 0 || e.rootedTicks > 0) continue;
    const t = getEntity(world, e.targetId);
    if (!t || gap(e, t) <= e.range) continue;
    const goal = pathGoal(world, e, t.pos);
    const dx = goal.x - e.pos.x;
    const dy = goal.y - e.pos.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    const step = Math.min(len, effectiveMoveSpeed(e) * world.dt);
    e.pos.x += (dx / len) * step;
    e.pos.y += (dy / len) * step;
  }
}
