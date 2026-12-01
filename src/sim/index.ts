/** API pública de la simulación. El cliente, la IA, las herramientas y las pruebas solo usan esto. */
export * from './types';
export { Rng } from './core/rng';
export { createMatch, type MatchOptions } from './core/world';
export { step } from './core/step';
export { FOG, FROST, MAP_EVENT_TIMER, QUAKE, ROOTS, isFrostImmune, isFrozen, isImmuneTo, isRooted } from './systems/mapEvents';
export { checkDeploy, checkPlacement, inDeployZone } from './systems/deploy';
export { remainingTime, structureHealth } from './systems/match';
export { getEntity, isAlive, isTargetable } from './entities';
export { postAlive } from './queries';
export { effectiveMoveSpeed } from './stats';
export { getEffect, listEffectIds } from './abilities/registry';
export { RuleBasedAI, type Difficulty } from './ai/ruleBasedAI';
