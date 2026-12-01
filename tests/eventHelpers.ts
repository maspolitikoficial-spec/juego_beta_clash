/** Utilidades comunes a las pruebas de los eventos de arena. */
import { loadGameContent } from '../src/data/loadContent';
import { createMatch, step, type Entity, type GameEvent, type MapEventKind, type Team, type World } from '../src/sim';
import { spawnCharacter } from '../src/sim/entities';

export const content = loadGameContent();
export const DECK = Object.values(content.characters).filter((c) => !c.token).map((c) => c.id);

export function eventWorld(kind: MapEventKind, seed = 1, structures = false): World {
  return createMatch({ content, seed, decks: [DECK, DECK], withStructures: structures, mapEvent: kind });
}

/** Coloca una tropa ya desplegada. */
export function place(world: World, team: Team, id: string, x: number, y: number): Entity {
  const e = spawnCharacter(world, team, content.characters[id], { x, y }, world.nextId++);
  e.deployTimer = 0;
  return e;
}

/** Avanza n pasos y devuelve los eventos producidos. */
export function steps(world: World, n: number): GameEvent[] {
  const out: GameEvent[] = [];
  for (let i = 0; i < n && world.phase !== 'ended'; i++) {
    step(world);
    out.push(...world.events);
  }
  return out;
}

/** Hace que la próxima activación ocurra en el siguiente paso. */
export function armNow(world: World): void {
  world.mapEvent!.nextAt = world.time;
}

/** Avanza hasta el paso (incluido) en que aparece un evento que cumple `pred`. */
export function until(world: World, pred: (e: GameEvent) => boolean, max = 400): GameEvent[] {
  const out: GameEvent[] = [];
  for (let i = 0; i < max; i++) {
    step(world);
    out.push(...world.events);
    if (world.events.some(pred)) return out;
  }
  throw new Error('No ha ocurrido el evento esperado');
}

/** Comprueba intervalos (10–40 s) y máximo de activaciones con muchas semillas. */
export function timerStats(kind: MapEventKind, seeds = 150): { maxCount: number; reachedFour: number; gaps: number[] } {
  let maxCount = 0;
  let reachedFour = 0;
  const gaps: number[] = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const w = eventWorld(kind, seed);
    steps(w, Math.round(300 / w.dt));
    const h = w.mapEvent!.history;
    maxCount = Math.max(maxCount, h.length);
    if (h.length === 4) reachedFour++;
    let prev = 0;
    for (const t of h) {
      gaps.push(t - prev);
      prev = t;
    }
  }
  return { maxCount, reachedFour, gaps };
}

/** Estadísticas que un evento no debe tocar. */
export const baseStats = (e: Entity) => [e.maxHp, e.damage, e.attackInterval, e.range, e.baseMoveSpeed, e.areaRadius, e.projectileSpeed, e.targetsAir, e.modifiers.length];
