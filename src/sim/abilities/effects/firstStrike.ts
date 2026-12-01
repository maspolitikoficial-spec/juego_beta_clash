import { z } from 'zod';
import type { EffectDefinition } from '../types';

const Params = z.object({ bonus: z.number().positive() });

/** Nerea, "Disparo preciso": el primer ataque contra cada objetivo nuevo hace daño extra. */
export const firstStrike: EffectDefinition<z.infer<typeof Params>> = {
  id: 'firstStrike',
  params: Params,
  modifyOutgoingDamage({ params, state }, target, damage) {
    if (state.lastTarget === target.id) return { damage, empowered: false };
    state.lastTarget = target.id;
    return { damage: damage * (1 + params.bonus), empowered: true };
  },
};
