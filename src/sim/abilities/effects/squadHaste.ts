import { z } from 'zod';
import { addModifier } from '../../stats';
import type { EffectDefinition } from '../types';

const Params = z.object({ multiplier: z.number().positive(), duration: z.number().positive() });

/** Hermanos Hollín, "Dispersión": si cae un miembro de la escuadra, los demás aceleran. */
export const squadHaste: EffectDefinition<z.infer<typeof Params>> = {
  id: 'squadHaste',
  params: Params,
  onAllyDeath({ self, params }, ally) {
    if (ally.squadId !== self.squadId || ally.defId !== self.defId) return;
    addModifier(self, { key: 'squadHaste', stat: 'moveSpeed', multiplier: params.multiplier, remaining: params.duration });
  },
};
