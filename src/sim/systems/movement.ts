import { getEntity } from '../entities';
import { gap, nearestBridge, riverMid, vlen } from '../geometry';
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
    if (e.kind !== 'unit' || e.dead || e.deployTimer > 0 || e.stunTimer > 0 || e.frozenTicks > 0 || e.rootedTicks > 0 || e.heldTicks > 0) continue;
    const t = getEntity(world, e.targetId);
    if (!t || gap(e, t) <= e.range) continue;
    const goal = pathGoal(world, e, t.pos);
    const dx = goal.x - e.pos.x;
    const dy = goal.y - e.pos.y;
    const len = vlen(dx, dy);
    if (len < 1e-6) continue;
    const step = Math.min(len, effectiveMoveSpeed(e) * world.dt);
    const dir = steer(world, e, t, dx / len, dy / len);
    e.wantedStep = step;
    e.pos.x += dir.x * step;
    e.pos.y += dir.y * step;
  }
}

/**
 * Tras las colisiones: ¿ha avanzado al menos un 25 % de lo que quería andar? Si no, suma un paso de atasco.
 * (Se mide con prevPos, que guarda la posición al empezar el paso.)
 */
export function measureProgress(world: World): void {
  for (const e of world.entities) {
    if (e.kind !== 'unit' || e.dead) continue;
    const want = e.wantedStep ?? 0;
    e.wantedStep = 0;
    if (want <= 0) {
      e.stuckTicks = 0;
      continue;
    }
    const moved = vlen(e.pos.x - e.prevPos.x, e.pos.y - e.prevPos.y);
    e.stuckTicks = moved < want * 0.25 ? e.stuckTicks + 1 : 0;
  }
}

/** Pasos de atasco (1 s) tras los que una tropa puede atravesar a aliadas y a rivales con los que no pelea. */
export const STUCK_RELIEF_TICKS = 20;

/** Distancia por delante en la que se esquivan obstáculos (casillas, además de los radios). */
const LOOKAHEAD = 1.6;

/**
 * Esquiva: si en el camino hay algo que no se va a apartar, se desvía hacia un lado para rodearlo en vez de
 * empujarlo de frente. Obstáculos: faros y edificios (que no son su objetivo), tropas que no se mueven (atacando,
 * congeladas, atrapadas) y rivales con los que no va a pelear (p. ej. dos Brontar, que solo atacan faros).
 * Dos tropas de frente se cruzan cada una por su derecha. Determinista: solo usa posiciones e identificadores.
 */
function steer(world: World, e: Entity, target: Entity, fx: number, fy: number): Vec {
  let sx = 0;
  let sy = 0;
  for (const o of world.entities) {
    if (o === e || o === target || o.dead || o.flying !== e.flying) continue;
    if (o.kind === 'unit') {
      // Atascada: ya puede atravesar a aliadas y a rivales con los que no pelea; deja de esquivarlas.
      if (e.stuckTicks >= STUCK_RELIEF_TICKS && (o.team === e.team || !canFight(e, o))) continue;
      const still = Math.abs(o.pos.x - o.prevPos.x) + Math.abs(o.pos.y - o.prevPos.y) < 1e-4;
      const willFight = o.team !== e.team && (o.targetId === e.id || canFight(e, o));
      if (!still && (o.team === e.team || willFight)) continue;
    }
    const rx = o.pos.x - e.pos.x;
    const ry = o.pos.y - e.pos.y;
    const along = rx * fx + ry * fy;
    const reach = LOOKAHEAD + e.radius + o.radius;
    if (along <= 0 || along > reach) continue;
    const lateral = fx * ry - fy * rx; // > 0: el obstáculo queda a la izquierda
    const clearance = e.radius + o.radius + 0.1;
    if (Math.abs(lateral) >= clearance) continue;
    // Lado: el contrario al obstáculo; si va justo de frente, por la derecha (o hacia el centro si es un faro).
    let side: number;
    if (Math.abs(lateral) > 0.05) side = lateral > 0 ? -1 : 1;
    else if (o.kind === 'unit') side = -1;
    else side = (e.pos.x < world.arena.width / 2 ? 1 : -1) * Math.sign(fy || 1) * -1;
    const w = (1 - along / reach) * (1 - Math.abs(lateral) / clearance) * 2.2;
    // (-fy, fx) es la izquierda de la marcha; side -1 = derecha.
    sx += -fy * side * w;
    sy += fx * side * w;
  }
  if (sx === 0 && sy === 0) return { x: fx, y: fy };
  const nx = fx + sx;
  const ny = fy + sy;
  const n = vlen(nx, ny) || 1;
  return { x: nx / n, y: ny / n };
}

/** ¿Puede alguno de los dos atacar al otro? */
export function canFight(a: Entity, b: Entity): boolean {
  const hits = (x: Entity, y: Entity) => x.damage > 0 && !x.onlyStructures && (!y.flying || x.targetsAir);
  return hits(a, b) || hits(b, a);
}
