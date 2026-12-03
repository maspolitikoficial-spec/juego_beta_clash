import { z } from 'zod';
import { emit } from '../../core/events';
import { enemiesInRadius } from '../../queries';
import { addModifier } from '../../stats';
import type { EffectDefinition } from '../types';

const Params = z.object({
  radius: z.number().positive(),
  /** Multiplicador de movimiento y de velocidad de ataque (0,5 = la mitad). */
  multiplier: z.number().positive().lt(1),
  duration: z.number().positive(),
});

/** Brontar, "Último aliento helado": al morir congela a las tropas enemigas cercanas (más lentas al moverse y al atacar). */
export const deathFrost: EffectDefinition<z.infer<typeof Params>> = {
  id: 'deathFrost',
  params: Params,
  onDeath({ world, self, params }) {
    emit(world, { type: 'frostNova', team: self.team, pos: { ...self.pos }, radius: params.radius });
    for (const v of enemiesInRadius(world, self.team, self.pos, params.radius, (e) => e.kind === 'unit')) {
      addModifier(v, { key: 'deathFrost-move', stat: 'moveSpeed', multiplier: params.multiplier, remaining: params.duration });
      addModifier(v, { key: 'deathFrost-attack', stat: 'attackSpeed', multiplier: params.multiplier, remaining: params.duration });
    }
  },
};
