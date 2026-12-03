/**
 * Evento de NIDO: ALIENTO DEL DRAGÓN ANCESTRAL.
 * Daño único y retrasado = vida MÁXIMA × 0,20 × multiplicador de la Llama (Ámbar 0,05 · Ceniza 0,10 ·
 * Cobalto 0,30 · Jade 0,40), a las tropas de los dos jugadores. Daño base 20 % (confirmado en la auditoría; durante un tiempo fue 40 %).
 */
import { describe, expect, it } from 'vitest';
import { DRAGON, DRAGON_IMPACT_AT, createMatch, dragonDamage, step, type GameEvent } from '../src/sim';
import { BIOMES, BIOME_ORDER } from '../src/client/ambient/biomes';
import { DECK, armNow, baseStats, content, eventWorld, place, steps, timerStats } from './eventHelpers';

const isImpact = (e: GameEvent) => e.type === 'mapImpact' && e.kind === 'dragon';
const hits = (ev: GameEvent[], id: number) =>
  ev.filter((e): e is Extract<GameEvent, { type: 'damage' }> => e.type === 'damage' && e.targetId === id && e.sourceId === null && e.amount > 0);
const FINAL: Record<string, number> = { amber: 0.01, ash: 0.02, cobalt: 0.06, jade: 0.08 };
const IDS = ['kaelo', 'pira', 'nerea', 'brontar', 'ombu', 'vey'];

describe('Aliento del Dragón Ancestral (Nido)', () => {
  it('solo Nido lo tiene; los otros cuatro mapas conservan su evento', () => {
    expect(BIOME_ORDER.filter((id) => BIOMES[id].mapEvent === 'dragon')).toEqual(['nido']);
    expect(BIOMES.nido.flame).toBeNull();
    expect(['santuario', 'bosque', 'cumbre', 'ruinas'].map((id) => BIOMES[id as 'nido'].mapEvent)).toEqual(['quake', 'roots', 'frost', 'fog']);
  });

  it('1 y 2. intervalos aleatorios de 10–40 s y nunca más de 4 activaciones', () => {
    const s = timerStats('dragon');
    expect(s.maxCount).toBe(4);
    expect(s.reachedFour).toBeGreaterThan(100);
    for (const g of s.gaps) {
      expect(g).toBeGreaterThanOrEqual(DRAGON.minInterval);
      expect(g).toBeLessThanOrEqual(DRAGON.maxInterval + 0.05 + 1e-9);
    }
    // La secuencia entera cabe en el intervalo mínimo: nunca se solapan dos dragones.
    expect(DRAGON.total).toBeLessThan(DRAGON.minInterval);
  });

  it('multiplicadores exactos del diseño y daño final sobre la vida máxima', () => {
    expect(DRAGON.baseFraction).toBe(0.2);
    expect(DRAGON.multiplier).toEqual({ amber: 0.05, ash: 0.1, cobalt: 0.3, jade: 0.4 });
    for (const [flame, pct] of Object.entries(FINAL)) expect(0.2 * DRAGON.multiplier[flame as 'amber']).toBeCloseTo(pct, 12);
  });

  it('3, 7, 8 y 9. a los dos jugadores, una sola vez en el impacto, según la Llama y sobre la vida máxima', () => {
    const w = eventWorld('dragon');
    const units = IDS.flatMap((id, i) => [place(w, 0, id, 1.5 + i * 3, 26), place(w, 1, id, 1.5 + i * 3, 3)]);
    // Vida actual distinta de la máxima: el daño NO cambia.
    units[0].hp = units[0].maxHp * 0.5;
    units[1].hp = units[1].maxHp * 0.3;
    const stats = units.map(baseStats);
    armNow(w);
    // Nada de daño durante el aviso, el vuelo ni la preparación.
    const pre = steps(w, Math.round(DRAGON_IMPACT_AT / w.dt));
    expect(pre.some(isImpact)).toBe(false);
    for (const u of units) expect(hits(pre, u.id)).toHaveLength(0);
    const before = new Map(units.map((u) => [u.id, u.hp]));
    const ev = steps(w, 1);
    expect(ev.some(isImpact)).toBe(true);
    for (const u of units) {
      const flame = content.characters[u.defId].flame;
      const expected = u.maxHp * FINAL[flame];
      expect(hits(ev, u.id)).toHaveLength(1);
      expect(hits(ev, u.id)[0].amount).toBeCloseTo(expected, 9);
      expect(u.hp).toBeCloseTo(before.get(u.id)! - expected, 9);
      expect(dragonDamage(w, u)).toBeCloseTo(expected, 9);
    }
    // Nada más en el resto de la secuencia.
    const after = steps(w, Math.round((DRAGON.total - DRAGON_IMPACT_AT) / w.dt) + 5);
    for (const u of units) expect(hits(after, u.id)).toHaveLength(0);
    // Las estadísticas permanentes no cambian.
    expect(units.map(baseStats)).toEqual(stats);
  });

  it('ejemplo del diseño: 1.000 de vida máxima → 10 / 20 / 60 / 80 según la Llama', () => {
    const w = eventWorld('dragon');
    const byFlame = { amber: 'kaelo', ash: 'vey', cobalt: 'nerea', jade: 'ombu' } as const;
    for (const [flame, id] of Object.entries(byFlame)) {
      const u = place(w, 0, id, 9, 26);
      u.maxHp = 1000;
      expect(dragonDamage(w, u)).toBeCloseTo({ amber: 10, ash: 20, cobalt: 60, jade: 80 }[flame]!, 9);
      u.hp = 200; // con 200 de vida actual, sigue siendo el mismo daño (no un % de 200)
      expect(dragonDamage(w, u)).toBeCloseTo({ amber: 10, ash: 20, cobalt: 60, jade: 80 }[flame]!, 9);
    }
  });

  it('10. si el daño supera la vida restante, la tropa muere y la vida no baja de cero', () => {
    const w = eventWorld('dragon');
    const a = place(w, 0, 'ombu', 9, 26);
    const b = place(w, 1, 'kaelo', 9, 3);
    a.hp = 5;
    b.hp = 1;
    armNow(w);
    const ev = steps(w, Math.round(DRAGON_IMPACT_AT / w.dt) + 2);
    expect(a.dead && b.dead).toBe(true);
    expect(a.hp).toBe(0);
    expect(b.hp).toBe(0);
    expect(ev.filter((e) => e.type === 'death').length).toBeGreaterThanOrEqual(2);
  });

  it('no afecta a los faros ni a las tropas que aún se están invocando (regla común de los eventos)', () => {
    const w = eventWorld('dragon', 1, true);
    const s = w.entities.filter((e) => e.kind === 'structure').map((e) => e.hp);
    const fresh = place(w, 0, 'nerea', 9, 26);
    fresh.deployTimer = 999;
    armNow(w);
    steps(w, Math.round(DRAGON_IMPACT_AT / w.dt) + 2);
    expect(w.entities.filter((e) => e.kind === 'structure').map((e) => e.hp)).toEqual(s);
    expect(fresh.hp).toBe(fresh.maxHp);
  });

  it('11 y 12. partidas completas en Nido terminan con normalidad; sin evento no aparece', () => {
    for (const seed of [1, 2, 3]) {
      const w = createMatch({ content, seed, decks: [DECK, DECK], mapEvent: 'dragon' });
      let guard = 0;
      while (w.phase !== 'ended' && guard++ < 20 * 600) step(w);
      expect(w.phase).toBe('ended');
    }
    const plain = createMatch({ content, seed: 3, decks: [DECK, DECK] });
    let n = 0;
    for (let i = 0; i < 20 * 120; i++) {
      step(plain);
      n += plain.events.filter((e) => e.type === 'mapImpact').length;
    }
    expect(n).toBe(0);
  });
});
