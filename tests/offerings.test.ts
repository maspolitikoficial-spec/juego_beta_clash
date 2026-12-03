/** Sistema de Ofrendas y mejoras de Guardianes (reglas aprobadas por el usuario). */
import { describe, expect, it } from 'vitest';
import { GUARDIANS as STARTER_DECK } from '../src/data/decks';
import { loadGameContent } from '../src/data/loadContent';
import * as cfg from '../src/economy/config';
import {
  checkUpgrade, completeChallenge, grantOffering, newEconomy, openOffering, rollOffering, sanitize, upgradeGuardian, useRelic,
  type Economy, type Roster,
} from '../src/economy/economy';
import { COSMETICS, FRAGMENT_TO_GOLD, MAX_LEVEL, OFFERINGS, OFFERING_ORDER, UPGRADE_COSTS, type OfferingKind } from '../src/economy/config';

const content = loadGameContent();
const roster: Roster = STARTER_DECK.map((id) => ({ id, flame: content.characters[id].flame }));
const flameOf = (id: string) => content.characters[id].flame;
const N = 100_000;

function sample(kind: OfferingKind, n = N) {
  return Array.from({ length: n }, (_, i) => rollOffering(kind, (i * 2654435761) >>> 0, roster));
}

const open = (e: Economy, uid: string): Economy => {
  const r = openOffering(e, uid, roster);
  if ('error' in r) throw new Error(r.error);
  return r.economy;
};

describe('Ofrendas: definición', () => {
  it('existen las seis con sus cantidades y probabilidades', () => {
    expect(OFFERING_ORDER).toEqual(['ambar', 'cobalto', 'jade', 'ceniza', 'primordial', 'celestial']);
    for (const k of ['ambar', 'cobalto', 'jade', 'ceniza'] as const) {
      expect(OFFERINGS[k]).toMatchObject({ tier: 'elemental', fragments: [24, 42], gold: [80, 160], essence: { chance: 0.15, amount: [3, 6] }, relicChance: 0, cosmetic: { chance: 0.005 } });
    }
    expect(OFFERINGS.primordial).toMatchObject({ flame: null, fragments: [150, 300], cardTypes: 3, gold: [500, 1000], essence: { chance: 0.6, amount: [6, 12] }, relicChance: 0.01, cosmetic: { chance: 0.03 } });
    expect(OFFERINGS.celestial).toMatchObject({ flame: null, fragments: [120, 180], gold: [1500, 3000], essence: { chance: 1, amount: [12, 21] }, relicChance: 0.05, cosmetic: { chance: 0.1 } });
  });
});

describe('Ofrendas: recompensas (100.000 aperturas por tipo)', () => {
  for (const kind of OFFERING_ORDER) {
    it(`${kind}: rangos incluidos, frecuencias y elementos`, () => {
      const def = OFFERINGS[kind];
      const s = sample(kind);
      const frag = s.map((r) => r.fragments);
      const gold = s.map((r) => r.gold);
      expect(Math.min(...frag)).toBe(def.fragments[0]);
      expect(Math.max(...frag)).toBe(def.fragments[1]);
      expect(Math.min(...gold)).toBe(def.gold[0]);
      expect(Math.max(...gold)).toBe(def.gold[1]);
      const ess = s.filter((r) => r.essence);
      expect(ess.length / N).toBeCloseTo(def.essence.chance, 2);
      for (const r of ess) {
        expect(r.essence!.amount).toBeGreaterThanOrEqual(def.essence.amount[0]);
        expect(r.essence!.amount).toBeLessThanOrEqual(def.essence.amount[1]);
      }
      const essFlames = new Set(ess.map((r) => r.essence!.flame));
      if (def.flame) expect([...essFlames]).toEqual([def.flame]); // solo su propia esencia
      else expect(essFlames.size).toBe(4); // las extraordinarias, de los cuatro elementos
      const relics = s.filter((r) => r.relic);
      expect(relics.length / N).toBeCloseTo(def.relicChance, 2);
      if (def.relicChance > 0) expect(new Set(relics.map((r) => r.relic)).size).toBe(4);
      const cos = s.filter((r) => r.cosmetic);
      expect(Math.abs(cos.length / N - def.cosmetic.chance)).toBeLessThan(def.cosmetic.chance * 0.15 + 0.001);
      for (const r of cos) expect(COSMETICS.find((c) => c.id === r.cosmetic)?.tier).toBe(def.cosmetic.tier);
    });
  }

  it('elementales: 80 % entre los Guardianes de su Llama y 20 % entre los demás, a partes iguales', () => {
    for (const kind of ['ambar', 'cobalto', 'jade', 'ceniza'] as const) {
      const flame = OFFERINGS[kind].flame!;
      const s = sample(kind);
      const count: Record<string, number> = {};
      for (const r of s) count[r.guardian] = (count[r.guardian] ?? 0) + 1;
      const own = roster.filter((g) => g.flame === flame);
      const others = roster.filter((g) => g.flame !== flame);
      const ownShare = own.reduce((a, g) => a + (count[g.id] ?? 0), 0) / N;
      expect(ownShare).toBeCloseTo(0.8, 2);
      for (const g of own) expect((count[g.id] ?? 0) / N).toBeCloseTo(0.8 / own.length, 2);
      for (const g of others) expect((count[g.id] ?? 0) / N).toBeCloseTo(0.2 / others.length, 2);
    }
  });

  it('extraordinarias: fragmentos de cualquiera de los seis, sin preferencia', () => {
    for (const kind of ['primordial', 'celestial'] as const) {
      const s = sample(kind);
      for (const g of roster) expect(s.filter((r) => r.guardian === g.id).length / N).toBeCloseTo(1 / 6, 2);
    }
  });
});

describe('Ofrendas: apertura segura', () => {
  it('se aplica una vez, se consume y no se puede abrir de nuevo', () => {
    let e = grantOffering(newEconomy(), 'celestial', 1234);
    const uid = e.offerings[0].uid;
    const r = openOffering(e, uid, roster);
    if ('error' in r) throw new Error();
    e = r.economy;
    expect(e.offerings).toHaveLength(0);
    expect(e.openings.at(-1)!.uid).toBe(uid);
    expect(openOffering(e, uid, roster)).toEqual({ error: 'not_found' });
    // El resultado depende solo de la semilla registrada.
    const again = openOffering(grantOffering(newEconomy(), 'celestial', 1234), uid.replace(/^of-\d+/, 'of-1'), roster);
    if ('error' in again) throw new Error();
    expect(again.opening.rewards).toEqual(r.opening.rewards);
  });

  it('suma exactamente las recompensas al inventario', () => {
    let e = newEconomy();
    for (let i = 0; i < 200; i++) e = grantOffering(e, OFFERING_ORDER[i % 6], i * 77 + 3);
    const opens = [];
    while (e.offerings.length) {
      const r = openOffering(e, e.offerings[0].uid, roster);
      if ('error' in r) throw new Error();
      e = r.economy;
      opens.push(r.opening);
    }
    let gold = 0;
    const frags: Record<string, number> = {};
    for (const o of opens) for (const w of o.rewards) {
      if (w.type === 'gold') gold += w.amount;
      if (w.type === 'fragments') frags[w.guardian] = (frags[w.guardian] ?? 0) + w.amount;
    }
    expect(e.gold).toBe(gold);
    expect(e.fragments).toEqual(frags);
  });

  it('fragmentos de un Guardián al nivel 15 → 15 de oro cada uno; si no está al máximo, no se convierten', () => {
    expect(FRAGMENT_TO_GOLD).toBe(15);
    const seed = 99;
    const r = rollOffering('celestial', seed, roster);
    const base = grantOffering(newEconomy(), 'celestial', seed);
    const maxed = { ...base, levels: { [r.guardian]: MAX_LEVEL } };
    const a = openOffering(maxed, base.offerings[0].uid, roster);
    if ('error' in a) throw new Error();
    expect(a.economy.fragments[r.guardian] ?? 0).toBe(0);
    expect(a.economy.gold).toBe(r.gold + r.fragments * 15);
    const b = openOffering({ ...base, levels: { [r.guardian]: 14 } }, base.offerings[0].uid, roster);
    if ('error' in b) throw new Error();
    expect(b.economy.fragments[r.guardian]).toBe(r.fragments);
    expect(b.economy.gold).toBe(r.gold);
  });

  it('cosmético repetido: compensación configurable (pendiente mientras no haya cantidad)', () => {
    expect(cfg.DUPLICATE_COSMETIC_COMPENSATION).toBeNull();
    // Busca dos semillas de Celestial que den el mismo cosmético.
    const hits: Record<string, number[]> = {};
    for (let s = 0; s < 5000; s++) {
      const c = rollOffering('celestial', s, roster).cosmetic;
      if (c) (hits[c] ??= []).push(s);
    }
    const [id, seeds] = Object.entries(hits).find(([, v]) => v.length >= 2)!;
    let e = grantOffering(grantOffering(newEconomy(), 'celestial', seeds[0]), 'celestial', seeds[1]);
    e = open(e, e.offerings[0].uid);
    const r = openOffering(e, e.offerings[0].uid, roster);
    if ('error' in r) throw new Error();
    const cos = r.opening.rewards.find((w) => w.type === 'cosmetic');
    expect(cos).toMatchObject({ id, duplicate: true, compensationPending: true });
    expect(r.economy.pendingCompensations).toBe(1);
    expect(r.economy.cosmetics.filter((c) => c === id)).toHaveLength(1);
  });

  it('el estado guardado se repara: sin negativos, niveles 1–15 y sin Ofrendas repetidas', () => {
    const e = sanitize({ gold: -50, fragments: { kaelo: -3 }, essences: { amber: -1 }, levels: { kaelo: 99, pira: -2 }, offerings: [{ uid: 'a', kind: 'jade', seed: 1 }, { uid: 'a', kind: 'jade', seed: 1 }, { uid: 'b', kind: 'nada', seed: 1 }] });
    expect(e.gold).toBe(0);
    expect(e.fragments.kaelo).toBeUndefined();
    expect(e.essences.amber).toBe(0);
    expect(e.levels).toEqual({ kaelo: 15, pira: 1 });
    expect(e.offerings).toHaveLength(1);
  });
});

describe('Mejoras de Guardianes', () => {
  it('los 14 costes y los totales aprobados', () => {
    expect(UPGRADE_COSTS).toHaveLength(14);
    const sum = (k: 'fragments' | 'gold' | 'essence') => UPGRADE_COSTS.reduce((s, c) => s + c[k], 0);
    expect(sum('fragments')).toBe(4620);
    // Oro de las dos primeras mejoras fijado por el usuario: 400 y 1.000 (antes 1.500 y 2.100).
    expect(UPGRADE_COSTS[0].gold).toBe(400);
    expect(UPGRADE_COSTS[1].gold).toBe(1000);
    expect(sum('gold')).toBe(146600);
    expect(sum('essence')).toBe(36);
    expect(sum('fragments') * 6).toBe(27720);
    expect(sum('gold') * 6).toBe(879600);
  });

  it('exige fragmentos, oro, esencia de su Llama y el desafío; no pasa de 15', () => {
    const id = 'nerea';
    const flame = flameOf(id);
    let e: Economy = { ...newEconomy(), gold: 10_000_000, fragments: { [id]: 100_000 }, essences: { amber: 99, cobalt: 99, jade: 99, ash: 99 } };
    expect(checkUpgrade(e, id, flame).missing.challenge).toBe(true);
    expect(upgradeGuardian(e, id, flame)).toBeNull();
    for (let lv = 2; lv <= 15; lv++) e = completeChallenge(e, id, lv);
    for (let lv = 1; lv < 15; lv++) {
      const cost = UPGRADE_COSTS[lv - 1];
      const before = e;
      e = upgradeGuardian(e, id, flame)!;
      expect(e.levels[id]).toBe(lv + 1);
      expect(before.gold - e.gold).toBe(cost.gold);
      expect(before.fragments[id] - e.fragments[id]).toBe(cost.fragments);
      expect(before.essences.cobalt - e.essences.cobalt).toBe(cost.essence);
      expect(e.essences.amber).toBe(99); // solo su propia esencia
    }
    expect(checkUpgrade(e, id, flame).maxed).toBe(true);
    expect(upgradeGuardian(e, id, flame)).toBeNull();
  });

  it('falta de esencia de su Llama bloquea la mejora 4 → 5', () => {
    const id = 'kaelo';
    let e: Economy = { ...newEconomy(), gold: 1e7, fragments: { kaelo: 1e5 }, levels: { kaelo: 4 }, essences: { amber: 2, cobalt: 50, jade: 50, ash: 50 } };
    e = completeChallenge(e, id, 5);
    expect(checkUpgrade(e, id, 'amber').missing.essence).toBe(1);
    expect(upgradeGuardian(e, id, 'amber')).toBeNull();
  });

  it('Reliquia: sube exactamente un nivel, sin costes ni desafío, solo en su Llama y sin pasar de 15', () => {
    const e: Economy = { ...newEconomy(), gold: 7, fragments: { ombu: 5 }, relics: { amber: 0, cobalt: 0, jade: 2, ash: 0 } };
    const a = useRelic(e, 'ombu', 'jade', 'jade') as Economy;
    expect(a.levels.ombu).toBe(2);
    expect(a.relics.jade).toBe(1);
    expect(a.gold).toBe(7);
    expect(a.fragments.ombu).toBe(5);
    expect(useRelic(e, 'kaelo', 'amber', 'jade')).toBe('wrong_flame');
    expect(useRelic(e, 'kaelo', 'amber', 'amber')).toBe('no_relic');
    expect(useRelic({ ...e, levels: { ombu: 15 } }, 'ombu', 'jade', 'jade')).toBe('maxed');
  });
});

describe('Primordial: tres cartas', () => {
  it('3 Guardianes distintos y 150–300 fragmentos en total, cada uno con su parte', () => {
    let lo = Infinity, hi = 0;
    for (let i = 1; i <= 3000; i++) {
      const r = rollOffering('primordial', (i * 2654435761) >>> 0, roster);
      expect(r.stacks).toHaveLength(3);
      expect(new Set(r.stacks.map((x) => x.guardian)).size).toBe(3);
      const t = r.stacks.reduce((a, x) => a + x.amount, 0);
      expect(t).toBe(r.fragments);
      for (const x of r.stacks) expect(x.amount).toBeGreaterThanOrEqual(Math.floor(r.fragments * 0.2));
      lo = Math.min(lo, t); hi = Math.max(hi, t);
    }
    expect(lo).toBe(150); expect(hi).toBe(300);
  });
  it('al abrir se reparten en tres recompensas', () => {
    const base = grantOffering(newEconomy(), 'primordial', 77);
    const a = openOffering(base, base.offerings[0].uid, roster);
    if ('error' in a) throw new Error();
    expect(a.opening.rewards.filter((x) => x.type === 'fragments')).toHaveLength(3);
  });
  it('las elementales siguen dando una sola carta', () => {
    expect(rollOffering('jade', 5, roster).stacks).toHaveLength(1);
  });
});
