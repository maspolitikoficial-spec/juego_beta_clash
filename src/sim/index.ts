/** API pública de la simulación. El cliente, la IA, las herramientas y las pruebas solo usan esto. */
export * from './types';
export { Rng } from './core/rng';
export { createMatch, type MatchOptions } from './core/world';
export { step } from './core/step';
export { DRAGON, DRAGON_BREATH_AT, DRAGON_IMPACT_AT, FOG, FROST, MAP_EVENT_TIMER, QUAKE, ROOTS, isFrostImmune, isFrozen, isImmuneTo, isRooted, dragonDamage } from './systems/mapEvents';
export { checkDeploy, checkPlacement, inDeployZone } from './systems/deploy';
export { remainingTime, structureHealth } from './systems/match';
export { getEntity, isAlive, isTargetable } from './entities';
export { postAlive } from './queries';
export { effectiveMoveSpeed } from './stats';
export { getEffect, listEffectIds } from './abilities/registry';
export { DEFAULT_TUNING, MAESTRO_TUNING, RuleBasedAI, type Difficulty, type Tuning } from './ai/ruleBasedAI';
