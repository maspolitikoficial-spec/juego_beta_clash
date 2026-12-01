import { z } from 'zod';
import { enemiesInRadius } from '../../queries';
import { addModifier } from '../../stats';
import type { EffectDefinition } from '../types';

const Params = z.object({ radius: z.number().positive(), multiplier: z.number().positive().lt(1) });

/** Atalaya, "Luz fría": ralentiza a los enemigos cercanos mientras sigan dentro del aura. */
export const slowAura: EffectDefinition<z.infer<typeof Params>> = {
  id: 'slowAura',
  params: Params,
  onTick({ world, self, params }) {
    for (const v of enemiesInRadius(world, self.team, self.pos, params.radius + self.radius, (e) => e.kind === 'unit')) {
      addModifier(v, { key: 'slowAura', stat: 'moveSpeed', multiplier: params.multiplier, remaining: 0.15 });
    }
  },
};
