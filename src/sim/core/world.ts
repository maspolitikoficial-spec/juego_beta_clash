import { spawnStructure } from '../entities';
import type { GameContent, PlayerState, Team, World } from '../types';
import { createMapEvent } from '../systems/mapEvents';
import type { MapEventKind } from '../types';
import { Rng } from './rng';

export interface MatchOptions {
  content: GameContent;
  seed: number;
  /** Mazo de cada jugador (ids de personaje). */
  decks: [string[], string[]];
  /** Desactiva los faros (útil para pruebas y duelos aislados del simulador de balance). */
  withStructures?: boolean;
  /** Evento ambiental de la arena en la que se juega (p. ej. 'frost' en Cobalto). Ninguno por defecto. */
  mapEvent?: MapEventKind | null;
}

function createPlayer(world: World, deck: string[]): PlayerState {
  const { handSize } = world.rules;
  for (const id of deck) if (!world.content.characters[id]) throw new Error(`Personaje desconocido en el mazo: ${id}`);
  if (deck.length <= handSize) throw new Error(`El mazo necesita más de ${handSize} cartas`);
  const order = world.rng.shuffle([...deck]);
  return {
    energy: world.rules.energy.start,
    hand: order.slice(0, handSize),
    queue: order.slice(handSize),
    stats: { energySpent: 0, deployed: 0, structureDamage: 0 },
  };
}

/** Crea una partida nueva en su estado inicial. */
export function createMatch(opts: MatchOptions): World {
  const { content } = opts;
  const world = {
    content,
    rules: content.rules,
    arena: content.arena,
    dt: 1 / content.rules.tickRate,
    tick: 0,
    time: 0,
    phase: 'regular',
    doubleEnergy: false,
    rng: new Rng(opts.seed),
    entities: [],
    index: new Map(),
    projectiles: [],
    zones: [],
    nextId: 1,
    players: undefined as unknown as [PlayerState, PlayerState],
    score: [0, 0],
    structureMaxTotal: [1, 1],
    events: [],
    result: null,
    mapEvent: null,
  } satisfies World as World;
  if (opts.mapEvent) world.mapEvent = createMapEvent(opts.mapEvent, opts.seed, content.arena);
  world.players = [createPlayer(world, opts.decks[0]), createPlayer(world, opts.decks[1])];

  if (opts.withStructures !== false) {
    for (const team of [0, 1] as Team[]) {
      for (const cfg of content.arena.structures) spawnStructure(world, team, cfg);
    }
    const total = content.arena.structures.reduce((s, c) => s + c.hp, 0);
    world.structureMaxTotal = [total, total];
  }
  return world;
}

/**
 * Copia independiente de la partida (entidades, proyectiles, zonas, jugadores, azar y evento de arena).
 * Sirve para que la IA "imagine" unos segundos de partida con cada jugada posible. El contenido se comparte
 * (es de solo lectura).
 */
export function cloneWorld(w: World): World {
  const copyEntity = (e: World['entities'][number]) => ({
    ...e,
    pos: { ...e.pos },
    prevPos: { ...e.prevPos },
    modifiers: e.modifiers.map((m) => ({ ...m })),
    abilities: e.abilities.map((a) => ({ ...a, state: { ...a.state } })),
    toxic: e.toxic ? { ...e.toxic } : null,
  });
  const entities = w.entities.map(copyEntity);
  const c: World = {
    ...w,
    rng: w.rng.clone(),
    entities,
    index: new Map(entities.map((e) => [e.id, e])),
    projectiles: w.projectiles.map((p) => ({ ...p, pos: { ...p.pos }, prevPos: { ...p.prevPos }, aim: { ...p.aim } })),
    zones: w.zones.map((z) => ({ ...z, pos: { ...z.pos } })),
    players: w.players.map((p) => ({ ...p, hand: [...p.hand], queue: [...p.queue], stats: { ...p.stats } })) as World['players'],
    score: [...w.score] as World['score'],
    events: [],
    result: w.result ? { ...w.result } : null,
    mapEvent: w.mapEvent ? { ...w.mapEvent, rng: w.mapEvent.rng.clone(), center: { ...w.mapEvent.center }, hit: new Set(w.mapEvent.hit), history: [...w.mapEvent.history] } : null,
  };
  return c;
}
