import { emit } from '../core/events';
import { spawnCharacter } from '../entities';
import { dist, laneOf, toWorldY } from '../geometry';
import { enemiesInRadius, postAlive } from '../queries';
import { dealDamage } from './damage';
import type { CharacterDef, DeployAction, DeployError, Team, World } from '../types';

/** ¿Está el punto dentro de la zona de despliegue del equipo? Crece si el Farol rival de ese carril ha caído. */
export function inDeployZone(world: World, team: Team, x: number, y: number): boolean {
  const { width, height, deployLine, advancedDeployLine } = world.arena;
  if (x < 0.5 || x > width - 0.5) return false;
  const enemy = (1 - team) as Team;
  const advanced = !postAlive(world, enemy, laneOf(world.arena, x));
  const localY = toWorldY(world.arena, team, y);
  return localY >= (advanced ? advancedDeployLine : deployLine) && localY <= height - 0.5;
}

/** Comprueba una jugada sin aplicarla. Devuelve null si es válida. El cliente la usa para la vista previa. */
export function checkDeploy(world: World, team: Team, handIndex: number, x: number, y: number): DeployError | null {
  if (world.phase === 'ended') return 'ended';
  const player = world.players[team];
  const def = world.content.characters[player.hand[handIndex]];
  if (!def) return 'invalidCard';
  if (player.energy + 1e-9 < def.cost) return 'energy';
  return checkPlacement(world, team, def, x, y);
}

export function checkPlacement(world: World, team: Team, def: CharacterDef, x: number, y: number): DeployError | null {
  // Los hechizos se lanzan en cualquier punto de la arena y no ocupan plaza de tropa.
  if (def.kind === 'spell') {
    const { width, height } = world.arena;
    return x >= 0.5 && x <= width - 0.5 && y >= 0.5 && y <= height - 0.5 ? null : 'zone';
  }
  if (!inDeployZone(world, team, x, y)) return 'zone';
  if (def.kind === 'building') {
    const blocked = world.entities.some(
      (e) => !e.dead && e.kind !== 'unit' && dist(e.pos, { x, y }) < e.radius + def.stats.radius,
    );
    if (blocked) return 'blocked';
  }
  const active = world.entities.filter((e) => e.team === team && e.kind !== 'structure' && !e.dead).length;
  if (active + def.count > world.rules.unitCap) return 'cap';
  return null;
}

/** Posiciones de formación para despliegues de varias unidades. */
function formation(def: CharacterDef, team: Team, x: number, y: number): { x: number; y: number }[] {
  if (def.count <= 1) return [{ x, y }];
  const spread = def.stats.radius * 1.8;
  const facing = team === 0 ? -Math.PI / 2 : Math.PI / 2;
  return Array.from({ length: def.count }, (_, i) => {
    const a = facing + (i / def.count) * Math.PI * 2;
    return { x: x + Math.cos(a) * spread, y: y + Math.sin(a) * spread };
  });
}

export function applyDeploy(world: World, action: DeployAction): void {
  const { team, handIndex, x, y } = action;
  const error = checkDeploy(world, team, handIndex, x, y);
  if (error) {
    emit(world, { type: 'deployRejected', team, reason: error });
    return;
  }
  const player = world.players[team];
  const cardId = player.hand[handIndex];
  const def = world.content.characters[cardId];
  player.energy -= def.cost;
  player.stats.energySpent += def.cost;
  if (def.kind !== 'spell') player.stats.deployed += 1;
  // Ciclo del mazo: la carta jugada va al final de la cola y entra la siguiente.
  player.hand[handIndex] = player.queue.shift() as string;
  player.queue.push(cardId);

  if (def.kind === 'spell') {
    castSpell(world, team, def, { x, y });
    return;
  }
  const squadId = world.nextId++;
  const ids = formation(def, team, x, y).map((p) => spawnCharacter(world, team, def, p, squadId).id);
  emit(world, { type: 'deploy', team, defId: def.id, pos: { x, y }, entityIds: ids });
}

/**
 * Eclipse (diseño del usuario): las tropas enemigas de la zona pierden un 25 % de su vida ACTUAL y quedan inmóviles
 * 5 s; durante los 3 primeros tampoco atacan. No afecta a faros ni edificios. Las tropas que aún aparecen (su segundo
 * de invocación) no se ven afectadas, igual que con los eventos de arena.
 */
export function castSpell(world: World, team: Team, def: CharacterDef, pos: { x: number; y: number }): void {
  const sp = def.spell;
  if (!sp) return;
  const hit = enemiesInRadius(world, team, pos, sp.radius, (e) => e.kind === 'unit');
  const held = Math.round(sp.immobile / world.dt);
  const disarm = Math.round(sp.disarm / world.dt);
  for (const v of hit) {
    dealDamage(world, v, v.hp * sp.currentHpFraction, { team, sourceId: null, exact: true });
    v.heldTicks = Math.max(v.heldTicks, held);
    v.disarmTicks = Math.max(v.disarmTicks, disarm);
  }
  emit(world, { type: 'spell', team, defId: def.id, pos: { ...pos }, radius: sp.radius, hitIds: hit.map((e) => e.id) });
}
