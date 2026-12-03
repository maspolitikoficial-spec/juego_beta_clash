/**
 * Eventos ambientales de las arenas: fenómenos del propio escenario, no habilidades de nadie.
 * Diseño oficial (docs/decisiones.md). Un sistema común para las cuatro arenas:
 *
 *  - Temporizador aleatorio con generador PROPIO (sembrado desde la semilla de la partida): la primera
 *    activación llega entre 10 y 40 s después de empezar, y cada nueva entre 10 y 40 s después del inicio de
 *    la anterior. Máximo 4 por partida. Así activar el evento no cambia ninguna otra tirada de la partida.
 *  - Cada evento tiene su secuencia (fases en segundos desde el inicio de la activación) y su regla:
 *      Cobalto  · CONGELACIÓN  — onda desde el centro; cada tropa alcanzada queda congelada 3 s exactos.
 *      Ámbar    · TERREMOTO    — en el impacto, cada tropa pierde de golpe el 25 % de su vida actual.
 *      Ceniza   · NIEBLA       — cada tropa pierde el 50 % de la vida que tenía al empezar, repartido en 5 s.
 *      Jade     · RAÍCES       — cada tropa queda inmovilizada 5 s y tarda el doble entre ataques.
 *      Nido     · ALIENTO DEL DRAGÓN ANCESTRAL — el Draco Infernal cruza la arena y su llamarada quita a cada tropa
 *                 un porcentaje de su vida MÁXIMA según su Llama (40 % × multiplicador), de una vez.
 *  - Inmunidad por la Llama real del personaje (Cobalto, Ceniza y Jade; el Terremoto no tiene).
 *  - Afecta a las tropas YA desplegadas de los dos jugadores (no a faros ni a las que aún se invocan).
 *
 * Todo cuenta en pasos de simulación (enteros) para que las duraciones y los totales sean exactos. Los efectos
 * visuales solo leen este estado.
 */
import { vlen } from '../geometry';
import { Rng } from '../core/rng';
import { emit } from '../core/events';
import type { Entity, Flame, MapEventKind, MapEventState, World } from '../types';
import { dealDamage } from './damage';

/** Temporizador común a todos los eventos. */
export const MAP_EVENT_TIMER = { minInterval: 10, maxInterval: 40, maxActivations: 4 } as const;

export const FROST = {
  ...MAP_EVENT_TIMER,
  warn: 0.5,
  charge: 0.5,
  expand: 0.5,
  /** Congelación efectiva de cada tropa (s). */
  freeze: 3,
  /** Fin de la secuencia completa, con la recuperación visual (s desde el inicio). */
  total: 5,
  immuneFlame: 'cobalt',
} as const;

export const QUAKE = {
  ...MAP_EVENT_TIMER,
  warn: 0.5,
  charge: 0.5,
  /** El daño se aplica en el instante en que empieza el impacto (aviso + carga). */
  impact: 0.2,
  dissipate: 0.8,
  total: 2,
  /** Fracción de la vida ACTUAL que pierde cada tropa. */
  fraction: 0.25,
  immuneFlame: null,
} as const;

export const FOG = {
  ...MAP_EVENT_TIMER,
  warn: 0.5,
  /** El daño progresivo empieza con el impacto inicial (al terminar el aviso). */
  impact: 0.2,
  expand: 0.5,
  /** Duración del daño progresivo (s). */
  duration: 5,
  dissipate: 0.8,
  total: 6.5,
  /** Fracción de la vida que tenía cada tropa al empezar. */
  fraction: 0.5,
  immuneFlame: 'ash',
} as const;

export const ROOTS = {
  ...MAP_EVENT_TIMER,
  warn: 0.5,
  grow: 0.5,
  /** Las raíces atrapan al empezar esta fase (aviso + crecimiento). */
  trap: 0.2,
  /** Inmovilización y ataque más lento (s). */
  duration: 5,
  /** Las raíces se aflojan durante los últimos 0,8 s (solo visual). */
  release: 0.8,
  total: 6.5,
  /** Multiplicador de la velocidad de ataque mientras está atrapada (0,5 = tarda el doble entre golpes). */
  attackSpeed: 0.5,
  immuneFlame: 'jade',
} as const;

/**
 * NIDO · Aliento del Dragón Ancestral (diseño del usuario). Secuencia en segundos desde la activación:
 *   0     aviso (rugido, sombra, luz volcánica)        · 1,2 el dragón entra por la izquierda
 *   2,6   prepara el aliento (abre las fauces)          · 3,1 acumula fuego en la boca
 *   3,6   lanza la llamarada                            · 3,8 la llamarada alcanza el campo → DAÑO (una vez)
 *   4,8   la llamarada se apaga                         · 5,8 el dragón sigue su vuelo y sale por la derecha
 * Daño = vida máxima × 0,20 × multiplicador de la Llama de la tropa (era 0,20; el usuario lo dobló).
 * No depende de la vida actual, del papel de la tropa ni de su tamaño; cualquier Guardián futuro recibe el de su Llama sin tocar este código.
 */
export const DRAGON = {
  ...MAP_EVENT_TIMER,
  warn: 1.2,
  flyIn: 1.4,
  prepare: 0.5,
  charge: 0.5,
  /** Lo que tarda la llamarada en llegar al suelo desde que sale de la boca. */
  reach: 0.2,
  breath: 1.2,
  dissipate: 1.0,
  /** Fin de la secuencia (el dragón ya ha salido de la pantalla). */
  total: 7.2,
  /** Daño base: 20 % de la vida máxima (confirmado por el usuario en la auditoría de consolidación). */
  baseFraction: 0.2,
  /** Multiplicador del daño base según la Llama (Ámbar 5 %, Ceniza 10 %, Cobalto 30 %, Jade 40 %). */
  multiplier: { amber: 0.05, ash: 0.1, cobalt: 0.3, jade: 0.4 } as Record<Flame, number>,
  immuneFlame: null,
} as const;

/** Instante (s desde la activación) en que la llamarada empieza a salir y en que alcanza el campo (daño). */
export const DRAGON_BREATH_AT = DRAGON.warn + DRAGON.flyIn + DRAGON.prepare + DRAGON.charge;
export const DRAGON_IMPACT_AT = DRAGON_BREATH_AT + DRAGON.reach;

/** Daño exacto del Aliento a una entidad (antes de aplicarlo): vida máxima × 0,20 × multiplicador de su Llama. */
export function dragonDamage(world: World, e: Entity): number {
  const flame = world.content.characters[e.defId]?.flame;
  if (!flame) return 0;
  return e.maxHp * DRAGON.baseFraction * DRAGON.multiplier[flame];
}

const SPECS: Record<MapEventKind, { total: number; immuneFlame: Flame | null }> = {
  frost: FROST,
  quake: QUAKE,
  fog: FOG,
  roots: ROOTS,
  dragon: DRAGON,
};

/** Crea el estado del evento de una arena. `seed` es la semilla de la partida. */
export function createMapEvent(kind: MapEventKind, seed: number, arena: { width: number; height: number }): MapEventState {
  const rng = new Rng((seed ^ 0x0c0ba170) >>> 0);
  return {
    kind,
    rng,
    nextAt: rng.range(MAP_EVENT_TIMER.minInterval, MAP_EVENT_TIMER.maxInterval),
    activations: 0,
    maxActivations: MAP_EVENT_TIMER.maxActivations,
    activeSince: null,
    center: { x: arena.width / 2, y: arena.height / 2 },
    waveRadius: 0,
    hit: new Set(),
    history: [],
  };
}

/** ¿Es inmune al evento? Se mira la Llama real del personaje. */
export function isImmuneTo(world: World, kind: MapEventKind, e: Entity): boolean {
  const flame = SPECS[kind].immuneFlame;
  return flame !== null && world.content.characters[e.defId]?.flame === flame;
}

export const isFrostImmune = (world: World, e: Entity): boolean => isImmuneTo(world, 'frost', e);

/** Tropa en el campo a la que puede afectar un evento: viva, ya desplegada y no inmune. */
function affectable(world: World, kind: MapEventKind, e: Entity): boolean {
  return e.kind === 'unit' && !e.dead && e.hp > 0 && e.deployTimer <= 0 && !isImmuneTo(world, kind, e);
}

/** Radio que cubre toda la arena desde el centro. */
function fullRadius(world: World, ev: MapEventState): number {
  const dx = Math.max(ev.center.x, world.arena.width - ev.center.x);
  const dy = Math.max(ev.center.y, world.arena.height - ev.center.y);
  return vlen(dx, dy) + 1;
}

/** ¿Empieza en este paso el instante `at` (s) de la secuencia? */
const startsNow = (world: World, t: number, at: number): boolean => t >= at - 1e-9 && t - world.dt < at - 1e-9;

/** Estados que duran un número exacto de pasos: cuenta atrás y aviso al terminar. */
function tickStates(world: World): void {
  for (const e of world.entities) {
    if (e.frozenTicks > 0) {
      e.frozenTicks -= 1;
      if (e.frozenTicks === 0) emit(world, { type: 'thawed', entityId: e.id });
    }
    if (e.rootedTicks > 0) {
      e.rootedTicks -= 1;
      if (e.rootedTicks === 0) emit(world, { type: 'released', entityId: e.id });
    }
    // Niebla: el daño de cada paso es una parte fija; el último paso aplica exactamente lo que falte.
    const tox = e.toxic;
    if (tox && !e.dead) {
      const dmg = tox.ticksLeft === 1 ? tox.left : Math.min(tox.left, tox.perTick);
      tox.left -= dmg;
      tox.ticksLeft -= 1;
      if (dmg > 0) dealDamage(world, e, dmg, { team: (1 - e.team) as 0 | 1, sourceId: null, dot: true, exact: true });
      if (tox.ticksLeft <= 0) e.toxic = null;
    }
  }
}

function runFrost(world: World, ev: MapEventState, t: number): void {
  const start = FROST.warn + FROST.charge;
  if (t < start || t > start + FROST.expand + world.dt * 0.5) return;
  // La onda crece de forma lineal y congela lo que alcanza (una sola vez por activación).
  const R = fullRadius(world, ev);
  ev.waveRadius = Math.min(R, (R * (t - start + world.dt)) / FROST.expand);
  const ticks = Math.round(FROST.freeze / world.dt);
  for (const e of world.entities) {
    if (ev.hit.has(e.id)) continue;
    if (vlen(e.pos.x - ev.center.x, e.pos.y - ev.center.y) > ev.waveRadius) continue;
    ev.hit.add(e.id);
    if (!affectable(world, 'frost', e) || e.frozenTicks > 0) continue;
    e.frozenTicks = ticks;
    emit(world, { type: 'frozen', entityId: e.id, ticks });
  }
}

function runQuake(world: World, ev: MapEventState, t: number): void {
  if (!startsNow(world, t, QUAKE.warn + QUAKE.charge)) return;
  emit(world, { type: 'mapImpact', kind: 'quake' });
  // Se calcula la vida de todas antes de aplicar nada: el daño de una no influye en otra.
  const victims = world.entities.filter((e) => affectable(world, 'quake', e) && !ev.hit.has(e.id));
  const amounts = victims.map((e) => e.hp * QUAKE.fraction);
  victims.forEach((e, i) => {
    ev.hit.add(e.id);
    dealDamage(world, e, amounts[i], { team: (1 - e.team) as 0 | 1, sourceId: null, exact: true });
  });
}

function runFog(world: World, ev: MapEventState, t: number): void {
  if (!startsNow(world, t, FOG.warn)) return;
  emit(world, { type: 'mapImpact', kind: 'fog' });
  const ticks = Math.round(FOG.duration / world.dt);
  for (const e of world.entities) {
    if (!affectable(world, 'fog', e) || ev.hit.has(e.id) || e.toxic) continue;
    ev.hit.add(e.id);
    const total = e.hp * FOG.fraction;
    e.toxic = { total, left: total, perTick: total / ticks, ticksLeft: ticks };
    emit(world, { type: 'poisoned', entityId: e.id, total });
  }
}

function runRoots(world: World, ev: MapEventState, t: number): void {
  if (!startsNow(world, t, ROOTS.warn + ROOTS.grow)) return;
  emit(world, { type: 'mapImpact', kind: 'roots' });
  const ticks = Math.round(ROOTS.duration / world.dt);
  for (const e of world.entities) {
    if (!affectable(world, 'roots', e) || ev.hit.has(e.id) || e.rootedTicks > 0) continue;
    ev.hit.add(e.id);
    e.rootedTicks = ticks;
    emit(world, { type: 'rooted', entityId: e.id, ticks });
  }
}

function runDragon(world: World, ev: MapEventState, t: number): void {
  if (!startsNow(world, t, DRAGON_IMPACT_AT)) return;
  emit(world, { type: 'mapImpact', kind: 'dragon' });
  // Las cantidades se calculan antes de aplicar nada: una muerte no cambia el daño de otra tropa.
  const victims = world.entities.filter((e) => affectable(world, 'dragon', e) && !ev.hit.has(e.id));
  const amounts = victims.map((e) => dragonDamage(world, e));
  victims.forEach((e, i) => {
    ev.hit.add(e.id);
    // Nunca más de lo que le queda: la vida no baja de cero.
    dealDamage(world, e, Math.min(amounts[i], e.hp + e.shield), { team: (1 - e.team) as 0 | 1, sourceId: null, exact: true });
  });
}

const RUN: Record<MapEventKind, (world: World, ev: MapEventState, t: number) => void> = {
  frost: runFrost,
  quake: runQuake,
  fog: runFog,
  roots: runRoots,
  dragon: runDragon,
};

/**
 * Se ejecuta una vez por paso, antes que el resto de sistemas de las tropas.
 * 1) Avanza los estados (congelación, raíces, niebla). 2) Arranca una activación si toca. 3) Aplica su regla.
 */
export function updateMapEvents(world: World): void {
  tickStates(world);
  const ev = world.mapEvent;
  if (!ev) return;

  if (ev.activeSince === null && ev.activations < ev.maxActivations && world.time >= ev.nextAt) {
    ev.activeSince = world.time;
    ev.activations += 1;
    ev.history.push(world.time);
    ev.waveRadius = 0;
    ev.hit.clear();
    ev.nextAt =
      ev.activations < ev.maxActivations ? world.time + ev.rng.range(MAP_EVENT_TIMER.minInterval, MAP_EVENT_TIMER.maxInterval) : Infinity;
    emit(world, { type: 'mapEvent', kind: ev.kind, activation: ev.activations });
  }
  if (ev.activeSince === null) return;

  const t = world.time - ev.activeSince;
  RUN[ev.kind](world, ev, t);
  if (t >= SPECS[ev.kind].total) {
    ev.activeSince = null;
    ev.waveRadius = 0;
  }
}

export const isFrozen = (e: Entity): boolean => e.frozenTicks > 0;
export const isRooted = (e: Entity): boolean => e.rootedTicks > 0;
