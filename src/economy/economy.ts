/**
 * Lógica del inventario y de las Ofrendas. Puro TypeScript (sin navegador): se puede probar y, más adelante,
 * ejecutar en un servidor. Todas las operaciones devuelven un estado nuevo; nunca modifican el recibido.
 *
 * Seguridad de las aperturas:
 *  - Cada Ofrenda del inventario tiene un identificador único y una semilla propia, fijados al recibirla. El
 *    resultado de abrirla depende solo de esa semilla: es siempre el mismo, la abra quien la abra.
 *  - Abrir una Ofrenda la quita del inventario y anota la apertura en el registro en la misma operación. Si se
 *    intenta abrir otra vez (doble clic, recarga, repetir la animación), ya no existe y no da nada.
 *  - La animación solo lee el registro de la apertura; no concede nada.
 */
import { Rng } from '../sim/core/rng';
import type { Flame, MatchResult } from '../sim/types';
import {
  CHALLENGES, COSMETICS, WIN_OFFERING_CHANCES, FULL_STORAGE_WIN_GOLD, OFFERING_DIAMOND_DROP, OFFERING_DIAMOND_PRICE, DIAMOND_PACKS, GOLD_PACKS, SPEEDUP_DIAMONDS_PER_HOUR, TROPHIES, ABANDON, DUPLICATE_COSMETIC_COMPENSATION, MATCH_GOLD, ELEMENTAL_AFFINITY_CHANCE, FLAMES, FRAGMENT_TO_GOLD, MAX_LEVEL, OFFERINGS,
  MISSIONS, MISSION_DIFFICULTIES, OFFERING_SLOTS, OFFERING_STORAGE_CAP, type Mission, type MissionDifficulty, ROUTE_REWARDS, ROUTE_XP_THRESHOLDS, openingTime, upgradeCost, type OfferingKind,
} from './config';

/** Guardianes del juego y su Llama (se toma de los datos de personajes). */
export type Roster = { id: string; flame: Flame }[];

export interface OfferingItem {
  uid: string;
  kind: OfferingKind;
  seed: number;
}

export type Reward =
  | { type: 'fragments'; guardian: string; amount: number; /** Parte convertida en oro por estar al nivel 15. */ convertedGold: number }
  | { type: 'gold'; amount: number }
  | { type: 'diamonds'; amount: number }
  | { type: 'essence'; flame: Flame; amount: number }
  | { type: 'relic'; flame: Flame }
  | { type: 'cosmetic'; id: string; duplicate: boolean; compensationGold: number; compensationPending: boolean };

export interface OpeningRecord {
  uid: string;
  kind: OfferingKind;
  rewards: Reward[];
}

export interface Economy {
  version: 1;
  gold: number;
  /** Diamantes: moneda de la tienda (packs) que compra Ofrendas y cambios de nombre. */
  diamonds: number;
  fragments: Record<string, number>;
  essences: Record<Flame, number>;
  relics: Record<Flame, number>;
  cosmetics: string[];
  /** Cosméticos repetidos cuya compensación aún no tiene cantidad definida. */
  pendingCompensations: number;
  /** Nivel de cada Guardián (1–15). */
  levels: Record<string, number>;
  /** Desafíos individuales superados: niveles de destino (2–15) por Guardián. */
  challenges: Record<string, number[]>;
  /** Veces que se ha usado (desplegado en partida) cada Guardián: cuenta para los desafíos. */
  uses: Record<string, number>;
  offerings: OfferingItem[];
  /** Aperturas ya hechas (las más recientes al final). */
  openings: OpeningRecord[];
  nextUid: number;
  /** Ruta de Velaria: experiencia propia, hitos reclamados y semilla (decide los Guardianes de los fragmentos). */
  routeXp: number;
  routeClaimed: number[];
  routeSeed: number;
  /** Las tres ranuras de apertura: Ofrenda dentro, cuándo empezó y cuándo termina (marcas de tiempo, ms). */
  slots: (OpeningSlot | null)[];
  /** Misiones: tropas desplegadas, victorias por dificultad y misiones ya reclamadas (ids). */
  missions: MissionState;
  /** Ofrenda de victoria que no cupo, a la espera de que el jugador elija: su oro o cambiarla por una del almacén. */
  pendingWin: PendingWin | null;
}

export interface PendingWin {
  kind: OfferingKind;
  seed: number;
  gold: number;
}

export interface MissionState {
  deploys: number;
  wins: Record<MissionDifficulty, number>;
  claimed: string[];
}

export interface OpeningSlot {
  item: OfferingItem;
  startedAt: number;
  endsAt: number;
}

const zeroFlames = (): Record<Flame, number> => ({ amber: 0, cobalt: 0, jade: 0, ash: 0 });

export function newEconomy(): Economy {
  return {
    version: 1, gold: 0, diamonds: 0, fragments: {}, essences: zeroFlames(), relics: zeroFlames(), cosmetics: [], pendingCompensations: 0,
    levels: {}, challenges: {}, uses: {}, offerings: [], openings: [], nextUid: 1,
    routeXp: 0, routeClaimed: [], routeSeed: 0,
    slots: Array.from({ length: OFFERING_SLOTS }, () => null),
    missions: { deploys: 0, wins: { aprendiz: 0, guardian: 0, maestro: 0 }, claimed: [] },
    pendingWin: null,
  };
}

const nonNeg = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), Number.MAX_SAFE_INTEGER) : 0);
/** Lista segura (un campo mal formado se ignora en vez de romper toda la carga). */
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const record = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
/** Tipo de Ofrenda real (no acepta propiedades heredadas como "toString"). */
const isKind = (k: unknown): k is OfferingKind => typeof k === 'string' && Object.hasOwn(OFFERINGS, k);

/**
 * Repara un estado leído del almacenamiento campo a campo: nada negativo ni enorme, niveles en 1–15, Ofrendas
 * válidas y sin repetir. Un campo mal formado se descarta SIN tirar el resto del inventario (auditoría de seguridad).
 * `now` (hora de confianza) acota el inicio de las aperturas: editar el guardado no las acorta ni las bloquea.
 */
export function sanitize(raw: unknown, now = Date.now()): Economy {
  const e = newEconomy();
  if (!raw || typeof raw !== 'object') return e;
  const r = raw as Record<string, unknown>;
  e.gold = nonNeg(r.gold);
  e.diamonds = nonNeg(r.diamonds);
  for (const [k, v] of Object.entries(record(r.fragments))) if (nonNeg(v)) e.fragments[k] = nonNeg(v);
  for (const f of FLAMES) {
    e.essences[f] = nonNeg(record(r.essences)[f]);
    e.relics[f] = nonNeg(record(r.relics)[f]);
  }
  e.cosmetics = [...new Set(list(r.cosmetics).filter((c): c is string => typeof c === 'string'))];
  e.pendingCompensations = nonNeg(r.pendingCompensations);
  for (const [k, v] of Object.entries(record(r.levels))) e.levels[k] = Math.max(1, Math.min(MAX_LEVEL, nonNeg(v) || 1));
  for (const [k, v] of Object.entries(record(r.uses))) if (nonNeg(v)) e.uses[k] = nonNeg(v);
  for (const [k, v] of Object.entries(record(r.challenges))) e.challenges[k] = [...new Set(list(v).filter((n): n is number => Number.isInteger(n) && (n as number) >= 2 && (n as number) <= MAX_LEVEL))];
  const seen = new Set<string>();
  for (const raw of list(r.offerings)) {
    const o = raw as Partial<OfferingItem> | null;
    if (!o || typeof o.uid !== 'string' || seen.has(o.uid) || !isKind(o.kind)) continue;
    seen.add(o.uid);
    e.offerings.push({ uid: o.uid, kind: o.kind, seed: Number(o.seed) >>> 0 });
  }
  e.openings = list(r.openings).slice(-50) as OpeningRecord[];
  e.nextUid = Math.max(nonNeg(r.nextUid), 1);
  e.routeXp = nonNeg(r.routeXp);
  // Hitos de la Ruta: solo el tramo continuo 1, 2, 3… (con huecos la Ruta quedaba bloqueada para siempre).
  const claimed = new Set(list(r.routeClaimed).filter((n): n is number => Number.isInteger(n)));
  for (let n = 1; n <= ROUTE_REWARDS.length && claimed.has(n); n++) e.routeClaimed.push(n);
  e.routeSeed = Number(r.routeSeed) >>> 0;
  const pw = record(r.pendingWin);
  if (isKind(pw.kind)) {
    const [a, b] = FULL_STORAGE_WIN_GOLD[pw.kind];
    e.pendingWin = { kind: pw.kind, seed: Number(pw.seed) >>> 0, gold: Math.max(a, Math.min(b, nonNeg(pw.gold))) };
  }
  const ms = record(r.missions);
  e.missions.deploys = nonNeg(ms.deploys);
  for (const d of MISSION_DIFFICULTIES) e.missions.wins[d] = nonNeg(record(ms.wins)[d]);
  const ids = new Set(MISSIONS.map((m) => m.id));
  e.missions.claimed = [...new Set(list(ms.claimed).filter((x): x is string => typeof x === 'string' && ids.has(x)))];
  // Ranuras: solo Ofrendas válidas y sin repetir con el almacén ni entre sí.
  const slots = list(r.slots);
  e.slots = Array.from({ length: OFFERING_SLOTS }, (_, i) => {
    const sl = slots[i] as Partial<OpeningSlot> | null | undefined;
    const it = sl?.item;
    if (!sl || !it || typeof it.uid !== 'string' || !isKind(it.kind) || seen.has(it.uid)) return null;
    seen.add(it.uid);
    let startedAt = Number(sl.startedAt);
    if (!Number.isFinite(startedAt)) startedAt = now;
    // La duración se recalcula siempre desde la configuración, y el inicio se acota a [now − duración, now]:
    // editar el guardado no acorta la apertura (como mucho la deja terminada) ni la bloquea para siempre.
    const dur = openingTime(it.kind);
    startedAt = Math.min(now, Math.max(now - dur, startedAt));
    return { item: { uid: it.uid, kind: it.kind, seed: Number(it.seed) >>> 0 }, startedAt, endsAt: startedAt + dur };
  });
  // Nunca se pierden Ofrendas al reparar: si el guardado tenía más de la cuenta, se conservan (no se añaden más).
  return e;
}

export const levelOf = (e: Economy, id: string): number => e.levels[id] ?? 1;

/** ¿Cabe otra Ofrenda en el almacén? (Las que se están abriendo no cuentan: ya están en una ranura.) */
export const storageFree = (e: Economy): number => Math.max(0, OFFERING_STORAGE_CAP - e.offerings.length);

/**
 * Añade una Ofrenda al almacén. Si está lleno no se añade nada y el estado no cambia: quien la conceda debe
 * comprobarlo antes (storageFree) y no consumir la recompensa que la daba. Nunca se borra nada automáticamente.
 */
export function grantOffering(e: Economy, kind: OfferingKind, seed: number): Economy {
  if (storageFree(e) <= 0) return e;
  const uid = `of-${e.nextUid}-${(seed >>> 0).toString(36)}`;
  return { ...e, offerings: [...e.offerings, { uid, kind, seed: seed >>> 0 }], nextUid: e.nextUid + 1 };
}

/**
 * Premio de victoria: la Ofrenda sorteada. Con el almacén lleno queda pendiente (`pendingWin`) con su oro calculado
 * (`FULL_STORAGE_WIN_GOLD`): el jugador elige `settleWinGold` (el oro) o `swapWinOffering` (cambiarla por una suya).
 */
export function grantWinOffering(e: Economy, kind: OfferingKind, seed: number): { eco: Economy; stored: boolean; bonusGold: number } {
  const base = settleWinGold(e);
  if (storageFree(base) > 0) return { eco: grantOffering(base, kind, seed), stored: true, bonusGold: 0 };
  const [a, b] = FULL_STORAGE_WIN_GOLD[kind];
  const bonusGold = a + Math.floor(new Rng((seed ^ 0x90d1d) >>> 0).next() * (b - a + 1));
  return { eco: { ...base, pendingWin: { kind, seed: seed >>> 0, gold: bonusGold } }, stored: false, bonusGold };
}

/** Elige el oro de la Ofrenda pendiente (también es lo que pasa si no se elige nada). */
export function settleWinGold(e: Economy): Economy {
  if (!e.pendingWin) return e;
  return { ...e, gold: Math.min(Number.MAX_SAFE_INTEGER, e.gold + e.pendingWin.gold), pendingWin: null };
}

/** Cambia la Ofrenda pendiente por una del almacén (`uid`): esa se elimina y entra la nueva. Sin oro. */
export function swapWinOffering(e: Economy, uid: string): Economy | null {
  const p = e.pendingWin;
  const i = e.offerings.findIndex((o) => o.uid === uid);
  if (!p || i < 0) return null;
  const offerings = e.offerings.filter((_, j) => j !== i);
  const newUid = `of-${e.nextUid}-${p.seed.toString(36)}`;
  return { ...e, offerings: [...offerings, { uid: newUid, kind: p.kind, seed: p.seed }], nextUid: e.nextUid + 1, pendingWin: null };
}

/** Tipo de Ofrenda que da una victoria, según `WIN_OFFERING_CHANCES` (la semilla decide; mismo resultado siempre). */
export function rollWinOffering(seed: number): OfferingKind {
  const r = new Rng((seed ^ 0x5eed0ff3) >>> 0).next();
  let acc = 0;
  for (const [kind, p] of WIN_OFFERING_CHANCES) {
    acc += p;
    if (r < acc) return kind;
  }
  return WIN_OFFERING_CHANCES[0][0];
}

/** Entero al azar dentro del rango, extremos incluidos. */
const roll = (rng: Rng, [a, b]: [number, number]): number => a + Math.floor(rng.next() * (b - a + 1));

/**
 * Calcula lo que contiene una Ofrenda (sin aplicarlo). Depende solo de su tipo, su semilla y los Guardianes.
 * Orden fijo de tiradas: Guardián, fragmentos, oro, esencia, reliquia, cosmético.
 */
export function rollOffering(kind: OfferingKind, seed: number, roster: Roster): { guardian: string; fragments: number; gold: number; essence: { flame: Flame; amount: number } | null; relic: Flame | null; cosmetic: string | null; diamonds: number; stacks: { guardian: string; amount: number }[] } {
  const def = OFFERINGS[kind];
  const rng = new Rng(seed ^ 0x0ffe41da);
  let guardian: string;
  if (def.flame) {
    const own = roster.filter((g) => g.flame === def.flame);
    const others = roster.filter((g) => g.flame !== def.flame);
    const pool = own.length && (rng.next() < ELEMENTAL_AFFINITY_CHANCE || !others.length) ? own : others;
    guardian = rng.pick(pool).id;
  } else {
    rng.next(); // misma cantidad de tiradas que las elementales
    guardian = rng.pick(roster).id;
  }
  const fragments = roll(rng, def.fragments);
  const gold = roll(rng, def.gold);
  // Tiradas independientes: se hacen todas aunque no salgan, para que el orden sea estable.
  const essenceHit = rng.next() < def.essence.chance;
  const essenceAmount = roll(rng, def.essence.amount);
  const essenceFlame = def.flame ?? rng.pick(FLAMES);
  const relicHit = rng.next() < def.relicChance;
  const relicFlame = rng.pick(FLAMES);
  const cosmeticHit = rng.next() < def.cosmetic.chance;
  const pool = COSMETICS.filter((c) => c.tier === def.cosmetic.tier && (!def.flame || !c.flame || c.flame === def.flame));
  const cosmeticId = pool.length ? rng.pick(pool).id : null;
  // Diamantes: tirada añadida AL FINAL para no cambiar lo que dan las Ofrendas ya guardadas.
  const dr = rng.next();
  let diamonds = 0;
  let acc = 0;
  for (const [amount, p] of OFFERING_DIAMOND_DROP[kind].chances) { acc += p; if (dr < acc) { diamonds = amount; break; } }
  // Varias cartas (Primordial: 3 Guardianes distintos). Tiradas añadidas al final: no cambian las anteriores.
  const stacks = [{ guardian, amount: fragments }];
  const types = Math.min(def.cardTypes ?? 1, roster.length);
  if (types > 1) {
    const pool = roster.map((g) => g.id).filter((id) => id !== guardian);
    for (let i = 1; i < types; i++) stacks.push({ guardian: pool.splice(Math.floor(rng.next() * pool.length), 1)[0], amount: 0 });
    const w = stacks.map(() => 1 + rng.next());
    const sum = w.reduce((a, b) => a + b, 0);
    for (let i = 1; i < stacks.length; i++) stacks[i].amount = Math.floor((fragments * w[i]) / sum);
    stacks[0].amount = fragments - stacks.slice(1).reduce((a, x) => a + x.amount, 0);
  }
  return {
    guardian, fragments, gold, diamonds, stacks,
    essence: essenceHit ? { flame: essenceFlame, amount: essenceAmount } : null,
    relic: relicHit ? relicFlame : null,
    cosmetic: cosmeticHit ? cosmeticId : null,
  };
}

export type OpenError = 'not_found';

/**
 * Abre una Ofrenda del inventario: la consume, aplica las recompensas y anota la apertura.
 * Devuelve el estado nuevo y el registro (lo único que necesita la animación).
 */
export function openOffering(e: Economy, uid: string, roster: Roster): { economy: Economy; opening: OpeningRecord } | { error: OpenError } {
  const item = e.offerings.find((o) => o.uid === uid);
  if (!item) return { error: 'not_found' };
  const r = rollOffering(item.kind, item.seed, roster);
  const next: Economy = {
    ...e,
    fragments: { ...e.fragments },
    essences: { ...e.essences },
    relics: { ...e.relics },
    cosmetics: [...e.cosmetics],
    // Solo la primera que coincida (si un guardado dañado repitiera un identificador, no se pierde la otra).
    offerings: e.offerings.filter((_, i) => i !== e.offerings.indexOf(item)),
  };
  const rewards: Reward[] = [];

  // Fragmentos: si el Guardián ya está al nivel 15, se convierten en oro (15 por fragmento).
  for (const st of r.stacks) {
    const maxed = levelOf(e, st.guardian) >= MAX_LEVEL;
    const convertedGold = maxed ? st.amount * FRAGMENT_TO_GOLD : 0;
    if (maxed) next.gold += convertedGold;
    else next.fragments[st.guardian] = (next.fragments[st.guardian] ?? 0) + st.amount;
    rewards.push({ type: 'fragments', guardian: st.guardian, amount: st.amount, convertedGold });
  }

  next.gold += r.gold;
  rewards.push({ type: 'gold', amount: r.gold });
  if (r.diamonds > 0) {
    next.diamonds = Math.min(Number.MAX_SAFE_INTEGER, next.diamonds + r.diamonds);
    rewards.push({ type: 'diamonds', amount: r.diamonds });
  }

  if (r.essence) {
    next.essences[r.essence.flame] += r.essence.amount;
    rewards.push({ type: 'essence', flame: r.essence.flame, amount: r.essence.amount });
  }
  if (r.relic) {
    next.relics[r.relic] += 1;
    rewards.push({ type: 'relic', flame: r.relic });
  }
  if (r.cosmetic) {
    const duplicate = next.cosmetics.includes(r.cosmetic);
    let compensationGold = 0;
    let compensationPending = false;
    if (!duplicate) next.cosmetics.push(r.cosmetic);
    else if (DUPLICATE_COSMETIC_COMPENSATION) {
      compensationGold = DUPLICATE_COSMETIC_COMPENSATION.gold;
      next.gold += compensationGold;
    } else {
      compensationPending = true;
      next.pendingCompensations += 1;
    }
    rewards.push({ type: 'cosmetic', id: r.cosmetic, duplicate, compensationGold, compensationPending });
  }

  const opening: OpeningRecord = { uid, kind: item.kind, rewards };
  next.openings = [...e.openings, opening].slice(-50);
  return { economy: next, opening };
}

// ---------- Mejoras ----------

export interface UpgradeCheck {
  ok: boolean;
  level: number;
  maxed: boolean;
  cost: { fragments: number; gold: number; essence: number } | null;
  missing: { fragments: number; gold: number; essence: number; challenge: boolean };
}

/** Progreso del desafío para subir a `target`: hecho, cuánto lleva y cuánto pide (null si no hay desafío definido). */
export function challengeProgress(e: Economy, id: string, target: number): { done: boolean; have: number; need: number } | null {
  const def = CHALLENGES[target];
  if (!def) return null;
  const have = e.uses[id] ?? 0;
  return { done: (e.challenges[id] ?? []).includes(target) || have >= def.count, have, need: def.count };
}

/** ¿Está superado el desafío del nivel `target`? (marcado a mano o cumplido por usos). Sin desafío definido: no. */
export const challengeDone = (e: Economy, id: string, target: number): boolean =>
  (e.challenges[id] ?? []).includes(target) || (challengeProgress(e, id, target)?.done ?? false);

/**
 * Nota de una partida (0–1) para el oro: media de vida conservada de tus faros, rapidez y daño hecho a los faros
 * rivales. `seconds` = duración real de la partida; `maxSeconds` = tiempo normal + prórroga.
 */
export function matchPerformance(result: MatchResult, seconds: number, maxSeconds: number): number {
  const kept = Math.max(0, Math.min(1, result.structureHealth[0]));
  const dealt = Math.max(0, Math.min(1, 1 - result.structureHealth[1]));
  const speed = Math.max(0, Math.min(1, 1 - seconds / maxSeconds));
  return (kept + speed + dealt) / 3;
}

/** Oro de la partida: victoria 20–40, derrota (o empate) 5–10, según la nota. */
export function matchGold(result: MatchResult, performance: number): number {
  const [lo, hi] = result.winner === 0 ? MATCH_GOLD.win : MATCH_GOLD.loss;
  return Math.round(lo + (hi - lo) * Math.max(0, Math.min(1, performance)));
}

/** Aplica lo ganado en una partida: oro y usos de cada Guardián desplegado. */
export function applyMatch(e: Economy, gold: number, uses: Record<string, number>): Economy {
  const next = { ...e, gold: Math.min(Number.MAX_SAFE_INTEGER, e.gold + Math.max(0, Math.round(gold))), uses: { ...e.uses } };
  for (const [id, n] of Object.entries(uses)) if (n > 0) next.uses[id] = (next.uses[id] ?? 0) + Math.floor(n);
  return next;
}

export function checkUpgrade(e: Economy, id: string, flame: Flame): UpgradeCheck {
  const level = levelOf(e, id);
  const cost = upgradeCost(level);
  if (!cost) return { ok: false, level, maxed: true, cost: null, missing: { fragments: 0, gold: 0, essence: 0, challenge: false } };
  const missing = {
    fragments: Math.max(0, cost.fragments - (e.fragments[id] ?? 0)),
    gold: Math.max(0, cost.gold - e.gold),
    essence: Math.max(0, cost.essence - e.essences[flame]),
    challenge: !challengeDone(e, id, level + 1),
  };
  const ok = !missing.fragments && !missing.gold && !missing.essence && !missing.challenge;
  return { ok, level, maxed: false, cost, missing };
}

/** Mejora un nivel pagando fragmentos, oro y esencia, con el desafío de ese nivel superado. */
export function upgradeGuardian(e: Economy, id: string, flame: Flame): Economy | null {
  const c = checkUpgrade(e, id, flame);
  if (!c.ok || !c.cost) return null;
  return {
    ...e,
    gold: e.gold - c.cost.gold,
    fragments: { ...e.fragments, [id]: (e.fragments[id] ?? 0) - c.cost.fragments },
    essences: { ...e.essences, [flame]: e.essences[flame] - c.cost.essence },
    levels: { ...e.levels, [id]: c.level + 1 },
  };
}

export type RelicError = 'no_relic' | 'maxed' | 'wrong_flame';

/** Usa una Reliquia: sube un nivel sin coste ni desafío. Solo en un Guardián de su Llama y sin pasar de 15. */
export function useRelic(e: Economy, id: string, guardianFlame: Flame, relicFlame: Flame): Economy | RelicError {
  if (guardianFlame !== relicFlame) return 'wrong_flame';
  if (e.relics[relicFlame] <= 0) return 'no_relic';
  const level = levelOf(e, id);
  if (level >= MAX_LEVEL) return 'maxed';
  return { ...e, relics: { ...e.relics, [relicFlame]: e.relics[relicFlame] - 1 }, levels: { ...e.levels, [id]: level + 1 } };
}

/** Marca superado el desafío individual para llegar a `level`. (El sistema de desafíos aún no existe.) */
export function completeChallenge(e: Economy, id: string, level: number): Economy {
  if (!Number.isInteger(level) || level < 2 || level > MAX_LEVEL) return e;
  const done = new Set(e.challenges[id] ?? []);
  done.add(level);
  return { ...e, challenges: { ...e.challenges, [id]: [...done].sort((a, b) => a - b) } };
}

// ---------- Ruta de Velaria ----------

export type RouteState = 'claimed' | 'claimable' | 'locked';

/** Hitos desbloqueados por la experiencia de Ruta (1–10). */
export const routeUnlocked = (e: Economy): number => Math.min(ROUTE_REWARDS.length, ROUTE_XP_THRESHOLDS.filter((t) => e.routeXp >= t).length);

export function routeState(e: Economy, level: number): RouteState {
  if (e.routeClaimed.includes(level)) return 'claimed';
  // Se reclaman en orden: solo el siguiente por reclamar y si ya está desbloqueado.
  return level === e.routeClaimed.length + 1 && level <= routeUnlocked(e) ? 'claimable' : 'locked';
}

/** Suma experiencia de Ruta (cada Vigilia). */
export const addRouteXp = (e: Economy, xp: number): Economy => ({ ...e, routeXp: e.routeXp + Math.max(0, Math.floor(xp)) });

/** Guardián de unos fragmentos de la Ruta: fijo para cada hito una vez fijada la semilla. */
export function routeGuardian(e: Economy, level: number, roster: Roster): string {
  const rng = new Rng((e.routeSeed ^ Math.imul(level, 0x9e3779b1)) >>> 0);
  return rng.pick(roster).id;
}

export type ClaimError = 'locked' | 'claimed' | 'storage_full';

/** Reclama un hito: entrega su recompensa por el sistema de inventario existente y lo marca. */
export function claimRoute(e: Economy, level: number, roster: Roster): { economy: Economy; reward: Reward | { type: 'offering'; kind: OfferingKind } } | { error: ClaimError } {
  const st = routeState(e, level);
  if (st !== 'claimable') return { error: st === 'claimed' ? 'claimed' : 'locked' };
  const r = ROUTE_REWARDS[level - 1];
  // Almacén lleno: no se reclama (la recompensa se queda esperando, no se pierde).
  if (r.type === 'offering' && storageFree(e) <= 0) return { error: 'storage_full' };
  let next: Economy = { ...e, routeClaimed: [...e.routeClaimed, level] };
  if (r.type === 'gold') {
    next.gold += r.amount;
    return { economy: next, reward: { type: 'gold', amount: r.amount } };
  }
  if (r.type === 'fragments') {
    const guardian = routeGuardian(e, level, roster);
    const maxed = levelOf(e, guardian) >= MAX_LEVEL;
    const convertedGold = maxed ? r.amount * FRAGMENT_TO_GOLD : 0;
    if (maxed) next.gold += convertedGold;
    else next.fragments = { ...next.fragments, [guardian]: (next.fragments[guardian] ?? 0) + r.amount };
    return { economy: next, reward: { type: 'fragments', guardian, amount: r.amount, convertedGold } };
  }
  next = grantOffering(next, r.kind, (e.routeSeed ^ Math.imul(level + 77, 0x85ebca6b)) >>> 0);
  return { economy: next, reward: { type: 'offering', kind: r.kind } };
}

// ---------- Ranuras de apertura ----------

export type SlotError = 'not_found' | 'no_slot' | 'busy' | 'not_ready' | 'empty';

/** Coloca a mano una Ofrenda del almacén en una ranura libre; su temporizador empieza en `now`. */
export function startOpening(e: Economy, uid: string, slot: number, now: number): Economy | SlotError {
  if (slot < 0 || slot >= OFFERING_SLOTS) return 'no_slot';
  if (e.slots[slot]) return 'busy';
  const item = e.offerings.find((o) => o.uid === uid);
  if (!item) return 'not_found';
  const slots = [...e.slots];
  slots[slot] = { item, startedAt: now, endsAt: now + openingTime(item.kind) };
  return { ...e, offerings: e.offerings.filter((o) => o.uid !== uid), slots };
}

export const slotRemaining = (s: OpeningSlot, now: number): number => Math.max(0, s.endsAt - now);
export const slotProgress = (s: OpeningSlot, now: number): number => Math.min(1, Math.max(0, (now - s.startedAt) / (s.endsAt - s.startedAt)));

/** Reclama una ranura terminada: calcula y aplica las recompensas y deja la ranura libre. No abre otra sola. */
export function claimSlot(e: Economy, slot: number, now: number, roster: Roster): { economy: Economy; opening: OpeningRecord } | { error: SlotError } {
  const sl = e.slots[slot];
  if (!sl) return { error: 'empty' };
  if (now < sl.endsAt) return { error: 'not_ready' };
  const slots = [...e.slots];
  slots[slot] = null;
  // Se reutiliza la apertura normal pasando la Ofrenda por el almacén (sin contar el límite).
  const r = openOffering({ ...e, slots, offerings: [...e.offerings, sl.item] }, sl.item.uid, roster);
  if ('error' in r) return { error: 'not_found' };
  return r;
}

/* ───────────── Misiones ───────────── */

/** Progreso de una misión (sin pasar del objetivo). */
export function missionProgress(e: Economy, m: Mission): number {
  const have = m.type === 'deploy' ? e.missions.deploys : e.missions.wins[m.difficulty];
  return Math.min(have, m.target);
}

export type MissionStatus = 'progress' | 'ready' | 'claimed';
export function missionStatus(e: Economy, m: Mission): MissionStatus {
  if (e.missions.claimed.includes(m.id)) return 'claimed';
  return missionProgress(e, m) >= m.target ? 'ready' : 'progress';
}

/** Suma lo hecho en una partida: tropas desplegadas y, si se ganó, una victoria en esa dificultad. */
export function recordMissionMatch(e: Economy, deploys: number, won: boolean, difficulty: MissionDifficulty): Economy {
  const wins = { ...e.missions.wins };
  if (won && Object.hasOwn(wins, difficulty)) wins[difficulty] = Math.min(Number.MAX_SAFE_INTEGER, wins[difficulty] + 1);
  const d = Math.min(Number.MAX_SAFE_INTEGER, e.missions.deploys + Math.max(0, Math.floor(deploys)));
  return { ...e, missions: { ...e.missions, deploys: d, wins } };
}

/** Reclama una misión cumplida: da su oro una sola vez. Devuelve un código de error si no se puede. */
export function claimMission(e: Economy, id: string): { economy: Economy; gold: number } | { error: 'unknown' | 'claimed' | 'not_done' } {
  const m = MISSIONS.find((x) => x.id === id);
  if (!m) return { error: 'unknown' };
  const st = missionStatus(e, m);
  if (st === 'claimed') return { error: 'claimed' };
  if (st !== 'ready') return { error: 'not_done' };
  return {
    economy: { ...e, gold: Math.min(Number.MAX_SAFE_INTEGER, e.gold + m.gold), missions: { ...e.missions, claimed: [...e.missions.claimed, m.id] } },
    gold: m.gold,
  };
}

/* ───────────── Diamantes y tienda ───────────── */

/** Compra de un pack de diamantes (la tienda de la beta no cobra: ver ui/screens.ts). */
export function buyDiamondPack(e: Economy, packId: string): Economy | null {
  const pack = DIAMOND_PACKS.find((p) => p.id === packId);
  if (!pack) return null;
  return { ...e, diamonds: Math.min(Number.MAX_SAFE_INTEGER, e.diamonds + pack.diamonds) };
}

/** Compra una Ofrenda con diamantes. Falla si no alcanzan o si el almacén está lleno (no se cobra nada). */
export function buyOffering(e: Economy, kind: OfferingKind, seed: number): Economy | 'no_diamonds' | 'storage_full' {
  const price = OFFERING_DIAMOND_PRICE[kind];
  if (e.diamonds < price) return 'no_diamonds';
  if (storageFree(e) <= 0) return 'storage_full';
  return grantOffering({ ...e, diamonds: e.diamonds - price }, kind, seed);
}

/** Gasta diamantes (p. ej. cambio de nombre). null si no alcanzan. */
export function spendDiamonds(e: Economy, amount: number): Economy | null {
  if (amount < 0 || e.diamonds < amount) return null;
  return { ...e, diamonds: e.diamonds - amount };
}

/* ───────────── Trofeos ───────────── */

/**
 * Actuación para los trofeos (0–1): media de rapidez (ganar o perder pronto/tarde), faros rivales apagados (de 3)
 * y vida conservada de tus faros (el daño que te han hecho). `seconds` = duración; `maxSeconds` = tiempo + prórroga.
 */
export function trophyPerformance(result: MatchResult, seconds: number, maxSeconds: number): number {
  const speed = Math.max(0, Math.min(1, 1 - seconds / maxSeconds));
  const towers = Math.max(0, Math.min(1, result.score[0] / 3));
  const kept = Math.max(0, Math.min(1, result.structureHealth[0]));
  return (speed + towers + kept) / 3;
}

/** Cambio de trofeos: victoria +20…+30, derrota −25…−15 (mejor actuación, menos pérdida), empate 0. */
export function trophyDelta(result: MatchResult, performance: number): number {
  const p = Math.max(0, Math.min(1, performance));
  if (result.winner === 0) return Math.round(TROPHIES.win[0] + (TROPHIES.win[1] - TROPHIES.win[0]) * p);
  if (result.winner === 1) return -Math.round(TROPHIES.loss[1] - (TROPHIES.loss[1] - TROPHIES.loss[0]) * p);
  return 0;
}

/** Compra oro con diamantes. */
export function buyGold(e: Economy, packId: string): Economy | 'no_diamonds' | null {
  const p = GOLD_PACKS.find((x) => x.id === packId);
  if (!p) return null;
  if (e.diamonds < p.diamonds) return 'no_diamonds';
  return { ...e, diamonds: e.diamonds - p.diamonds, gold: Math.min(Number.MAX_SAFE_INTEGER, e.gold + p.gold) };
}

/** Diamantes para terminar ya una apertura: 10 por hora restante, proporcional (redondeo hacia arriba, mínimo 1). */
export function speedUpCost(remainingMs: number): number {
  if (remainingMs <= 0) return 0;
  return Math.max(1, Math.ceil((remainingMs / 3_600_000) * SPEEDUP_DIAMONDS_PER_HOUR));
}

/** Termina ya la apertura de un altar pagando todo el tiempo que le queda. */
export function finishSlotWithDiamonds(e: Economy, slot: number, now: number): Economy | 'not_busy' | 'no_diamonds' {
  const sl = e.slots[slot];
  if (!sl || sl.endsAt <= now) return 'not_busy';
  const cost = speedUpCost(sl.endsAt - now);
  if (e.diamonds < cost) return 'no_diamonds';
  const dur = sl.endsAt - sl.startedAt;
  return { ...e, diamonds: e.diamonds - cost, slots: e.slots.map((x, i) => (i === slot && x ? { ...x, startedAt: now - dur, endsAt: now } : x)) };
}

/** Trofeos que se pierden al abandonar tras `seconds` de partida (0 antes de 30 s; luego 5 → 20 hasta el final). */
export function abandonPenalty(seconds: number, maxSeconds: number): number {
  if (seconds < ABANDON.freeSeconds) return 0;
  const k = Math.max(0, Math.min(1, (seconds - ABANDON.freeSeconds) / Math.max(1, maxSeconds - ABANDON.freeSeconds)));
  return Math.round(ABANDON.trophies[0] + (ABANDON.trophies[1] - ABANDON.trophies[0]) * k);
}
