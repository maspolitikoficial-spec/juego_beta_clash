import { z } from 'zod';
import type { EffectDefinition } from '../types';

const Params = z.object({
  perStack: z.number().positive(),
  maxStacks: z.number().int().positive(),
});

/** Kaelo, "Brasa creciente": golpes seguidos al mismo objetivo acumulan daño extra. */
export const stackingDamage: EffectDefinition<z.infer<typeof Params>> = {
  id: 'stackingDamage',
  params: Params,
  onTick({ self, state }) {
    // Si cambia de objetivo (o lo pierde) la bonificación se reinicia y deja de mostrarse.
    if (state.lastTarget != null && self.targetId !== state.lastTarget) {
      state.stacks = 0;
      state.lastTarget = null;
    }
  },
  modifyOutgoingDamage({ params, state }, target, damage) {
    if (state.lastTarget === target.id) {
      state.stacks = Math.min(params.maxStacks, Number(state.stacks ?? 0) + 1);
    } else {
      state.stacks = 0;
      state.lastTarget = target.id;
    }
    const stacks = Number(state.stacks);
    return { damage: damage * (1 + stacks * params.perStack), empowered: stacks >= params.maxStacks };
  },
};
