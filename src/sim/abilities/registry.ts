/**
 * Registro de efectos de habilidad. Un efecto nuevo = un archivo en effects/ + una línea aquí.
 * Los personajes los referencian por id desde sus datos.
 */
import { burningGround } from './effects/burningGround';
import { deathFrost } from './effects/deathFrost';
import { deathSummon } from './effects/deathSummon';
import { periodicSummon } from './effects/periodicSummon';
import { stealthLeap } from './effects/stealthLeap';
import { firstStrike } from './effects/firstStrike';
import { slowAura } from './effects/slowAura';
import { squadHaste } from './effects/squadHaste';
import { stackingDamage } from './effects/stackingDamage';
import { thresholdPulse } from './effects/thresholdPulse';
import type { EffectDefinition } from './types';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const EFFECTS: EffectDefinition<any>[] = [
  thresholdPulse, stackingDamage, firstStrike, burningGround, squadHaste, slowAura, periodicSummon, deathSummon, deathFrost, stealthLeap,
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const byId = new Map<string, EffectDefinition<any>>(EFFECTS.map((e) => [e.id, e]));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getEffect(id: string): EffectDefinition<any> | undefined {
  return byId.get(id);
}

export function listEffectIds(): string[] {
  return [...byId.keys()];
}
