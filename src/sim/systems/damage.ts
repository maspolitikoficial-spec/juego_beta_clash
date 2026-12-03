import { triggerDamaged, triggerHit } from '../abilities/runtime';
import { emit } from '../core/events';
import { getEntity } from '../entities';
import { canTarget, enemiesInRadius } from '../queries';
import type { Entity, Team, Vec, World } from '../types';

export interface DamageSource {
  team: Team;
  sourceId: number | null;
  empowered?: boolean;
  /** Daño continuo (zonas): el cliente no muestra un número por cada paso. */
  dot?: boolean;
  /** Daño por porcentaje de diseño (eventos de arena, hechizos): no lo rebajan resistencias como la corteza de Ombú. */
  exact?: boolean;
}

/** Única puerta de entrada del daño: escudos, eventos, estadísticas y ganchos de habilidad. */
export function dealDamage(world: World, target: Entity, amount: number, src: DamageSource): number {
  if (target.dead || amount <= 0) return 0;
  let dmg = src.exact ? amount : amount * target.damageTaken;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, dmg);
    target.shield -= absorbed;
    dmg -= absorbed;
  }
  target.hp -= dmg;
  target.lastHitTick = world.tick;
  emit(world, {
    type: 'damage',
    targetId: target.id,
    sourceId: src.sourceId,
    team: target.team,
    amount: dmg,
    pos: { ...target.pos },
    empowered: !!src.empowered,
    dot: !!src.dot,
  });
  if (target.kind === 'structure') world.players[src.team].stats.structureDamage += dmg;
  if (dmg > 0) triggerDamaged(world, target, dmg);
  return dmg;
}

export interface HitInfo {
  sourceId: number;
  sourceDefId: string;
  team: Team;
  damage: number;
  empowered: boolean;
  areaRadius: number;
  targetsAir: boolean;
  onlyStructures: boolean;
}

/** Resuelve el impacto de un ataque (objetivo único o área) y avisa a las habilidades del atacante. */
export function resolveHit(world: World, hit: HitInfo, target: Entity | null, impact: Vec): void {
  if (hit.areaRadius > 0) {
    const victims = enemiesInRadius(world, hit.team, impact, hit.areaRadius, (e) => canTarget(hit, e));
    // El objetivo principal recibe el golpe entero; el resto del círculo, la fracción de área del personaje.
    const splash = world.content.characters[hit.sourceDefId]?.stats.splashFraction ?? 1;
    for (const v of victims) dealDamage(world, v, v === target ? hit.damage : hit.damage * splash, { team: hit.team, sourceId: hit.sourceId, empowered: hit.empowered });
    emit(world, { type: 'area', team: hit.team, pos: { ...impact }, radius: hit.areaRadius, sourceDefId: hit.sourceDefId });
  } else if (target && !target.dead) {
    dealDamage(world, target, hit.damage, { team: hit.team, sourceId: hit.sourceId, empowered: hit.empowered });
  }
  const source = getEntity(world, hit.sourceId);
  if (source && !source.dead) triggerHit(world, source, target, impact);
}
