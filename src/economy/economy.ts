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
import type { Flame } from '../sim/types';
import {
  COSMETICS, DUPLICATE_COSMETIC_COMPENSATION, ELEMENTAL_AFFINITY_CHANCE, FLAMES, FRAGMENT_TO_GOLD, MAX_LEVEL, OFFERINGS,
  ROUTE_REWARDS, ROUTE_XP_PER_LEVEL, upgradeCost, type OfferingKind,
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
  offerings: OfferingItem[];
  /** Aperturas ya hechas (las más recientes al final). */
  openings: OpeningRecord[];
  nextUid: number;
  /** Ruta de Velaria: experiencia propia, hitos reclamados y semilla (decide los Guardianes de los fragmentos). */
  routeXp: number;
  routeClaimed: number[];
  routeSeed: number;
}

const zeroFlames = (): Record<Flame, number> => ({ amber: 0, cobalt: 0, jade: 0, ash: 0 });

export function newEconomy(): Economy {
  return {
    version: 1, gold: 0, fragments: {}, essences: zeroFlames(), relics: zeroFlames(), cosmetics: [], pendingCompensations: 0,
    levels: {}, challenges: {}, offerings: [], openings: [], nextUid: 1,
    routeXp: 0, routeClaimed: [], routeSeed: 0,
  };
}

const nonNeg = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

/** Repara un estado leído del almacenamiento: nada negativo, niveles en 1–15, Ofrendas válidas y sin repetir. */
export function sanitize(raw: unknown): Economy {
  const e = newEconomy();
  if (!raw || typeof raw !== 'object') return e;
  const r = raw as Partial<Economy>;
  e.gold = nonNeg(r.gold);
  for (const [k, v] of Object.entries(r.fragments ?? {})) if (nonNeg(v)) e.fragments[k] = nonNeg(v);
  for (const f of FLAMES) {
    e.essences[f] = nonNeg(r.essences?.[f]);
    e.relics[f] = nonNeg(r.relics?.[f]);
  }
  e.cosmetics = [...new Set((r.cosmetics ?? []).filter((c) => typeof c === 'string'))];
  e.pendingCompensations = nonNeg(r.pendingCompensations);
  for (const [k, v] of Object.entries(r.levels ?? {})) e.levels[k] = Math.max(1, Math.min(MAX_LEVEL, nonNeg(v) || 1));
  for (const [k, v] of Object.entries(r.challenges ?? {})) e.challenges[k] = [...new Set((v ?? []).filter((n) => Number.isInteger(n) && n >= 2 && n <= MAX_LEVEL))];
  const seen = new Set<string>();
  for (const o of r.offerings ?? []) {
    if (!o || typeof o.uid !== 'string' || seen.has(o.uid) || !(o.kind in OFFERINGS)) continue;
    seen.add(o.uid);
    e.offerings.push({ uid: o.uid, kind: o.kind, seed: Number(o.seed) >>> 0 });
  }
  e.openings = Array.isArray(r.openings) ? r.openings.slice(-50) : [];
  e.nextUid = Math.max(nonNeg(r.nextUid), 1);
  e.routeXp = nonNeg(r.routeXp);
  e.routeClaimed = [...new Set((r.routeClaimed ?? []).filter((n) => Number.isInteger(n) && n >= 1 && n <= ROUTE_REWARDS.length))].sort((a, b) => a - b);
  e.routeSeed = Number(r.routeSeed) >>> 0;
  return e;
}

export const levelOf = (e: Economy, id: string): number => e.levels[id] ?? 1;

/** Añade una Ofrenda al inventario. `seed` decide de antemano lo que contiene. */
export function grantOffering(e: Economy, kind: OfferingKind, seed: number): Economy {
  const uid = `of-${e.nextUid}-${(seed >>> 0).toString(36)}`;
  return { ...e, offerings: [...e.offerings, { uid, kind, seed: seed >>> 0 }], nextUid: e.nextUid + 1 };
}

/** Entero al azar dentro del rango, extremos incluidos. */
const roll = (rng: Rng, [a, b]: [number, number]): number => a + Math.floor(rng.next() * (b - a + 1));

/**
 * Calcula lo que contiene una Ofrenda (sin aplicarlo). Depende solo de su tipo, su semilla y los Guardianes.
 * Orden fijo de tiradas: Guardián, fragmentos, oro, esencia, reliquia, cosmético.
 */
export function rollOffering(kind: OfferingKind, seed: number, roster: Roster): { guardian: string; fragments: number; gold: number; essence: { flame: Flame; amount: number } | null; relic: Flame | null; cosmetic: string | null } {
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
  return {
    guardian, fragments, gold,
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
    offerings: e.offerings.filter((o) => o.uid !== uid),
  };
  const rewards: Reward[] = [];

  // Fragmentos: si el Guardián ya está al nivel 15, se convierten en oro (15 por fragmento).
  const maxed = levelOf(e, r.guardian) >= MAX_LEVEL;
  const convertedGold = maxed ? r.fragments * FRAGMENT_TO_GOLD : 0;
  if (maxed) next.gold += convertedGold;
  else next.fragments[r.guardian] = (next.fragments[r.guardian] ?? 0) + r.fragments;
  rewards.push({ type: 'fragments', guardian: r.guardian, amount: r.fragments, convertedGold });

  next.gold += r.gold;
  rewards.push({ type: 'gold', amount: r.gold });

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

export function checkUpgrade(e: Economy, id: string, flame: Flame): UpgradeCheck {
  const level = levelOf(e, id);
  const cost = upgradeCost(level);
  if (!cost) return { ok: false, level, maxed: true, cost: null, missing: { fragments: 0, gold: 0, essence: 0, challenge: false } };
  const missing = {
    fragments: Math.max(0, cost.fragments - (e.fragments[id] ?? 0)),
    gold: Math.max(0, cost.gold - e.gold),
    essence: Math.max(0, cost.essence - e.essences[flame]),
    challenge: !(e.challenges[id] ?? []).includes(level + 1),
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
export const routeUnlocked = (e: Economy): number => Math.min(ROUTE_REWARDS.length, Math.floor(e.routeXp / ROUTE_XP_PER_LEVEL));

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

export type ClaimError = 'locked' | 'claimed';

/** Reclama un hito: entrega su recompensa por el sistema de inventario existente y lo marca. */
export function claimRoute(e: Economy, level: number, roster: Roster): { economy: Economy; reward: Reward | { type: 'offering'; kind: OfferingKind } } | { error: ClaimError } {
  const st = routeState(e, level);
  if (st !== 'claimable') return { error: st === 'claimed' ? 'claimed' : 'locked' };
  const r = ROUTE_REWARDS[level - 1];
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
