import { emit } from '../core/events';
import { enemiesInRadius } from '../queries';
import type { World, Zone } from '../types';
import { dealDamage } from './damage';

export function createZone(world: World, z: Omit<Zone, 'id' | 'remaining'>): Zone {
  const zone: Zone = { ...z, id: world.nextId++, remaining: z.duration };
  world.zones.push(zone);
  emit(world, { type: 'zone', zoneId: zone.id, team: zone.team, pos: { ...zone.pos }, radius: zone.radius });
  return zone;
}

/** Zonas persistentes (suelo ardiente, etc.): daño continuo a los enemigos dentro. */
export function updateZones(world: World): void {
  for (const z of world.zones) {
    z.remaining -= world.dt;
    for (const v of enemiesInRadius(world, z.team, z.pos, z.radius, (e) => z.affectsAir || !e.flying)) {
      dealDamage(world, v, z.dps * world.dt, { team: z.team, sourceId: null, dot: true });
    }
  }
  world.zones = world.zones.filter((z) => z.remaining > 0);
}
