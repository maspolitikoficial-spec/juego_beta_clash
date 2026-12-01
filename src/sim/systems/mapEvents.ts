/**
 * Eventos ambientales de las arenas: fenómenos del propio escenario, no habilidades de nadie.
 *
 * Por ahora solo existe la CONGELACIÓN de la arena Cobalto (diseño oficial, ver docs/decisiones.md):
 *  - Se activa con un temporizador aleatorio: la primera vez entre 10 y 40 s después de empezar, y cada
 *    nueva activación entre 10 y 40 s después del inicio de la anterior. Máximo 4 por partida.
 *  - Secuencia de cada activación (segundos desde su inicio):
 *      0,0–0,5 Aviso · 0,5–1,0 Carga · 1,0–1,5 Expansión de la onda desde el centro del campo.
 *    La onda es lógica: su radio crece paso a paso y congela a cada tropa NO inmune en cuanto la alcanza.
 *  - Cada tropa alcanzada queda congelada exactamente 3 s (60 pasos): no se mueve, no ataca, no apunta, no
 *    usa habilidades y no se la puede empujar. Las tropas de Llama Cobalto son inmunes por completo.
 *  - Afecta a las tropas desplegadas de los dos jugadores (no a los faros ni a las que aún se invocan).
 *
 * Todo es determinista: el temporizador usa su propio generador sembrado desde la semilla de la partida, así
 * que activar el evento no cambia ninguna otra tirada aleatoria. Los efectos visuales solo leen este estado.
 */
import { Rng } from '../core/rng';
import { emit } from '../core/events';
import type { Entity, MapEventKind, MapEventState, World } from '../types';

export const FROST = {
  minInterval: 10,
  maxInterval: 40,
  maxActivations: 4,
  /** Duración de cada fase de la secuencia (s). */
  warn: 0.5,
  charge: 0.5,
  expand: 0.5,
  /** Congelación efectiva de cada tropa (s). */
  freeze: 3,
  /** Fin de la secuencia completa, con la recuperación visual (s desde el inicio). */
  total: 5,
  /** La Llama inmune. */
  immuneFlame: 'cobalt',
} as const;

/** Crea el estado del evento de una arena. `seed` es la semilla de la partida. */
export function createMapEvent(kind: MapEventKind, seed: number, arena: { width: number; height: number }): MapEventState {
  const rng = new Rng((seed ^ 0x0c0ba170) >>> 0);
  return {
    kind,
    rng,
    nextAt: rng.range(FROST.minInterval, FROST.maxInterval),
    activations: 0,
    maxActivations: FROST.maxActivations,
    activeSince: null,
    center: { x: arena.width / 2, y: arena.height / 2 },
    waveRadius: 0,
    hit: new Set(),
    history: [],
  };
}

/** ¿Es inmune a la congelación? Se mira la Llama real del personaje. */
export function isFrostImmune(world: World, e: Entity): boolean {
  return world.content.characters[e.defId]?.flame === FROST.immuneFlame;
}

/** Puede quedar congelada: tropa viva, ya desplegada, no inmune y no congelada ya. */
function canFreeze(world: World, e: Entity): boolean {
  return e.kind === 'unit' && !e.dead && e.hp > 0 && e.deployTimer <= 0 && e.frozenTicks <= 0 && !isFrostImmune(world, e);
}

/** Radio que cubre toda la arena desde el centro. */
function fullRadius(world: World, ev: MapEventState): number {
  const dx = Math.max(ev.center.x, world.arena.width - ev.center.x);
  const dy = Math.max(ev.center.y, world.arena.height - ev.center.y);
  return Math.hypot(dx, dy) + 1;
}

/**
 * Se ejecuta una vez por paso, antes que el resto de sistemas de las tropas.
 * 1) Descongela a quien ha cumplido su tiempo. 2) Arranca una activación si toca. 3) Avanza la onda.
 */
export function updateMapEvents(world: World): void {
  // 1) Cuenta atrás de la congelación (vale para cualquier evento que congele).
  for (const e of world.entities) {
    if (e.frozenTicks > 0) {
      e.frozenTicks -= 1;
      if (e.frozenTicks === 0) emit(world, { type: 'thawed', entityId: e.id });
    }
  }

  const ev = world.mapEvent;
  if (!ev || ev.kind !== 'frost') return;

  // 2) ¿Toca una activación nueva?
  if (ev.activeSince === null && ev.activations < ev.maxActivations && world.time >= ev.nextAt) {
    ev.activeSince = world.time;
    ev.activations += 1;
    ev.history.push(world.time);
    ev.waveRadius = 0;
    ev.hit.clear();
    ev.nextAt = ev.activations < ev.maxActivations ? world.time + ev.rng.range(FROST.minInterval, FROST.maxInterval) : Infinity;
    emit(world, { type: 'mapEvent', kind: 'frost', activation: ev.activations });
  }
  if (ev.activeSince === null) return;

  // 3) Expansión: la onda crece de forma lineal y congela lo que alcanza.
  const t = world.time - ev.activeSince;
  const start = FROST.warn + FROST.charge;
  if (t >= start && t <= start + FROST.expand + world.dt * 0.5) {
    const R = fullRadius(world, ev);
    ev.waveRadius = Math.min(R, (R * (t - start + world.dt)) / FROST.expand);
    const ticks = Math.round(FROST.freeze / world.dt);
    for (const e of world.entities) {
      if (ev.hit.has(e.id)) continue;
      if (Math.hypot(e.pos.x - ev.center.x, e.pos.y - ev.center.y) > ev.waveRadius) continue;
      ev.hit.add(e.id);
      if (!canFreeze(world, e)) continue;
      e.frozenTicks = ticks;
      emit(world, { type: 'frozen', entityId: e.id, ticks });
    }
  }
  if (t >= FROST.total) {
    ev.activeSince = null;
    ev.waveRadius = 0;
  }
}

export const isFrozen = (e: Entity): boolean => e.frozenTicks > 0;
