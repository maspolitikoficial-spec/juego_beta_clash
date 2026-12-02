/** Auditoría de seguridad: guardados dañados o manipulados no deben borrar el inventario ni dar ventaja. */
import { describe, expect, it } from 'vitest';
import { openingTime } from '../src/economy/config';
import { claimSlot, grantOffering, newEconomy, openOffering, routeState, sanitize } from '../src/economy/economy';

const roster = [{ id: 'kaelo', flame: 'amber' as const }, { id: 'nerea', flame: 'cobalt' as const }, { id: 'ombu', flame: 'jade' as const }, { id: 'vey', flame: 'ash' as const }];
const NOW = 1_800_000_000_000;

describe('Guardados dañados o manipulados', () => {
  it('un campo mal formado se descarta sin perder el resto (antes se perdía todo el inventario)', () => {
    const e = sanitize({ gold: 50000, challenges: { kaelo: 5 }, cosmetics: 'x', routeClaimed: {}, offerings: {} }, NOW);
    expect(e.gold).toBe(50000);
    expect(e.challenges.kaelo).toEqual([]);
    expect(e.cosmetics).toEqual([]);
  });

  it('no acepta tipos de Ofrenda heredados ("toString", "constructor")', () => {
    const e = sanitize({ offerings: [{ uid: 'a', kind: 'toString', seed: 1 }], slots: [{ item: { uid: 'b', kind: 'constructor', seed: 1 }, startedAt: NOW }] }, NOW);
    expect(e.offerings).toHaveLength(0);
    expect(e.slots[0]).toBeNull();
  });

  it('editar el inicio de una apertura no la acorta ni la bloquea para siempre', () => {
    const early = sanitize({ slots: [{ item: { uid: 'c', kind: 'celestial', seed: 1 }, startedAt: -1e12 }] }, NOW);
    expect(early.slots[0]!.endsAt).toBe(NOW); // como mucho queda terminada ahora, no antes
    const late = sanitize({ slots: [{ item: { uid: 'c', kind: 'celestial', seed: 1 }, startedAt: 1e300 }] }, NOW);
    expect(late.slots[0]!.startedAt).toBe(NOW);
    expect(late.slots[0]!.endsAt).toBe(NOW + openingTime('celestial'));
    expect('error' in claimSlot(late, 0, NOW + openingTime('celestial'), roster)).toBe(false);
  });

  it('cantidades enormes se acotan y los identificadores repetidos no borran dos Ofrendas', () => {
    const e = sanitize({ gold: 1e300, offerings: [{ uid: 'x', kind: 'ambar', seed: 1 }] }, NOW);
    expect(e.gold).toBe(Number.MAX_SAFE_INTEGER);
    const dup = { ...newEconomy(), offerings: [{ uid: 'd', kind: 'ambar' as const, seed: 1 }, { uid: 'd', kind: 'jade' as const, seed: 2 }] };
    const r = openOffering(dup, 'd', roster);
    expect('error' in r ? -1 : r.economy.offerings.length).toBe(1);
  });

  it('hitos de la Ruta con huecos: se conserva el tramo continuo y la Ruta no se bloquea', () => {
    const e = sanitize({ routeXp: 1e6, routeClaimed: [1, 2, 5, 4] }, NOW);
    expect(e.routeClaimed).toEqual([1, 2]);
    expect(routeState(e, 3)).toBe('claimable');
  });

  it('con el almacén lleno no se reciben más Ofrendas', () => {
    let e = newEconomy();
    for (let i = 0; i < 15; i++) e = grantOffering(e, 'ambar', i + 1);
    expect(e.offerings).toHaveLength(10);
  });
});
