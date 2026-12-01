import { z } from 'zod';
import { summonAround } from '../../systems/summon';
import type { EffectDefinition } from '../types';

const Params = z.object({ defId: z.string(), count: z.number().int().positive() });

/** Ombú: al morir libera unidades. */
export const deathSummon: EffectDefinition<z.infer<typeof Params>> = {
  id: 'deathSummon',
  params: Params,
  onDeath({ world, self, params }) {
    summonAround(world, self, params.defId, params.count);
  },
};
