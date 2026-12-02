/** Ruta de Velaria (Beta): recompensas, orden, bloqueo, persistencia y totales. */
import { describe, expect, it } from 'vitest';
import { STARTER_DECK } from '../src/data/decks';
import { loadGameContent } from '../src/data/loadContent';
import { ROUTE_REWARDS, ROUTE_XP_PER_LEVEL } from '../src/economy/config';
import { addRouteXp, claimRoute, newEconomy, routeState, sanitize, type Economy, type Roster } from '../src/economy/economy';

const content = loadGameContent();
const roster: Roster = STARTER_DECK.map((id) => ({ id, flame: content.characters[id].flame }));

describe('Ruta de Velaria', () => {
  it('diez hitos con las recompensas aprobadas y sus totales', () => {
    expect(ROUTE_REWARDS).toEqual([
      { type: 'gold', amount: 40 }, { type: 'fragments', amount: 50 }, { type: 'offering', kind: 'ceniza' },
      { type: 'offering', kind: 'ambar' }, { type: 'gold', amount: 100 }, { type: 'offering', kind: 'cobalto' },
      { type: 'fragments', amount: 50 }, { type: 'offering', kind: 'jade' }, { type: 'offering', kind: 'ambar' },
      { type: 'offering', kind: 'primordial' },
    ]);
    const sum = (f: (r: (typeof ROUTE_REWARDS)[number]) => number) => ROUTE_REWARDS.reduce((s, r) => s + f(r), 0);
    expect(sum((r) => (r.type === 'gold' ? r.amount : 0))).toBe(140);
    expect(sum((r) => (r.type === 'fragments' ? r.amount : 0))).toBe(100);
    const kinds = ROUTE_REWARDS.filter((r) => r.type === 'offering').map((r) => (r as { kind: string }).kind);
    expect(kinds.filter((k) => k === 'ambar')).toHaveLength(2);
    expect(kinds).not.toContain('celestial');
    expect(kinds.at(-1)).toBe('primordial');
  });

  it('bloqueados no se reclaman; se reclaman en orden y una sola vez', () => {
    let e: Economy = { ...newEconomy(), routeSeed: 7 };
    expect(claimRoute(e, 1, roster)).toEqual({ error: 'locked' });
    e = addRouteXp(e, ROUTE_XP_PER_LEVEL * 2);
    expect(routeState(e, 1)).toBe('claimable');
    expect(routeState(e, 2)).toBe('locked'); // primero el 1
    expect(claimRoute(e, 2, roster)).toEqual({ error: 'locked' });
    const a = claimRoute(e, 1, roster);
    if ('error' in a) throw new Error();
    e = a.economy;
    expect(e.gold).toBe(40);
    expect(claimRoute(e, 1, roster)).toEqual({ error: 'claimed' });
    const b = claimRoute(e, 2, roster);
    if ('error' in b) throw new Error();
    e = b.economy;
    expect(Object.values(e.fragments).reduce((s, v) => s + v, 0)).toBe(50);
    expect(claimRoute(e, 3, roster)).toEqual({ error: 'locked' }); // aún sin PX
  });

  it('las diez recompensas llegan al inventario existente y el estado persiste', () => {
    let e: Economy = addRouteXp({ ...newEconomy(), routeSeed: 99 }, ROUTE_XP_PER_LEVEL * 10);
    for (let lv = 1; lv <= 10; lv++) {
      const r = claimRoute(e, lv, roster);
      if ('error' in r) throw new Error(`nivel ${lv}`);
      e = sanitize(JSON.parse(JSON.stringify(r.economy)));
    }
    expect(e.routeClaimed).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(e.gold).toBe(140);
    expect(Object.values(e.fragments).reduce((s, v) => s + v, 0)).toBe(100);
    expect(e.offerings.map((o) => o.kind).sort()).toEqual(['ambar', 'ambar', 'ceniza', 'cobalto', 'jade', 'primordial']);
    expect(new Set(e.offerings.map((o) => o.uid)).size).toBe(6);
  });

  it('fragmentos de un Guardián al nivel 15 se convierten en oro', () => {
    let e: Economy = addRouteXp({ ...newEconomy(), routeSeed: 3, levels: Object.fromEntries(STARTER_DECK.map((id) => [id, 15])) }, 900);
    e = (claimRoute(e, 1, roster) as { economy: Economy }).economy;
    e = (claimRoute(e, 2, roster) as { economy: Economy }).economy;
    expect(e.gold).toBe(40 + 50 * 15);
    expect(Object.keys(e.fragments)).toHaveLength(0);
  });
});
