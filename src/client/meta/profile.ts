/**
 * Perfil local del jugador: nombre, experiencia y estadísticas reales de sus partidas.
 * Se guarda en el navegador. Cuando exista servidor, este módulo será el punto de sincronización.
 *
 * Progresión sin ventajas de pago: la experiencia sube el Nivel de Guardafaros (cosmético y desbloqueos de modos),
 * nunca las estadísticas de combate.
 */
import type { MatchResult } from '../../sim';

export const GAME_VERSION = '0.2';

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
}

const KEY = 'velaria.profile';

const DEFAULT: Profile = { name: 'Guardafaros', xp: 0, matches: 0, wins: 0, losses: 0, draws: 0, faros: 0, seenVersion: '' };

export function loadProfile(): Profile {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { ...DEFAULT, ...raw, name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.slice(0, 16) : DEFAULT.name };
  } catch {
    return { ...DEFAULT };
  }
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

/** Experiencia necesaria para pasar del nivel n al n+1. */
export const xpForLevel = (n: number): number => 200 + 50 * (n - 1);

export function levelInfo(xp: number): { level: number; into: number; needed: number } {
  let level = 1;
  let rest = xp;
  while (rest >= xpForLevel(level)) {
    rest -= xpForLevel(level);
    level++;
  }
  return { level, into: rest, needed: xpForLevel(level) };
}

/** Experiencia de una partida: más por ganar y por cada faro apagado. */
export function matchXp(result: MatchResult): number {
  const base = result.winner === 0 ? 100 : result.winner === -1 ? 60 : 40;
  return base + Math.min(3, result.score[0]) * 20;
}

export function recordMatch(p: Profile, result: MatchResult): { profile: Profile; xp: number; levelUp: boolean } {
  const xp = matchXp(result);
  const before = levelInfo(p.xp).level;
  const next: Profile = {
    ...p,
    xp: p.xp + xp,
    matches: p.matches + 1,
    wins: p.wins + (result.winner === 0 ? 1 : 0),
    losses: p.losses + (result.winner === 1 ? 1 : 0),
    draws: p.draws + (result.winner === -1 ? 1 : 0),
    faros: p.faros + Math.min(3, result.score[0]),
  };
  saveProfile(next);
  return { profile: next, xp, levelUp: levelInfo(next.xp).level > before };
}

/** Hitos de faros apagados (siguiente objetivo). */
export function nextMilestone(faros: number): number {
  const steps = [10, 25, 50, 100, 250, 500, 1000];
  return steps.find((s) => s > faros) ?? Math.ceil((faros + 1) / 1000) * 1000;
}
