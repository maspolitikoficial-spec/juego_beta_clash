import type { Entity, ModifiableStat, Modifier } from './types';

/** Producto de todos los modificadores activos sobre una estadística. */
export function modifierProduct(e: Entity, stat: ModifiableStat): number {
  let m = 1;
  for (const mod of e.modifiers) if (mod.stat === stat) m *= mod.multiplier;
  return m;
}

export const effectiveMoveSpeed = (e: Entity): number => e.baseMoveSpeed * modifierProduct(e, 'moveSpeed');

export const effectiveAttackInterval = (e: Entity): number => e.attackInterval / modifierProduct(e, 'attackSpeed');

/** Añade o refresca un modificador temporal. La misma clave no se acumula. */
export function addModifier(e: Entity, mod: Modifier): void {
  const existing = e.modifiers.find((m) => m.key === mod.key);
  if (existing) {
    existing.multiplier = mod.multiplier;
    existing.remaining = Math.max(existing.remaining, mod.remaining);
  } else {
    e.modifiers.push({ ...mod });
  }
}
