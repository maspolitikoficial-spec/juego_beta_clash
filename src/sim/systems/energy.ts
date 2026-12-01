import type { World } from '../types';

/** Regeneración de Lumbre. Se duplica en el Crepúsculo (último minuto) y en la Noche Cerrada. */
export function updateEnergy(world: World): void {
  const { energy } = world.rules;
  const rate = (1 / energy.regenInterval) * (world.doubleEnergy ? energy.doubleMultiplier : 1);
  for (const p of world.players) p.energy = Math.min(energy.max, p.energy + rate * world.dt);
}
