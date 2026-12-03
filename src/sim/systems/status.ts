import { triggerDeploy, triggerTick } from '../abilities/runtime';
import type { World } from '../types';

/** Temporizadores: despliegue, modificadores, aturdimientos, desgaste de edificios y ganchos periódicos. */
export function updateStatus(world: World): void {
  const dt = world.dt;
  for (const e of world.entities) {
    if (e.dead) continue;
    if (e.deployTimer > 0) {
      e.deployTimer -= dt;
      if (e.deployTimer <= 0) {
        e.deployTimer = 0;
        triggerDeploy(world, e);
      }
      continue;
    }
    e.age += dt;
    for (const m of e.modifiers) m.remaining -= dt;
    e.modifiers = e.modifiers.filter((m) => m.remaining > 0);
    if (e.stunTimer > 0) e.stunTimer = Math.max(0, e.stunTimer - dt);
    // Eclipse: se cuenta en pasos enteros para que 5 s y 3 s sean exactos.
    if (e.heldTicks > 0) e.heldTicks -= 1;
    if (e.disarmTicks > 0) e.disarmTicks -= 1;
    // Congelada: el tiempo se detiene para ella (sus habilidades no avanzan ni se activan).
    if (e.frozenTicks > 0) continue;
    // Los edificios se desmoronan poco a poco durante su vida útil.
    if (e.kind === 'building' && e.lifetime > 0) e.hp -= (e.maxHp / e.lifetime) * dt;
    triggerTick(world, e, dt);
  }
}
