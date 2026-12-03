import { instantiateAbilities } from './abilities/runtime';
import type { CharacterDef, Entity, StructureConfig, Team, Vec, World } from './types';

export function addEntity(world: World, e: Entity): void {
  world.entities.push(e);
  world.index.set(e.id, e);
}

export function getEntity(world: World, id: number | null): Entity | undefined {
  return id == null ? undefined : world.index.get(id);
}

export const isAlive = (e: Entity): boolean => !e.dead && e.hp > 0;

/** Se puede atacar: vivo y ya desplegado. */
export const isTargetable = (e: Entity): boolean => isAlive(e) && e.deployTimer <= 0;

function baseEntity(world: World, team: Team, pos: Vec): Omit<Entity, 'kind' | 'defId' | 'radius' | 'hp' | 'maxHp' | 'damage' | 'attackInterval' | 'range' | 'baseMoveSpeed' | 'targetsAir' | 'onlyStructures' | 'areaRadius' | 'projectileSpeed'> {
  return {
    id: world.nextId++,
    team,
    squadId: 0,
    pos: { ...pos },
    prevPos: { ...pos },
    flying: false,
    shield: 0,
    attackCooldown: 0,
    deployTimer: 0,
    lifetime: 0,
    age: 0,
    targetId: null,
    retargetTimer: 0,
    stunTimer: 0,
    frozenTicks: 0,
    rootedTicks: 0,
    heldTicks: 0,
    disarmTicks: 0,
    damageTaken: 1,
    stuckTicks: 0,
    toxic: null,
    modifiers: [],
    abilities: [],
    stealthed: false,
    dead: false,
    lastHitTick: -1000,
    lastAttackTick: -1000,
  };
}

export function spawnCharacter(world: World, team: Team, def: CharacterDef, pos: Vec, squadId: number): Entity {
  const s = def.stats;
  if (def.kind === 'spell') throw new Error(`${def.id} es un hechizo: no se invoca como tropa`);
  const e: Entity = {
    ...baseEntity(world, team, pos),
    kind: def.kind,
    defId: def.id,
    squadId,
    radius: s.radius,
    flying: s.flying,
    hp: s.hp,
    maxHp: s.hp,
    damage: s.damage,
    attackInterval: s.attackInterval,
    range: s.range,
    baseMoveSpeed: world.rules.moveSpeeds[s.moveSpeed] * s.moveSpeedMultiplier,
    targetsAir: s.targetsAir,
    onlyStructures: s.onlyStructures,
    areaRadius: s.areaRadius,
    projectileSpeed: s.projectileSpeed,
    deployTimer: world.rules.deployDelay,
    lifetime: s.lifetime ?? 0,
    damageTaken: s.damageTakenMultiplier ?? 1,
    abilities: instantiateAbilities(def),
  };
  addEntity(world, e);
  return e;
}

export function spawnStructure(world: World, team: Team, cfg: StructureConfig): Entity {
  const y = team === 0 ? cfg.y : world.arena.height - cfg.y;
  const e: Entity = {
    ...baseEntity(world, team, { x: cfg.x, y }),
    kind: 'structure',
    defId: `structure:${cfg.type}`,
    structureType: cfg.type,
    lane: cfg.lane,
    radius: cfg.radius,
    hp: cfg.hp,
    maxHp: cfg.hp,
    damage: cfg.damage,
    attackInterval: cfg.attackInterval,
    range: cfg.range,
    baseMoveSpeed: 0,
    targetsAir: true,
    onlyStructures: false,
    areaRadius: 0,
    projectileSpeed: cfg.projectileSpeed,
  };
  addEntity(world, e);
  return e;
}
