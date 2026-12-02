/** Almacén (10), tres ranuras y temporizadores X / 3X / 5X de las Ofrendas. */
import { describe, expect, it } from 'vitest';
import { STARTER_DECK } from '../src/data/decks';
import { loadGameContent } from '../src/data/loadContent';
import { BASE_OFFERING_TIME, OFFERING_ORDER, OFFERING_SLOTS, OFFERING_STORAGE_CAP, routeXpFor, openingTime } from '../src/economy/config';
import { addRouteXp, claimRoute, claimSlot, grantOffering, newEconomy, sanitize, startOpening, type Economy, type Roster } from '../src/economy/economy';

const content = loadGameContent();
const roster: Roster = STARTER_DECK.map((id) => ({ id, flame: content.characters[id].flame }));
const X = BASE_OFFERING_TIME;
const ok = (e: Economy | string): Economy => { if (typeof e === 'string') throw new Error(e); return e; };

describe('Almacén de Ofrendas', () => {
  it('vacío al empezar; hasta 10; la undécima no entra y nada se pierde', () => {
    let e = newEconomy();
    expect(e.offerings).toHaveLength(0);
    for (let i = 0; i < 12; i++) e = grantOffering(e, OFFERING_ORDER[i % 6], i + 1);
    expect(OFFERING_STORAGE_CAP).toBe(10);
    expect(e.offerings).toHaveLength(10);
    const before = JSON.stringify(e);
    expect(JSON.stringify(grantOffering(e, 'jade', 99))).toBe(before);
  });

  it('la Ruta no deja reclamar una Ofrenda con el almacén lleno (y no la pierde)', () => {
    let e: Economy = addRouteXp({ ...newEconomy(), routeSeed: 1 }, routeXpFor(3));
    for (let lv = 1; lv <= 2; lv++) e = (claimRoute(e, lv, roster) as { economy: Economy }).economy;
    for (let i = 0; i < 10; i++) e = grantOffering(e, 'ambar', i + 5);
    expect(claimRoute(e, 3, roster)).toEqual({ error: 'storage_full' });
    expect(e.routeClaimed).toEqual([1, 2]);
  });
});

describe('Ranuras y temporizadores', () => {
  it('tiempos: elementales X, Primordial 3X, Celestial 5X; un solo valor central', () => {
    for (const k of ['ambar', 'cobalto', 'jade', 'ceniza'] as const) expect(openingTime(k)).toBe(X);
    expect(openingTime('primordial')).toBe(3 * X);
    expect(openingTime('celestial')).toBe(5 * X);
  });

  it('tres a la vez; la cuarta no entra; avanzan por separado', () => {
    let e = newEconomy();
    for (const k of ['ambar', 'primordial', 'celestial', 'jade'] as const) e = grantOffering(e, k, 7);
    const t0 = 1_000_000;
    e = ok(startOpening(e, e.offerings[0].uid, 0, t0));
    e = ok(startOpening(e, e.offerings[0].uid, 1, t0 + 5000));
    e = ok(startOpening(e, e.offerings[0].uid, 2, t0 + 9000));
    expect(OFFERING_SLOTS).toBe(3);
    expect(e.offerings).toHaveLength(1);
    expect(startOpening(e, e.offerings[0].uid, 0, t0)).toBe('busy');
    expect(startOpening(e, e.offerings[0].uid, 3, t0)).toBe('no_slot');
    expect(e.slots.map((s) => s!.endsAt - s!.startedAt)).toEqual([X, 3 * X, 5 * X]);
    expect(e.slots[1]!.startedAt).toBe(t0 + 5000);
  });

  it('no se reclama antes de tiempo; se reclama una vez; la ranura queda libre y no empieza otra sola', () => {
    let e = grantOffering(grantOffering(newEconomy(), 'cobalto', 3), 'ceniza', 4);
    e = ok(startOpening(e, e.offerings[0].uid, 0, 0));
    expect(claimSlot(e, 0, X - 1, roster)).toEqual({ error: 'not_ready' });
    const r = claimSlot(e, 0, X, roster);
    if ('error' in r) throw new Error();
    expect(r.opening.kind).toBe('cobalto');
    expect(r.economy.gold).toBeGreaterThan(0);
    expect(r.economy.slots[0]).toBeNull();
    expect(r.economy.offerings).toHaveLength(1); // la otra sigue en el almacén, sin empezar
    expect(claimSlot(r.economy, 0, X * 10, roster)).toEqual({ error: 'empty' });
  });

  it('cerrar y volver: el temporizador sigue (marcas de tiempo guardadas) y no se acorta editando el guardado', () => {
    let e = grantOffering(newEconomy(), 'celestial', 9);
    e = ok(startOpening(e, e.offerings[0].uid, 2, 50_000));
    const saved = JSON.parse(JSON.stringify(e));
    saved.slots[2].endsAt = 0; // intento de trampa
    const back = sanitize(saved, 60_000); // se recarga 10 s después
    expect(back.slots[2]!.endsAt).toBe(50_000 + 5 * X);
    expect(claimSlot(back, 2, 50_000 + 5 * X - 1, roster)).toEqual({ error: 'not_ready' });
    expect('economy' in claimSlot(back, 2, 50_000 + 5 * X, roster)).toBe(true);
  });

  it('las cuatro elementales, la Primordial y la Celestial se abren por ranura', () => {
    let e = newEconomy();
    for (const k of OFFERING_ORDER) e = grantOffering(e, k, 11);
    let t = 0;
    for (const k of OFFERING_ORDER) {
      const item = e.offerings.find((o) => o.kind === k)!;
      e = ok(startOpening(e, item.uid, 0, t));
      t += openingTime(k);
      const r = claimSlot(e, 0, t, roster);
      if ('error' in r) throw new Error(k);
      expect(r.opening.kind).toBe(k);
      e = r.economy;
    }
    expect(e.offerings).toHaveLength(0);
    expect(e.openings).toHaveLength(6);
  });
});
