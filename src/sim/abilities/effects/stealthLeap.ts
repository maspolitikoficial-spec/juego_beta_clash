import { z } from 'zod';
import { emit } from '../../core/events';
import { isTargetable } from '../../entities';
import { dist } from '../../geometry';
import type { EffectDefinition } from '../types';

const Params = z.object({
  /** Distancia máxima del salto, en casillas. */
  leapRange: z.number().positive(),
  /** Alcance mínimo de ataque para considerar a un enemigo "de distancia o apoyo". */
  preferMinRange: z.number().nonnegative(),
});

/**
 * Vey, "Paso velado": invisible hasta su primer golpe. Al desplegarse salta sobre la unidad enemiga
 * de distancia o apoyo más cercana dentro de su alcance de salto. Si no hay ninguna, se queda donde está.
 */
export const stealthLeap: EffectDefinition<z.infer<typeof Params>> = {
  id: 'stealthLeap',
  params: Params,
  onDeploy({ world, self, params }) {
    self.stealthed = true;
    let best = null;
    let bestD = Infinity;
    for (const o of world.entities) {
      if (o.team === self.team || o.kind !== 'unit' || o.flying || !isTargetable(o)) continue;
      if (o.range < params.preferMinRange && o.damage > 0) continue;
      const d = dist(self.pos, o.pos);
      if (d <= params.leapRange && d < bestD) {
        best = o;
        bestD = d;
      }
    }
    if (!best) return;
    const from = { ...self.pos };
    const k = (self.radius + best.radius + 0.05) / (bestD || 1);
    self.pos.x = best.pos.x + (self.pos.x - best.pos.x) * k;
    self.pos.y = best.pos.y + (self.pos.y - best.pos.y) * k;
    self.prevPos = { ...self.pos };
    self.targetId = best.id;
    emit(world, { type: 'leap', team: self.team, entityId: self.id, from, to: { ...self.pos } });
  },
};
