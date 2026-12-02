/** Base del emparejamiento: pruebas obligatorias (sin servidor: se prueba la lógica que usará). */
import { describe, expect, it } from 'vitest';
import { NEW_PLAYER, expectedScore, update } from '../src/matchmaking/glicko2';
import { PUBLIC_SEARCH, RANKED_TIERS } from '../src/matchmaking/config';
import { deckPower, matchPower, matchQueue, matchSkill, normalizedDeck, publicDistance, rankedDistance, rankedPointsDelta, rankedTier, recordPeak, type Player } from '../src/matchmaking/matchmaker';

const deck = (lv: number) => Array.from({ length: 6 }, (_, i) => ({ id: `c${i}`, level: lv, base: 1 }));
const mk = (o: Partial<Player> = {}): Player => ({
  id: Math.random().toString(36), region: 'eu', accountLevel: 10, gamesPlayed: 100,
  publicRating: { ...NEW_PLAYER, rd: 60 }, rankedRating: { ...NEW_PLAYER, rd: 60 }, publicPeak: 0, rankedPoints: 300,
  deck: deck(8), recentPower: [], queuedAt: 0, ...o,
});

describe('Glicko-2', () => {
  it('el ganador sube, el perdedor baja y la incertidumbre baja con partidas', () => {
    const a = update(NEW_PLAYER, NEW_PLAYER, 1);
    const b = update(NEW_PLAYER, NEW_PLAYER, 0);
    expect(a.rating).toBeGreaterThan(1500);
    expect(b.rating).toBeLessThan(1500);
    expect(a.rd).toBeLessThan(NEW_PLAYER.rd);
    expect(expectedScore({ ...NEW_PLAYER, rating: 1700 }, NEW_PLAYER)).toBeGreaterThan(0.5);
  });
  it('ejemplo de referencia de Glickman (rating 1500, RD 200 contra 1400/30 gana) ≈ 1563', () => {
    const r = update({ rating: 1500, rd: 200, vol: 0.06 }, { rating: 1400, rd: 30, vol: 0.06 }, 1);
    expect(r.rating).toBeGreaterThan(1550);
    expect(r.rating).toBeLessThan(1575);
  });
});

describe('Partidas públicas', () => {
  it('mazos equivalentes se emparejan; mazos muy distintos no (hasta ampliar)', () => {
    expect(publicDistance(mk(), mk(), 0)).toBeLessThan(Infinity);
    expect(publicDistance(mk({ deck: deck(14) }), mk({ deck: deck(4) }), 0)).toBe(Infinity);
  });
  it('el poder usa el mazo equipado, con sus niveles reales', () => {
    expect(deckPower(deck(1))).toBe(100);
    expect(deckPower(deck(15))).toBeGreaterThan(deckPower(deck(8)));
  });
  it('cambiar a un mazo flojo no baja el poder de emparejamiento (media de los últimos)', () => {
    const p = mk({ deck: deck(2), recentPower: [deckPower(deck(12)), deckPower(deck(12))] });
    expect(matchPower(p)).toBe(deckPower(deck(12)));
  });
  it('perder a propósito no baja el rating de emparejamiento más de 200 bajo el mejor fiable', () => {
    const peak = recordPeak(0, { rating: 1900, rd: 60, vol: 0.06 });
    expect(matchSkill(mk({ publicPeak: peak, publicRating: { rating: 1300, rd: 60, vol: 0.06 } }))).toBe(1700);
    expect(recordPeak(0, { rating: 1900, rd: 300, vol: 0.06 })).toBe(0); // aún no fiable
  });
  it('habilidad muy distinta: no al principio; nivel de cuenta y experiencia pesan menos', () => {
    expect(publicDistance(mk({ publicRating: { rating: 2100, rd: 60, vol: 0.06 } }), mk(), 0)).toBe(Infinity);
    const base = publicDistance(mk(), mk(), 0);
    const acc = publicDistance(mk({ accountLevel: 20 }), mk(), 0);
    const exp = publicDistance(mk({ gamesPlayed: 2000 }), mk(), 0);
    const skill = publicDistance(mk({ publicRating: { rating: 1555, rd: 60, vol: 0.06 } }), mk(), 0);
    expect(acc).toBeGreaterThan(base);
    expect(exp).toBeGreaterThan(base);
    expect(skill - base).toBeGreaterThan((exp - base) * 0.5);
  });
  it('regiones lejanas: no al principio; la búsqueda se amplía con la espera', () => {
    const a = mk({ region: 'eu' });
    const b = mk({ region: 'na' });
    expect(publicDistance(a, b, 0)).toBe(Infinity);
    expect(publicDistance(a, b, PUBLIC_SEARCH.widenSeconds)).toBeLessThan(Infinity);
  });
  it('la cola empareja a los compatibles y deja esperando al resto', () => {
    const q = [mk({ id: 'a' }), mk({ id: 'b' }), mk({ id: 'c', region: 'oce' })];
    const r = matchQueue(q, 0, 'public');
    expect(r.pairs).toHaveLength(1);
    expect(r.waiting.map((p) => p.id)).toEqual(['c']);
  });
});

describe('Ranked', () => {
  it('cartas normalizadas al nivel competitivo del rango, sin tocar las reales', () => {
    const real = deck(15);
    const n = normalizedDeck(real, 0);
    expect(n.every((c) => c.level === RANKED_TIERS[0].level)).toBe(true);
    expect(real.every((c) => c.level === 15)).toBe(true);
    expect(deckPower(normalizedDeck(deck(15), 0))).toBe(deckPower(normalizedDeck(deck(3), 0)));
  });
  it('se empareja por habilidad y división, no por cartas', () => {
    const a = mk({ deck: deck(15) });
    const b = mk({ deck: deck(2) });
    expect(rankedDistance(a, b, 0)).toBeLessThan(Infinity);
    expect(rankedDistance(mk({ rankedPoints: 0 }), mk({ rankedPoints: 900 }), 0)).toBe(Infinity);
  });
  it('rangos y puntos: ganar a un favorito da más; perder siendo favorito quita más', () => {
    expect(rankedTier(0).name).toBe(RANKED_TIERS[0].name);
    const weak = { rating: 1400, rd: 60, vol: 0.06 };
    const strong = { rating: 1700, rd: 60, vol: 0.06 };
    // Con los puntos ya en su sitio (sin corrección de convergencia):
    const pw = (1400 - 1300) * 2.5;
    const ps = (1700 - 1300) * 2.5;
    expect(rankedPointsDelta(weak, strong, true, pw)).toBeGreaterThan(rankedPointsDelta(strong, weak, true, ps));
    expect(rankedPointsDelta(strong, weak, false, ps)).toBeLessThan(rankedPointsDelta(weak, strong, false, pw));
    // Por debajo de su nivel, el bueno sube más rápido.
    expect(rankedPointsDelta(strong, strong, true, 0)).toBeGreaterThan(rankedPointsDelta(strong, strong, true, ps));
    expect(rankedPointsDelta(weak, strong, false, 2000)).toBeLessThan(0);
  });
});
