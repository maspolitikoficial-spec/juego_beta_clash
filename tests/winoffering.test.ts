/** Ofrenda por victoria: elementales 90 % (22,5 % cada una), Primordial 8 %, Celestial 2 %. */
import { describe, expect, it } from 'vitest';
import { WIN_OFFERING_CHANCES } from '../src/economy/config';
import { grantOffering, newEconomy, rollWinOffering } from '../src/economy/economy';

describe('Ofrenda por victoria', () => {
  it('las probabilidades suman 100 % y son las aprobadas', () => {
    const m = Object.fromEntries(WIN_OFFERING_CHANCES);
    expect(m).toEqual({ ambar: 0.225, cobalto: 0.225, jade: 0.225, ceniza: 0.225, primordial: 0.08, celestial: 0.02 });
    expect(WIN_OFFERING_CHANCES.reduce((s, [, p]) => s + p, 0)).toBeCloseTo(1, 12);
  });

  it('en 200.000 victorias salen las frecuencias esperadas (±0,4 puntos)', () => {
    const N = 200000;
    const count: Record<string, number> = {};
    for (let i = 1; i <= N; i++) {
      const k = rollWinOffering((i * 2654435761) >>> 0);
      count[k] = (count[k] ?? 0) + 1;
    }
    const elem = (count.ambar + count.cobalto + count.jade + count.ceniza) / N;
    expect(elem).toBeGreaterThan(0.896);
    expect(elem).toBeLessThan(0.904);
    expect(count.primordial / N).toBeGreaterThan(0.076);
    expect(count.primordial / N).toBeLessThan(0.084);
    expect(count.celestial / N).toBeGreaterThan(0.018);
    expect(count.celestial / N).toBeLessThan(0.022);
    for (const k of ['ambar', 'cobalto', 'jade', 'ceniza']) expect(Math.abs(count[k] / N - 0.225)).toBeLessThan(0.004);
  });

  it('con el almacén lleno no se guarda (regla del almacén)', () => {
    let e = newEconomy();
    for (let i = 0; i < 10; i++) e = grantOffering(e, 'ambar', i + 1);
    expect(grantOffering(e, rollWinOffering(99), 123).offerings).toHaveLength(10);
  });
});

describe('Almacén lleno en victoria', () => {
  it('da oro según el tipo en lugar de la Ofrenda', async () => {
    const { grantWinOffering, settleWinGold } = await import('../src/economy/economy');
    let e = newEconomy();
    const g0 = grantWinOffering(e, 'jade', 5);
    expect(g0.stored).toBe(true);
    expect(g0.bonusGold).toBe(0);
    expect(g0.eco.offerings).toHaveLength(1);
    for (let i = 0; i < 10; i++) e = grantOffering(e, 'ambar', i + 1);
    const ranges = { ambar: [20, 25], cobalto: [20, 25], jade: [20, 25], ceniza: [20, 25], primordial: [600, 800], celestial: [1654, 1736] } as const;
    for (const [kind, [a, b]] of Object.entries(ranges)) {
      const seen = new Set<number>();
      for (let s = 1; s <= 3000; s++) {
        const g = grantWinOffering(e, kind as keyof typeof ranges, s * 7919);
        expect(g.stored).toBe(false);
        expect(g.bonusGold).toBeGreaterThanOrEqual(a);
        expect(g.bonusGold).toBeLessThanOrEqual(b);
        expect(g.eco.gold).toBe(e.gold); // aún sin elegir
        const settled = settleWinGold(g.eco);
        expect(settled.gold).toBe(e.gold + g.bonusGold);
        expect(settled.pendingWin).toBeNull();
        expect(settleWinGold(settled).gold).toBe(settled.gold); // no se cobra dos veces
        expect(settled.offerings).toHaveLength(10);
        seen.add(g.bonusGold);
      }
      expect(seen.has(a) && seen.has(b)).toBe(true); // llega a los dos extremos
    }
  });
});

describe('Cambiar una Ofrenda del almacén por la de la victoria', () => {
  it('elimina la elegida, entra la nueva y no da oro', async () => {
    const { grantWinOffering, swapWinOffering, sanitize } = await import('../src/economy/economy');
    let e = newEconomy();
    for (let i = 0; i < 10; i++) e = grantOffering(e, i < 9 ? 'ambar' : 'jade', i + 1);
    const g = grantWinOffering(e, 'celestial', 42);
    const jade = g.eco.offerings.find((o) => o.kind === 'jade')!;
    const s = swapWinOffering(g.eco, jade.uid)!;
    expect(s.offerings).toHaveLength(10);
    expect(s.offerings.some((o) => o.kind === 'jade')).toBe(false);
    expect(s.offerings.filter((o) => o.kind === 'celestial')).toHaveLength(1);
    expect(s.gold).toBe(e.gold);
    expect(s.pendingWin).toBeNull();
    expect(swapWinOffering(s, s.offerings[0].uid)).toBeNull(); // ya no hay nada pendiente
    expect(swapWinOffering(g.eco, 'no-existe')).toBeNull();
    // Lo pendiente sobrevive a guardar y cargar, con el oro acotado a su rango.
    const back = sanitize(JSON.parse(JSON.stringify({ ...g.eco, pendingWin: { ...g.eco.pendingWin, gold: 999999 } })));
    expect(back.pendingWin).toEqual({ kind: 'celestial', seed: 42, gold: 1736 });
  });
  it('una nueva victoria cobra antes el oro de la pendiente', async () => {
    const { grantWinOffering } = await import('../src/economy/economy');
    let e = newEconomy();
    for (let i = 0; i < 10; i++) e = grantOffering(e, 'ambar', i + 1);
    const g1 = grantWinOffering(e, 'primordial', 1);
    const g2 = grantWinOffering(g1.eco, 'jade', 2);
    expect(g2.eco.gold).toBe(g1.bonusGold);
    expect(g2.eco.pendingWin?.kind).toBe('jade');
  });
});
