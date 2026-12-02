/**
 * Base del emparejamiento (sin servidor todavía: este módulo es lo que ejecutará el servidor de cola).
 *
 * Partidas públicas: distancia ponderada entre jugadores (habilidad, poder del mazo, nivel de cuenta, experiencia)
 * con límites duros que se amplían con la espera. Ranked: habilidad, puntos y división; el poder no cuenta porque
 * los niveles se normalizan. Las dos modalidades usan ratings y puntos separados.
 */
import { expectedScore, type Rating } from './glicko2';
import {
  DIVISIONS_PER_TIER, DIVISION_POINTS, RANKED_CONVERGENCE, RANKED_POINTS, LEVEL_POWER_PER_LEVEL, PUBLIC_SEARCH, PUBLIC_WEIGHTS, RANKED_SEARCH, RANKED_TIERS, REGION_PING,
  type Region,
} from './config';

export interface CardInDeck {
  id: string;
  /** Nivel real (1–15). */
  level: number;
  /** Valor base de la carta a nivel 1 (de sus estadísticas: ver cardBaseValue). */
  base: number;
}

export interface Player {
  id: string;
  region: Region;
  /** Ping medido a cada región (ms); si falta, se estima con REGION_PING. */
  ping?: Partial<Record<Region, number>>;
  accountLevel: number;
  gamesPlayed: number;
  /** Ratings independientes. */
  publicRating: Rating;
  rankedRating: Rating;
  /** Mejor rating público alcanzado (contra derrotas a propósito). */
  publicPeak: number;
  /** Puntos de Ranked (0 en adelante). */
  rankedPoints: number;
  /** Mazo equipado (solo cuenta este, no toda la colección). */
  deck: CardInDeck[];
  /** Poder de los últimos mazos usados (contra cambiar a un mazo flojo para buscar rivales fáciles). */
  recentPower: number[];
  /** Momento en que entró en la cola (s). */
  queuedAt: number;
}

/**
 * Valor base de una carta a partir de sus estadísticas: vida efectiva y daño por segundo combinados por Lumbre,
 * como hace el simulador de equilibrio. Sirve para comparar mazos, no para el combate.
 */
export function cardBaseValue(stats: { hp: number; damage: number; attackInterval: number }, count: number, cost: number): number {
  const ehp = stats.hp * count;
  const dps = (stats.damage / stats.attackInterval) * count;
  return Math.sqrt(ehp * dps * 10) / Math.max(1, cost);
}

const levelFactor = (lv: number): number => 1 + LEVEL_POWER_PER_LEVEL * (Math.max(1, Math.min(15, lv)) - 1);

/**
 * Poder del mazo equipado: media del valor de cada carta con su nivel real, en % de ese mismo mazo a nivel 1
 * (100 = todo a nivel 1). Una carta muy por encima de las demás pesa un poco más (el poder de una carta "punta"
 * decide partidas): media cuadrática.
 */
export function deckPower(deck: CardInDeck[]): number {
  if (!deck.length) return 100;
  const rel = deck.map((c) => levelFactor(c.level));
  const quad = Math.sqrt(rel.reduce((s, r) => s + r * r, 0) / rel.length);
  return quad * 100;
}

/** Poder con el que se empareja: el mayor entre el mazo actual y la media de los últimos (anti "mazo trampa"). */
export function matchPower(p: Player): number {
  const now = deckPower(p.deck);
  if (!p.recentPower.length) return now;
  const avg = p.recentPower.reduce((s, v) => s + v, 0) / p.recentPower.length;
  return Math.max(now, avg);
}

/**
 * Mejor rating público alcanzado: solo cuenta cuando el rating ya es fiable (RD bajo). Si contaran los vaivenes de
 * las primeras partidas, el suelo anti-derrotas dejaría a muchos jugadores emparejados por encima de su nivel.
 */
export const recordPeak = (peak: number, r: Rating): number => (r.rd <= 90 ? Math.max(peak, r.rating) : peak);

/** Rating público con el que se empareja: no baja más de 200 por debajo del mejor alcanzado (anti derrotas a propósito). */
export const matchSkill = (p: Player): number => (p.publicPeak > 0 ? Math.max(p.publicRating.rating, p.publicPeak - 200) : p.publicRating.rating);

export function pingBetween(a: Player, b: Player): number {
  // El servidor se elige en la región que minimiza el peor de los dos pings.
  let best = Infinity;
  for (const r of Object.keys(REGION_PING) as Region[]) {
    const pa = a.ping?.[r] ?? REGION_PING[a.region][r];
    const pb = b.ping?.[r] ?? REGION_PING[b.region][r];
    best = Math.min(best, Math.max(pa, pb));
  }
  return best;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));

/** Límites vigentes para quien lleva `waited` segundos en la cola. */
export function publicLimits(waited: number) {
  const k = waited / PUBLIC_SEARCH.widenSeconds;
  return {
    power: lerp(PUBLIC_SEARCH.powerGapStart, PUBLIC_SEARCH.powerGapMax, k),
    skill: lerp(PUBLIC_SEARCH.skillGapStart, PUBLIC_SEARCH.skillGapMax, k),
    ping: lerp(PUBLIC_SEARCH.pingStart, PUBLIC_SEARCH.pingMax, k),
  };
}

/** Distancia pública entre dos jugadores (0 = idénticos) o Infinity si incumple algún límite de cualquiera de los dos. */
export function publicDistance(a: Player, b: Player, now: number): number {
  const la = publicLimits(now - a.queuedAt);
  const lb = publicLimits(now - b.queuedAt);
  // Cada jugador solo acepta lo que su propia espera le permite: se usa el límite más estricto de los dos.
  const lim = { power: Math.min(la.power, lb.power), skill: Math.min(la.skill, lb.skill), ping: Math.min(la.ping, lb.ping) };
  const dPow = Math.abs(matchPower(a) - matchPower(b));
  const dSkill = Math.abs(matchSkill(a) - matchSkill(b));
  const ping = pingBetween(a, b);
  if (dPow > lim.power || dSkill > lim.skill || ping > lim.ping) return Infinity;
  const sigma = Math.hypot(a.publicRating.rd, b.publicRating.rd);
  const w = PUBLIC_WEIGHTS;
  return (
    w.skill * (dSkill / Math.max(100, sigma)) +
    w.power * (dPow / PUBLIC_SEARCH.powerGapMax) +
    w.account * (Math.abs(a.accountLevel - b.accountLevel) / 10) +
    w.experience * Math.abs(Math.log1p(a.gamesPlayed) - Math.log1p(b.gamesPlayed)) / 3 +
    // Desempate suave por ping: a igualdad, mejor conexión.
    0.05 * (ping / PUBLIC_SEARCH.pingMax)
  );
}

// ---------- Ranked ----------

export function rankedTier(points: number): { tier: number; division: number; name: string; level: number } {
  const per = DIVISION_POINTS * DIVISIONS_PER_TIER;
  const tier = Math.min(RANKED_TIERS.length - 1, Math.floor(Math.max(0, points) / per));
  const division = tier === RANKED_TIERS.length - 1 ? 1 : DIVISIONS_PER_TIER - Math.floor((Math.max(0, points) % per) / DIVISION_POINTS);
  return { tier, division, name: RANKED_TIERS[tier].name, level: RANKED_TIERS[tier].level };
}

/**
 * Nivel competitivo normalizado de todas las cartas en una partida Ranked: depende solo del rango Ranked.
 * Los niveles reales, fragmentos y materiales no se tocan: es una copia para esa partida.
 */
export function normalizedDeck(deck: CardInDeck[], rankedPoints: number): CardInDeck[] {
  const level = rankedTier(rankedPoints).level;
  return deck.map((c) => ({ ...c, level }));
}

const divisionIndex = (points: number): number => Math.floor(Math.max(0, points) / DIVISION_POINTS);

export function rankedLimits(waited: number) {
  const k = waited / RANKED_SEARCH.widenSeconds;
  return { skill: lerp(RANKED_SEARCH.skillGapStart, RANKED_SEARCH.skillGapMax, k), ping: lerp(RANKED_SEARCH.pingStart, RANKED_SEARCH.pingMax, k) };
}

export function rankedDistance(a: Player, b: Player, now: number): number {
  const la = rankedLimits(now - a.queuedAt);
  const lb = rankedLimits(now - b.queuedAt);
  const dSkill = Math.abs(a.rankedRating.rating - b.rankedRating.rating);
  const dDiv = Math.abs(divisionIndex(a.rankedPoints) - divisionIndex(b.rankedPoints));
  const ping = pingBetween(a, b);
  if (dSkill > Math.min(la.skill, lb.skill) || dDiv > RANKED_SEARCH.divisionGapMax || ping > Math.min(la.ping, lb.ping)) return Infinity;
  // Igualdad = probabilidad de victoria cerca del 50 %; la división desempata; el ping, lo último.
  const p = expectedScore(a.rankedRating, b.rankedRating);
  return Math.abs(p - 0.5) * 2 + 0.15 * dDiv + 0.05 * (ping / RANKED_SEARCH.pingMax);
}

/**
 * Cambio de puntos Ranked: más si ganas a alguien mejor, menos si eras el favorito; además los puntos se acercan
 * poco a poco a los que corresponden a tu habilidad medida (rating oculto), para que el rango refleje cómo juegas.
 */
export function rankedPointsDelta(me: Rating, opp: Rating, won: boolean, myPoints = 0): number {
  const { base, min, max } = RANKED_POINTS;
  const p = expectedScore(me, opp);
  const raw = won ? base * 2 * (1 - p) : -base * 2 * p;
  const sized = Math.sign(raw) * Math.min(max, Math.max(min, Math.abs(raw)));
  const target = Math.max(0, (me.rating - RANKED_CONVERGENCE.zeroAt) * RANKED_CONVERGENCE.perRating);
  const pull = (target - myPoints) * RANKED_CONVERGENCE.pull;
  // La corrección nunca convierte una victoria en pérdida ni una derrota en ganancia.
  const total = won ? Math.max(min, sized + pull) : Math.min(-1, sized + pull);
  return Math.round(Math.max(-max * 1.5, Math.min(max * 1.5, total)));
}

// ---------- Cola ----------

/**
 * Empareja la cola: busca los pares con menor distancia válida (voraz, empezando por quien más espera, que es
 * quien tiene los límites más amplios). Devuelve los pares y deja en la cola a los que no tienen rival aún.
 */
export function matchQueue(queue: Player[], now: number, mode: 'public' | 'ranked'): { pairs: [Player, Player][]; waiting: Player[] } {
  const dist = mode === 'public' ? publicDistance : rankedDistance;
  const left = [...queue].sort((a, b) => a.queuedAt - b.queuedAt);
  const pairs: [Player, Player][] = [];
  const used = new Set<string>();
  for (const p of left) {
    if (used.has(p.id)) continue;
    let best: Player | null = null;
    let bestD = Infinity;
    for (const q of left) {
      if (q === p || used.has(q.id)) continue;
      const d = dist(p, q, now);
      if (d < bestD) {
        bestD = d;
        best = q;
      }
    }
    if (best) {
      used.add(p.id);
      used.add(best.id);
      pairs.push([p, best]);
    }
  }
  return { pairs, waiting: left.filter((p) => !used.has(p.id)) };
}
