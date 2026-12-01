/**
 * Puente entre las entidades y sus efectos: crea las instancias y dispara los ganchos.
 */
import type { AbilityInstance, CharacterDef, Entity, Vec, World } from '../types';
import { getEffect } from './registry';
import type { AbilityContext, EffectDefinition } from './types';

export function instantiateAbilities(def: CharacterDef): AbilityInstance[] {
  return def.abilities.map((a) => {
    const effect = getEffect(a.effect);
    if (!effect) throw new Error(`Efecto desconocido "${a.effect}" en ${def.id}`);
    return { effectId: a.effect, params: effect.params.parse(a.params), state: {} };
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function each(world: World, self: Entity, fn: (effect: EffectDefinition<any>, ctx: AbilityContext<any>) => void): void {
  // Una tropa congelada no puede usar ninguna habilidad.
  if (self.frozenTicks > 0) return;
  for (const inst of self.abilities) {
    const effect = getEffect(inst.effectId);
    if (effect) fn(effect, { world, self, params: inst.params, state: inst.state });
  }
}

export const triggerDeploy = (world: World, self: Entity): void => each(world, self, (ef, ctx) => ef.onDeploy?.(ctx));

export const triggerTick = (world: World, self: Entity, dt: number): void => each(world, self, (ef, ctx) => ef.onTick?.(ctx, dt));

export const triggerHit = (world: World, self: Entity, target: Entity | null, impact: Vec): void =>
  each(world, self, (ef, ctx) => ef.onHit?.(ctx, target, impact));

export const triggerDamaged = (world: World, self: Entity, amount: number): void =>
  each(world, self, (ef, ctx) => ef.onDamaged?.(ctx, amount));

export const triggerAllyDeath = (world: World, self: Entity, ally: Entity): void =>
  each(world, self, (ef, ctx) => ef.onAllyDeath?.(ctx, ally));

export const triggerDeath = (world: World, self: Entity): void => each(world, self, (ef, ctx) => ef.onDeath?.(ctx));

/** Aplica en cadena los modificadores de daño de todas las habilidades. */
export function modifyOutgoingDamage(world: World, self: Entity, target: Entity, damage: number): { damage: number; empowered: boolean } {
  let result = { damage, empowered: false };
  each(world, self, (ef, ctx) => {
    if (!ef.modifyOutgoingDamage) return;
    const r = ef.modifyOutgoingDamage(ctx, target, result.damage);
    result = { damage: r.damage, empowered: result.empowered || r.empowered };
  });
  return result;
}
