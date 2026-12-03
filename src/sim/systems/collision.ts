import { clamp, nearestBridge } from '../geometry';
import { STUCK_RELIEF_TICKS, canFight } from './movement';
import type { Entity, World } from '../types';

/** Fracción del tamaño con la que chocan dos tropas que están las dos sobre un puente. */
const BRIDGE_SQUEEZE = 0.75;
const inRiverBand = (world: World, e: Entity): boolean => e.pos.y > world.arena.river.top - 0.3 && e.pos.y < world.arena.river.bottom + 0.3;

/** Faros, edificios y tropas congeladas o atrapadas por raíces no ceden al chocar. */
const isStatic = (e: Entity): boolean => e.kind !== 'unit' || e.frozenTicks > 0 || e.rootedTicks > 0 || e.heldTicks > 0;

/**
 * Separa cuerpos solapados (los ligeros ceden ante los pesados; edificios y faros no se mueven)
 * y mantiene a las unidades terrestres fuera de la Grieta salvo sobre los puentes.
 */
export function resolveCollisions(world: World): void {
  const list = world.entities;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.dead) continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (b.dead || a.flying !== b.flying) continue;
      // Alivio de atascos: quien lleva 1 s sin poder avanzar atraviesa a sus aliadas y a rivales con los que no pelea.
      if (a.kind === 'unit' && b.kind === 'unit' && Math.max(a.stuckTicks, b.stuckTicks) >= STUCK_RELIEF_TICKS && (a.team === b.team || !canFight(a, b))) continue;
      const aStatic = isStatic(a);
      const bStatic = isStatic(b);
      if (aStatic && bStatic) continue;
      const dx = b.pos.x - a.pos.x;
      const dy = b.pos.y - a.pos.y;
      // Sobre el puente las tropas se aprietan para poder cruzarse (si no, dos grandes no caben y se atascan).
      const onBridge = !aStatic && !bStatic && inRiverBand(world, a) && inRiverBand(world, b);
      const minD = (a.radius + b.radius) * (onBridge ? BRIDGE_SQUEEZE : 1);
      const d2 = dx * dx + dy * dy;
      if (d2 >= minD * minD) continue;
      const d = Math.sqrt(d2);
      // Dirección determinista si coinciden exactamente.
      const nx = d > 1e-6 ? dx / d : a.id < b.id ? 0.6 : -0.6;
      const ny = d > 1e-6 ? dy / d : 0.8;
      const overlap = minD - d;
      let wa: number;
      let wb: number;
      if (aStatic) [wa, wb] = [0, 1];
      else if (bStatic) [wa, wb] = [1, 0];
      else {
        const ma = a.radius * a.radius;
        const mb = b.radius * b.radius;
        wa = mb / (ma + mb);
        wb = ma / (ma + mb);
      }
      a.pos.x -= nx * overlap * wa * 0.6;
      a.pos.y -= ny * overlap * wa * 0.6;
      b.pos.x += nx * overlap * wb * 0.6;
      b.pos.y += ny * overlap * wb * 0.6;
    }
  }

  const { width, height, river } = world.arena;
  for (const e of list) {
    if (e.kind !== 'unit' || e.dead) continue;
    e.pos.x = clamp(e.pos.x, e.radius, width - e.radius);
    e.pos.y = clamp(e.pos.y, e.radius, height - e.radius);
    if (e.flying) continue;
    if (e.pos.y > river.top && e.pos.y < river.bottom) {
      const bridge = nearestBridge(world.arena, e.pos.x);
      if (Math.abs(e.pos.x - bridge.x) <= bridge.halfWidth) {
        const lim = Math.max(0, bridge.halfWidth - e.radius * 0.5);
        e.pos.x = clamp(e.pos.x, bridge.x - lim, bridge.x + lim);
      } else {
        // Fuera del puente: de vuelta a la orilla más cercana.
        e.pos.y = e.pos.y - river.top < river.bottom - e.pos.y ? river.top : river.bottom;
      }
    }
  }
}
