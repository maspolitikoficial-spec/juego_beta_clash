import type { z } from 'zod';
import type { AbilityInstance, Entity, Vec, World } from '../types';

export interface AbilityContext<P> {
  world: World;
  self: Entity;
  params: P;
  state: AbilityInstance['state'];
}

/**
 * Un efecto es una pieza de comportamiento reutilizable. Un personaje combina uno o varios efectos
 * con parámetros propios desde su archivo de datos. Cada efecto implementa solo los ganchos que necesita.
 */
export interface EffectDefinition<P = unknown> {
  id: string;
  /** Esquema de parámetros: los datos se validan al cargar el juego. */
  params: z.ZodType<P>;
  /** Al terminar el despliegue. */
  onDeploy?(ctx: AbilityContext<P>): void;
  /** Cada paso de simulación, mientras la entidad está activa. */
  onTick?(ctx: AbilityContext<P>, dt: number): void;
  /** Modifica el daño de un ataque antes de lanzarlo. */
  modifyOutgoingDamage?(ctx: AbilityContext<P>, target: Entity, damage: number): { damage: number; empowered: boolean };
  /** Cuando un ataque propio impacta (cuerpo a cuerpo o proyectil). */
  onHit?(ctx: AbilityContext<P>, target: Entity | null, impact: Vec): void;
  /** Tras recibir daño. */
  onDamaged?(ctx: AbilityContext<P>, amount: number): void;
  /** Cuando muere un aliado (de cualquier tipo). */
  onAllyDeath?(ctx: AbilityContext<P>, ally: Entity): void;
  /** Al morir esta entidad. */
  onDeath?(ctx: AbilityContext<P>): void;
}
