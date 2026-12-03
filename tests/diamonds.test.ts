/** Diamantes, tienda y trofeos (decisiones del usuario). */
import { describe, expect, it } from 'vitest';
import { DIAMOND_PACKS, OFFERING_DIAMOND_PRICE, TROPHIES } from '../src/economy/config';
import { buyDiamondPack, buyOffering, grantOffering, newEconomy, openOffering, rollOffering, sanitize, spendDiamonds, trophyDelta, trophyPerformance } from '../src/economy/economy';
import type { MatchResult } from '../src/sim/types';

const roster = [{ id: 'kaelo', flame: 'amber' as const }, { id: 'nerea', flame: 'cobalt' as const }, { id: 'ombu', flame: 'jade' as const }, { id: 'vey', flame: 'ash' as const }];

describe('Diamantes en las Ofrendas', () => {
  const freq = (kind: Parameters<typeof rollOffering>[0]) => {
    const c: Record<number, number> = {};
    const N = 40000;
    for (let i = 1; i <= N; i++) { const d = rollOffering(kind, (i * 2654435761) >>> 0, roster).diamonds; c[d] = (c[d] ?? 0) + 1; }
    return Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v / N]));
  };
  it('elementales: 30 % uno, 20 % dos, resto ninguno', () => {
    const f = freq('jade');
    expect(f[1]).toBeGreaterThan(0.29); expect(f[1]).toBeLessThan(0.31);
    expect(f[2]).toBeGreaterThan(0.19); expect(f[2]).toBeLessThan(0.21);
    expect(f[0]).toBeGreaterThan(0.49); expect(f[0]).toBeLessThan(0.51);
  });
  it('Primordial siempre 3 o 4 (50/50); Celestial siempre 11 o 12 (50/50)', () => {
    const p = freq('primordial');
    expect(Object.keys(p).sort()).toEqual(['3', '4']);
    expect(p[3]).toBeGreaterThan(0.48); expect(p[3]).toBeLessThan(0.52);
    const c = freq('celestial');
    expect(Object.keys(c).sort()).toEqual(['11', '12']);
  });
  it('al abrir se suman y aparecen en las recompensas', () => {
    let e = grantOffering(newEconomy(), 'celestial', 99);
    const r = openOffering(e, e.offerings[0].uid, roster);
    if ('error' in r) throw new Error();
    const got = r.opening.rewards.find((x) => x.type === 'diamonds');
    expect(got && got.type === 'diamonds' && [11, 12].includes(got.amount)).toBe(true);
    expect(r.economy.diamonds).toBe(got && got.type === 'diamonds' ? got.amount : -1);
  });
});

describe('Tienda', () => {
  it('packs: cuanto más grande, más diamantes por euro', () => {
    const rates = DIAMOND_PACKS.map((p) => p.diamonds / p.priceEur);
    expect(DIAMOND_PACKS.map((p) => p.priceEur)).toEqual([5, 15, 35]);
    expect(rates[1]).toBeGreaterThan(rates[0]);
    expect(rates[2]).toBeGreaterThan(rates[1]);
  });
  it('precios: 5 € = 4 elementales y no una Primordial; 15 € = una Primordial; Celestial ≈ 30 €', () => {
    const small = DIAMOND_PACKS[0].diamonds;
    expect(Math.floor(small / OFFERING_DIAMOND_PRICE.ambar)).toBe(4);
    expect(small).toBeLessThan(OFFERING_DIAMOND_PRICE.primordial);
    expect(DIAMOND_PACKS[1].diamonds).toBeGreaterThanOrEqual(OFFERING_DIAMOND_PRICE.primordial);
    const eurPerDiamond = DIAMOND_PACKS[2].priceEur / DIAMOND_PACKS[2].diamonds;
    expect(OFFERING_DIAMOND_PRICE.celestial * eurPerDiamond).toBeGreaterThan(25);
    expect(OFFERING_DIAMOND_PRICE.celestial * eurPerDiamond).toBeLessThan(32);
  });
  it('comprar Ofrenda cobra diamantes; sin saldo o con almacén lleno no cobra nada', () => {
    let e = buyDiamondPack(newEconomy(), 'pack-m')!;
    expect(e.diamonds).toBe(420);
    const r = buyOffering(e, 'primordial', 5);
    if (typeof r === 'string') throw new Error(r);
    expect(r.diamonds).toBe(20);
    expect(r.offerings).toHaveLength(1);
    expect(buyOffering(r, 'celestial', 6)).toBe('no_diamonds');
    let full = { ...r, diamonds: 1000 };
    for (let i = 0; i < 9; i++) full = grantOffering(full, 'ambar', i + 10);
    expect(buyOffering(full, 'ambar', 7)).toBe('storage_full');
    expect(spendDiamonds(r, 60)).toBeNull();
    expect(spendDiamonds(e, 60)!.diamonds).toBe(360);
    expect(buyDiamondPack(e, 'falso')).toBeNull();
    expect(sanitize(JSON.parse(JSON.stringify({ ...r, diamonds: -4 }))).diamonds).toBe(0);
    expect(sanitize(JSON.parse(JSON.stringify(r))).diamonds).toBe(20);
  });
});

describe('Trofeos', () => {
  const res = (winner: 0 | 1 | -1, score: [number, number], hp: [number, number]): MatchResult => ({ winner, reason: 'core', score, structureHealth: hp } as MatchResult);
  it('victoria: entre 20 y 30 según rapidez, faros y daño recibido', () => {
    const perfect = trophyDelta(res(0, [3, 0], [1, 0]), trophyPerformance(res(0, [3, 0], [1, 0]), 0, 270));
    const poor = trophyDelta(res(0, [1, 0], [0.1, 0.9]), trophyPerformance(res(0, [1, 0], [0.1, 0.9]), 270, 270));
    expect(perfect).toBe(TROPHIES.win[1]);
    expect(poor).toBeGreaterThanOrEqual(TROPHIES.win[0]);
    expect(poor).toBeLessThan(perfect);
  });
  it('derrota: se pierden entre 15 y 25 (jugar mejor pierde menos); empate 0', () => {
    const good = trophyDelta(res(1, [2, 3], [0.8, 0.1]), 0.9);
    const bad = trophyDelta(res(1, [0, 3], [0, 1]), 0);
    expect(bad).toBe(-25);
    expect(good).toBeGreaterThanOrEqual(-25);
    expect(good).toBeLessThanOrEqual(-15);
    expect(good).toBeGreaterThan(bad);
    expect(trophyDelta(res(-1, [1, 1], [0.5, 0.5]), 0.5)).toBe(0);
  });
});

describe('Oro con diamantes y abrir ya', async () => {
  const { GOLD_PACKS } = await import('../src/economy/config');
  const { buyGold, speedUpCost, finishSlotWithDiamonds, startOpening } = await import('../src/economy/economy');
  it('oro: 5.000, 15.000 y 25.000; cuanto más grande, más oro por diamante', () => {
    expect(GOLD_PACKS.map((p) => p.gold)).toEqual([5000, 15000, 25000]);
    const r = GOLD_PACKS.map((p) => p.gold / p.diamonds);
    expect(r[1]).toBeGreaterThan(r[0]); expect(r[2]).toBeGreaterThan(r[1]);
    const e = { ...newEconomy(), diamonds: 300 };
    const b = buyGold(e, 'gold-s');
    if (!b || typeof b === 'string') throw new Error();
    expect(b.gold).toBe(5000); expect(b.diamonds).toBe(60);
    expect(buyGold(b, 'gold-m')).toBe('no_diamonds');
  });
  it('abrir ya: 10 diamantes por hora restante, proporcional y de una vez', () => {
    expect(speedUpCost(3 * 3600_000)).toBe(30);
    expect(speedUpCost(90 * 60_000)).toBe(15);
    expect(speedUpCost(60_000)).toBe(1);
    expect(speedUpCost(0)).toBe(0);
    let e = grantOffering({ ...newEconomy(), diamonds: 100 }, 'ambar', 3);
    const now = 1_000_000_000;
    const st = startOpening(e, e.offerings[0].uid, 0, now);
    if (typeof st === 'string') throw new Error(st);
    const left = st.slots[0]!.endsAt - (now + 1000);
    const f = finishSlotWithDiamonds(st, 0, now + 1000);
    if (typeof f === 'string') throw new Error(f);
    expect(f.diamonds).toBe(100 - speedUpCost(left));
    expect(f.slots[0]!.endsAt).toBe(now + 1000);
    expect(finishSlotWithDiamonds(f, 0, now + 1000)).toBe('not_busy');
    expect(finishSlotWithDiamonds({ ...st, diamonds: 0 }, 0, now + 1000)).toBe('no_diamonds');
  });
});

describe('Abandonar', async () => {
  const { abandonPenalty } = await import('../src/economy/economy');
  it('gratis antes de 30 s; luego de 5 a 20 trofeos según el tiempo', () => {
    expect(abandonPenalty(0, 270)).toBe(0);
    expect(abandonPenalty(29.9, 270)).toBe(0);
    expect(abandonPenalty(30, 270)).toBe(5);
    expect(abandonPenalty(150, 270)).toBe(13);
    expect(abandonPenalty(270, 270)).toBe(20);
    expect(abandonPenalty(999, 270)).toBe(20);
  });
});
