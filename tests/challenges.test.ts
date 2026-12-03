/** Desafíos individuales (usos del Guardián) y oro por partida, según el diseño del usuario. */
import { describe, expect, it } from 'vitest';
import { CHALLENGES, MATCH_GOLD } from '../src/economy/config';
import { applyMatch, challengeProgress, checkUpgrade, matchGold, matchPerformance, newEconomy, sanitize, upgradeGuardian, type Economy } from '../src/economy/economy';
import type { MatchResult } from '../src/sim';

const res = (winner: 0 | 1 | -1, mine: number, theirs: number): MatchResult => ({ winner, reason: 'score', score: [0, 0], structureHealth: [mine, theirs] });

describe('Desafíos individuales', () => {
  it('nivel 1→2: usar 30 veces; nivel 2→3: 60 veces (acumulado)', () => {
    expect(CHALLENGES[2]).toEqual({ type: 'uses', count: 30 });
    expect(CHALLENGES[3]).toEqual({ type: 'uses', count: 60 });
    let e: Economy = { ...newEconomy(), gold: 100000, fragments: { ombu: 1000 } };
    expect(checkUpgrade(e, 'ombu', 'jade').missing.challenge).toBe(true);
    e = applyMatch(e, 0, { ombu: 29 });
    expect(checkUpgrade(e, 'ombu', 'jade').ok).toBe(false);
    e = applyMatch(e, 0, { ombu: 1 });
    expect(challengeProgress(e, 'ombu', 2)).toEqual({ done: true, have: 30, need: 30 });
    e = upgradeGuardian(e, 'ombu', 'jade')!;
    expect(e.levels.ombu).toBe(2);
    expect(e.gold).toBe(100000 - 400);
    expect(checkUpgrade(e, 'ombu', 'jade').missing.challenge).toBe(true); // 30 de 60
    e = applyMatch(e, 0, { ombu: 30 });
    e = upgradeGuardian(e, 'ombu', 'jade')!;
    expect(e.levels.ombu).toBe(3);
    expect(e.gold).toBe(100000 - 400 - 1000);
    // Nivel 3→4: desafío aún sin diseñar → bloqueado aunque sobren recursos y usos.
    e = applyMatch(e, 0, { ombu: 500 });
    expect(challengeProgress(e, 'ombu', 4)).toBeNull();
    expect(checkUpgrade(e, 'ombu', 'jade').ok).toBe(false);
  });

  it('los usos se guardan y se reparan como el resto del inventario', () => {
    const e = sanitize({ uses: { kaelo: 12, pira: -5, vey: 'x' } });
    expect(e.uses).toEqual({ kaelo: 12 });
  });
});

describe('Oro por partida', () => {
  it('victoria entre 20 y 40, derrota entre 5 y 10, según la actuación', () => {
    expect(MATCH_GOLD).toEqual({ win: [20, 40], loss: [5, 10] });
    // Victoria perfecta y rápida: faros intactos, rival sin faros, en 30 s de 270.
    const best = matchPerformance(res(0, 1, 0), 30, 270);
    expect(matchGold(res(0, 1, 0), best)).toBeGreaterThanOrEqual(38);
    // Victoria ajustada y larga.
    const tight = matchPerformance(res(0, 0.2, 0.7), 260, 270);
    expect(matchGold(res(0, 0.2, 0.7), tight)).toBeLessThanOrEqual(24);
    // Derrota: siempre 5–10.
    for (const [m, t, s] of [[0, 1, 270], [0.9, 0.1, 200], [0.5, 0.5, 100]] as const) {
      const g = matchGold(res(1, m, t), matchPerformance(res(1, m, t), s, 270));
      expect(g).toBeGreaterThanOrEqual(5);
      expect(g).toBeLessThanOrEqual(10);
    }
    // Límites exactos.
    expect(matchGold(res(0, 0, 1), 0)).toBe(20);
    expect(matchGold(res(0, 1, 0), 1)).toBe(40);
    expect(matchGold(res(1, 0, 1), 0)).toBe(5);
    expect(matchGold(res(1, 1, 0), 1)).toBe(10);
  });
});
