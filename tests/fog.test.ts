/** Evento de Ceniza: NIEBLA TÓXICA (50 % de la vida al empezar, repartido en 5 s; Ceniza inmune). */
import { describe, expect, it } from 'vitest';
import { FOG, createMatch, type GameEvent } from '../src/sim';
import { BIOMES, BIOME_ORDER } from '../src/client/ambient/biomes';
import { DECK, armNow, baseStats, content, eventWorld, place, steps, timerStats, until } from './eventHelpers';

const isImpact = (e: GameEvent) => e.type === 'mapImpact' && e.kind === 'fog';
const fogTicks = (ev: GameEvent[], id: number) => ev.filter((e) => e.type === 'damage' && e.targetId === id && e.dot);

describe('Niebla Tóxica de Ceniza', () => {
  it('1. solo la Arena Ceniza la tiene', () => {
    expect(BIOME_ORDER.filter((id) => BIOMES[id].mapEvent === 'fog')).toEqual(['ruinas']);
    expect(BIOMES.ruinas.flame).toBe('ash');
  });

  it('2 y 3. intervalos de 10–40 s y nunca más de 4', () => {
    const s = timerStats('fog');
    expect(s.maxCount).toBe(4);
    expect(s.reachedFour).toBeGreaterThan(100);
    for (const g of s.gaps) {
      expect(g).toBeGreaterThanOrEqual(FOG.minInterval);
      expect(g).toBeLessThanOrEqual(FOG.maxInterval + 0.05 + 1e-9);
    }
  });

  it('4, 5, 6, 7 y 8. los dos jugadores pierden exactamente el 50 % repartido en 5 s; Ceniza inmune; nada después', () => {
    const w = eventWorld('fog');
    const kaelo = place(w, 0, 'kaelo', 2, 26);
    const pira = place(w, 1, 'pira', 16, 3);
    const brontar = place(w, 1, 'brontar', 9, 3);
    const vey = place(w, 0, 'vey', 16, 26); // Ceniza
    kaelo.hp = 1000; // ejemplo del diseño: 1.000 → 500
    pira.hp = 400; //                       400 → 200
    armNow(w);
    const pre = until(w, isImpact);
    expect(pre.some((e) => e.type === 'damage')).toBe(false); // aún no hay daño en el aviso
    const start = new Map([kaelo, pira, brontar].map((u) => [u.id, u.hp]));
    const ev = steps(w, Math.round(FOG.duration / w.dt));
    for (const u of [kaelo, pira, brontar]) {
      const t = fogTicks(ev, u.id);
      expect(t).toHaveLength(100); // un trozo por paso durante 5 s (20 pasos/s)
      const total = t.reduce((s, e) => s + (e as { amount: number }).amount, 0);
      expect(total).toBeCloseTo(start.get(u.id)! * 0.5, 9);
      expect(u.hp).toBeCloseTo(start.get(u.id)! * 0.5, 9);
      expect(u.toxic).toBeNull();
    }
    expect(kaelo.hp).toBeCloseTo(500, 9);
    expect(pira.hp).toBeCloseTo(200, 9);
    expect(vey.hp).toBe(vey.maxHp);
    expect(vey.toxic).toBeNull();
    // 8. Al terminar no hay daño extra.
    const after = steps(w, 120);
    for (const u of [kaelo, pira, brontar]) expect(fogTicks(after, u.id)).toHaveLength(0);
  });

  it('el daño es continuo: cada paso quita la misma parte (sin redondeos que sumen de más)', () => {
    const w = eventWorld('fog');
    const u = place(w, 0, 'ombu', 9, 26);
    u.hp = 1234.567;
    armNow(w);
    until(w, isImpact);
    const ev = steps(w, 100);
    const amounts = fogTicks(ev, u.id).map((e) => (e as { amount: number }).amount);
    for (const a of amounts) expect(a).toBeCloseTo(1234.567 * 0.5 / 100, 9);
    expect(u.hp).toBeCloseTo(1234.567 / 2, 9);
  });

  it('9. durante la niebla pueden moverse y atacar con normalidad', () => {
    const w = eventWorld('fog', 2);
    const k = place(w, 0, 'kaelo', 9, 22);
    place(w, 1, 'brontar', 9, 18.5); // objetivo cercano: Kaelo anda hasta él y le pega
    armNow(w);
    until(w, isImpact);
    const y = k.pos.y;
    const ev = steps(w, 100);
    expect(k.pos.y).not.toBe(y);
    expect(k.frozenTicks + k.rootedTicks).toBe(0);
    expect(ev.some((e) => e.type === 'attack' && e.sourceId === k.id)).toBe(true);
  });

  it('10. las que mueren durante la niebla se retiran y dejan de recibir daño', () => {
    const w = eventWorld('fog');
    const victim = place(w, 1, 'pira', 9, 20.2);
    armNow(w);
    until(w, isImpact);
    place(w, 0, 'kaelo', 9, 21.2);
    const ev = steps(w, 100);
    expect(ev.filter((e) => e.type === 'death' && e.entityId === victim.id)).toHaveLength(1);
    expect(w.index.has(victim.id)).toBe(false);
    const deathAt = ev.findIndex((e) => e.type === 'death' && e.entityId === victim.id);
    expect(ev.slice(deathAt + 1).some((e) => e.type === 'damage' && e.targetId === victim.id)).toBe(false);
  });

  it('11. muchas tropas a la vez; las que llegan durante la niebla no se ven afectadas', () => {
    const w = eventWorld('fog');
    const units = Array.from({ length: 12 }, (_, i) => place(w, (i % 2) as 0 | 1, ['kaelo', 'pira', 'nerea', 'brontar', 'ombu'][i % 5], 1 + (i % 6) * 3, i % 2 ? 3 : 26));
    const hp0 = units.map((u) => u.hp);
    armNow(w);
    until(w, isImpact);
    const late = place(w, 0, 'nerea', 9, 27);
    steps(w, 100);
    units.forEach((u, i) => expect(u.hp).toBeCloseTo(hp0[i] / 2, 9));
    expect(late.hp).toBe(late.maxHp);
  });

  it('12. no altera las estadísticas; determinismo', () => {
    const w = eventWorld('fog');
    const k = place(w, 0, 'kaelo', 9, 26);
    const before = baseStats(k);
    armNow(w);
    steps(w, 160);
    expect(baseStats(k)).toEqual(before);
    const a = createMatch({ content, seed: 9, decks: [DECK, DECK] });
    const b = createMatch({ content, seed: 9, decks: [DECK, DECK], mapEvent: 'fog' });
    expect(b.rng.next()).toBe(a.rng.next());
  });
});
