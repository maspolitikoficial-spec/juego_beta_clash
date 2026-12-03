/**
 * Perfil local del jugador: nombre, experiencia y estadísticas reales de sus partidas.
 * Se guarda en el navegador. Cuando exista servidor, este módulo será el punto de sincronización.
 *
 * Progresión sin ventajas de pago: la experiencia sube el Nivel de Guardafaros (cosmético y desbloqueos de modos),
 * nunca las estadísticas de combate.
 */
import type { MatchResult } from '../../sim';

export const GAME_VERSION = '0.1';

export interface Profile {
  name: string;
  xp: number;
  matches: number;
  wins: number;
  losses: number;
  draws: number;
  /** Faros rivales apagados en total. */
  faros: number;
  /** Última versión cuyas novedades ha visto. */
  seenVersion: string;
  /** Trofeos: +20…30 por victoria y −15…25 por derrota según la actuación (nunca bajan de 0). */
  trophies: number;
  /** Segundos jugados dentro de partidas (solo el tiempo de combate). */
  playSeconds: number;
  /** Tropas enemigas eliminadas. */
  kills: number;
  /** Tropas propias que te han eliminado. */
  unitsLost: number;
  /** Derrotas en partidas clasificatorias (Ranked, aún no existe: siempre 0). */
  rankedLosses: number;
  /** Último cambio de nombre (marca de tiempo, ms); 0 = nunca. */
  nameChangedAt: number;
}

const KEY = 'velaria.profile';

const DEFAULT: Profile = {
  name: 'Guardafaros', xp: 0, matches: 0, wins: 0, losses: 0, draws: 0, faros: 0, seenVersion: '',
  trophies: 0, playSeconds: 0, kills: 0, unitsLost: 0, rankedLosses: 0, nameChangedAt: 0,
};

const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), Number.MAX_SAFE_INTEGER) : 0);

/** Carga el perfil campo a campo: nada negativo, ni texto donde va un número (un guardado dañado no rompe nada). */
export function loadProfile(): Profile {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
    const p: Profile = { ...DEFAULT };
    for (const k of ['xp', 'matches', 'wins', 'losses', 'draws', 'faros', 'trophies', 'playSeconds', 'kills', 'unitsLost', 'rankedLosses', 'nameChangedAt'] as const) p[k] = count(raw[k]);
    p.name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.slice(0, 16) : DEFAULT.name;
    p.seenVersion = typeof raw.seenVersion === 'string' ? raw.seenVersion : '';
    return p;
  } catch {
    return { ...DEFAULT };
  }
}

/** Seis meses entre cambios de nombre gratuitos (decisión del usuario). */
export const NAME_FREE_MS = 182 * 24 * 3600 * 1000;
/** ¿El próximo cambio de nombre es gratis? (el primero siempre lo es). */
export function nameChangeFree(p: Profile, now: number): boolean {
  return !p.nameChangedAt || now - p.nameChangedAt >= NAME_FREE_MS;
}
export const nextFreeNameChange = (p: Profile): number => p.nameChangedAt + NAME_FREE_MS;
export function renameProfile(p: Profile, name: string, now: number): Profile {
  const next = { ...p, name: name.trim().slice(0, 16) || p.name, nameChangedAt: now };
  saveProfile(next);
  return next;
}

export function saveProfile(p: Profile): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* sin almacenamiento: el progreso dura lo que la sesión */
  }
}

export function resetProfile(): Profile {
  const fresh = { ...DEFAULT };
  saveProfile(fresh);
  return fresh;
}

/** Experiencia necesaria para pasar del nivel n al n+1: cada nivel cuesta el doble que el anterior (decisión del
 * usuario): 200, 400, 800, 1.600… */
export const xpForLevel = (n: number): number => 200 * 2 ** Math.min(40, Math.max(0, n - 1));

export function levelInfo(xp: number): { level: number; into: number; needed: number } {
  let level = 1;
  let rest = xp;
  while (rest >= xpForLevel(level)) {
    rest -= xpForLevel(level);
    level++;
  }
  return { level, into: rest, needed: xpForLevel(level) };
}

/**
 * Experiencia de RUTA de una partida (su ritmo lo aprobó el usuario): 100 victoria · 60 empate · 40 derrota · +20 por
 * faro apagado (máximo 3).
 */
export function matchXp(result: MatchResult): number {
  const base = result.winner === 0 ? 100 : result.winner === -1 ? 60 : 40;
  return base + Math.min(3, result.score[0]) * 20;
}

/** Experiencia de CUENTA de una partida: la mitad que la de Ruta (el usuario la redujo un 50 %): 50 · 30 · 20 · +10. */
export const accountXp = (result: MatchResult): number => Math.round(matchXp(result) / 2);

export interface MatchExtras {
  /** Duración de la partida en segundos. */
  seconds?: number;
  kills?: number;
  unitsLost?: number;
  /** Cambio de trofeos (puede ser negativo). */
  trophies?: number;
}

export function recordMatch(p: Profile, result: MatchResult, extra: MatchExtras = {}): { profile: Profile; xp: number; routeXp: number; levelUp: boolean } {
  const xp = accountXp(result);
  const before = levelInfo(p.xp).level;
  const next: Profile = {
    ...p,
    xp: p.xp + xp,
    matches: p.matches + 1,
    wins: p.wins + (result.winner === 0 ? 1 : 0),
    losses: p.losses + (result.winner === 1 ? 1 : 0),
    draws: p.draws + (result.winner === -1 ? 1 : 0),
    faros: p.faros + Math.min(3, result.score[0]),
    trophies: Math.max(0, p.trophies + Math.round(extra.trophies ?? 0)),
    playSeconds: p.playSeconds + Math.max(0, Math.round(extra.seconds ?? 0)),
    kills: p.kills + Math.max(0, extra.kills ?? 0),
    unitsLost: p.unitsLost + Math.max(0, extra.unitsLost ?? 0),
  };
  saveProfile(next);
  return { profile: next, xp, routeXp: matchXp(result), levelUp: levelInfo(next.xp).level > before };
}

/** Hitos de faros apagados (siguiente objetivo). */
export function nextMilestone(faros: number): number {
  const steps = [10, 25, 50, 100, 250, 500, 1000];
  return steps.find((s) => s > faros) ?? Math.ceil((faros + 1) / 1000) * 1000;
}

/** Quita trofeos por abandonar (nunca por debajo de 0). */
export function penalizeTrophies(p: Profile, amount: number): Profile {
  const next = { ...p, trophies: Math.max(0, p.trophies - Math.max(0, Math.round(amount))) };
  saveProfile(next);
  return next;
}
