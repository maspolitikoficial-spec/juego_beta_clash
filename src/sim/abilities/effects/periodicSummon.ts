import { z } from 'zod';
import { summonAround } from '../../systems/summon';
import type { EffectDefinition } from '../types';

const Params = z.object({ defId: z.string(), interval: z.number().positive(), count: z.number().int().positive() });

/** Ombú, "Brotes": invoca unidades cada cierto tiempo mientras está activo. */
export const periodicSummon: EffectDefinition<z.infer<typeof Params>> = {
  id: 'periodicSummon',
  params: Params,
  onTick({ world, self, params, state }, dt) {
    const timer = Number(state.timer ?? params.interval) - dt;
    if (timer > 0) {
      state.timer = timer;
      return;
    }
    state.timer = params.interval;
    summonAround(world, self, params.defId, params.count);
  },
};
