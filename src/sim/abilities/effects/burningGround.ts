import { z } from 'zod';
import { createZone } from '../../systems/zones';
import type { EffectDefinition } from '../types';

const Params = z.object({
  everyNth: z.number().int().positive(),
  duration: z.number().positive(),
  dps: z.number().positive(),
  radius: z.number().positive(),
});

/** Pira, "Suelo ardiente": cada N impactos deja una zona que quema a los enemigos terrestres. */
export const burningGround: EffectDefinition<z.infer<typeof Params>> = {
  id: 'burningGround',
  params: Params,
  onHit({ world, self, params, state }, _target, impact) {
    const count = Number(state.count ?? 0) + 1;
    state.count = count;
    if (count % params.everyNth !== 0) return;
    createZone(world, {
      team: self.team,
      sourceDefId: self.defId,
      pos: { ...impact },
      radius: params.radius,
      dps: params.dps,
      duration: params.duration,
      affectsAir: false,
    });
  },
};
