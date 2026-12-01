import { z } from 'zod';
import { emit } from '../../core/events';
import { dist } from '../../geometry';
import { enemiesInRadius } from '../../queries';
import { dealDamage } from '../../systems/damage';
import type { EffectDefinition } from '../types';

const Params = z.object({
  /** Fracción de vida perdida que dispara cada pulso (0,25 = cada 25 %). */
  every: z.number().gt(0).lte(1),
  damage: z.number().nonnegative(),
  radius: z.number().positive(),
  knockback: z.number().nonnegative(),
  maxTriggers: z.number().int().positive(),
});

/** Brontar, "Caldera": al perder cierta fracción de vida, pulso de daño en área con empuje. */
export const thresholdPulse: EffectDefinition<z.infer<typeof Params>> = {
  id: 'thresholdPulse',
  params: Params,
  onDamaged({ world, self, params, state }) {
    const triggered = Number(state.triggered ?? 0);
    if (triggered >= params.maxTriggers || self.hp <= 0) return;
    const lost = 1 - self.hp / self.maxHp;
    if (Math.floor(lost / params.every + 1e-9) <= triggered) return;
    state.triggered = triggered + 1;
    emit(world, { type: 'pulse', team: self.team, pos: { ...self.pos }, radius: params.radius });
    for (const v of enemiesInRadius(world, self.team, self.pos, params.radius, (e) => !e.flying)) {
      dealDamage(world, v, params.damage, { team: self.team, sourceId: self.id, empowered: true });
      if (v.kind === 'unit' && params.knockback > 0 && v.frozenTicks <= 0 && v.rootedTicks <= 0) {
        const d = dist(self.pos, v.pos) || 1;
        v.pos.x += ((v.pos.x - self.pos.x) / d) * params.knockback;
        v.pos.y += ((v.pos.y - self.pos.y) / d) * params.knockback;
      }
    }
  },
};
