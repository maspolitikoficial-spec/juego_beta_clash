/** Evento de Ámbar: TERREMOTO (25 % de la vida actual, instantáneo, sin inmunidades). */
import { describe, expect, it } from 'vitest';
import { QUAKE, createMatch, step, type GameEvent } from '../src/sim';
import { BIOMES, BIOME_ORDER } from '../src/client/ambient/biomes';
import { DECK, armNow, baseStats, content, eventWorld, place, steps, timerStats, until } from './eventHelpers';

const isImpact = (e: GameEvent) => e.type === 'mapImpact' && e.kind === 'quake';
const quakeHits = (ev: GameEvent[], id: number) =>
  ev.filter((e): e is Extract<GameEvent, { type: 'damage' }> => e.type === 'damage' && e.targetId === id && !e.dot && e.amount > 0);

describe('Terremoto de Ámbar', () => {
  it('1. solo la Arena de Ámbar lo tiene; sin evento no hay terremotos', () => {
    expect(BIOME_ORDER.filter((id) => BIOMES[id].mapEvent === 'quake')).toEqual(['santuario']);
    expect(BIOMES.santuario.flame).toBe('amber');
    const plain = createMatch({ content, seed: 3, decks: [DECK, DECK] });
    let n = 0;
    for (let i = 0; i < 20 * 200; i++) {
      step(plain);
      n += plain.events.filter((e) => e.type === 'mapEvent' || e.type === 'mapImpact').length;
    }
    expect(n).toBe(0);
  });

  it('2 y 3. intervalos de 10–40 s y nunca más de 4', () => {
    const s = timerStats('quake');
    expect(s.maxCount).toBe(4);
    expect(s.reachedFour).toBeGreaterThan(100);
    for (const g of s.gaps) {
      expect(g).toBeGreaterThanOrEqual(QUAKE.minInterval);
      expect(g).toBeLessThanOrEqual(QUAKE.maxInterval + 0.05 + 1e-9);
    }
  });

  it('4, 5 y 6. afecta a los dos jugadores, sin inmunidades, y quita exactamente el 25 % de la vida actual', () => {
    const w = eventWorld('quake');
    const ids = ['kaelo', 'pira', 'nerea', 'brontar', 'ombu', 'vey'];
    const units = ids.flatMap((id, i) => [place(w, 0, id, 1.5 + i * 3, 25), place(w, 1, id, 1.5 + i * 3, 4)]);
    units[0].hp = 1000; // ejemplo del diseño: 1.000 → 750
    units[1].hp = 400; //                       400 → 300
    armNow(w);
    // Vida justo antes del impacto.
    const impactTicks = Math.round((QUAKE.warn + QUAKE.charge) / w.dt);
    steps(w, impactTicks);
    const before = new Map(units.map((u) => [u.id, u.hp]));
    const ev = steps(w, 1);
    expect(ev.some(isImpact)).toBe(true);
    for (const u of units) {
      const h0 = before.get(u.id)!;
      expect(u.hp).toBeCloseTo(h0 * 0.75, 9);
      expect(quakeHits(ev, u.id)).toHaveLength(1);
      expect(quakeHits(ev, u.id)[0].amount).toBeCloseTo(h0 * 0.25, 9);
    }
    expect(units[0].hp).toBe(750);
    expect(units[1].hp).toBe(300);
    expect(units.some((u) => u.team === 0) && units.some((u) => u.team === 1)).toBe(true);
  });

  it('7 y 9. se aplica una sola vez (con su número de daño y la barra actualizada)', () => {
    const w = eventWorld('quake');
    const a = place(w, 0, 'brontar', 9, 26);
    const b = place(w, 1, 'ombu', 9, 3);
    armNow(w);
    const ev = steps(w, Math.round(QUAKE.total / w.dt) + 40);
    for (const u of [a, b]) {
      const hits = quakeHits(ev, u.id);
      expect(hits).toHaveLength(1);
      expect(u.hp).toBeCloseTo(u.maxHp * 0.75, 9); // la barra se dibuja con e.hp / e.maxHp
    }
  });

  it('8. las que mueren en ese instante se retiran con el procedimiento normal', () => {
    const w = eventWorld('quake');
    const victim = place(w, 1, 'pira', 9, 20.2);
    const killer = place(w, 0, 'vey', 9, 21.2); // la remata en el mismo paso del terremoto
    victim.hp = 30;
    armNow(w);
    killer.attackCooldown = 99;
    steps(w, Math.round((QUAKE.warn + QUAKE.charge) / w.dt) - 1);
    killer.attackCooldown = 0;
    const ev = steps(w, 3);
    expect(ev.some(isImpact)).toBe(true);
    expect(ev.filter((e) => e.type === 'death' && e.entityId === victim.id)).toHaveLength(1);
    expect(w.index.has(victim.id)).toBe(false);
    expect(w.entities.includes(victim)).toBe(false);
  });

  it('10. funciona con muchas tropas a la vez', () => {
    const w = eventWorld('quake');
    const ids = ['kaelo', 'pira', 'nerea', 'brontar', 'ombu', 'vey', 'kaelo'];
    // Bien separadas para que nadie se pegue antes del impacto.
    const units = Array.from({ length: 14 }, (_, i) => place(w, (i % 2) as 0 | 1, ids[i % 7], 1 + (i % 7) * 2.6, i % 2 ? 2 + (i % 3) : 26 + (i % 3)));
    const hp0 = units.map((u) => u.hp);
    armNow(w);
    until(w, isImpact);
    units.forEach((u, i) => expect(u.hp).toBeCloseTo(hp0[i] * 0.75, 9));
  });

  it('11 y 12. no cambia estadísticas ni DPS y la partida sigue normal', () => {
    const w = eventWorld('quake', 4, true);
    const k = place(w, 0, 'kaelo', 3.5, 18);
    const before = baseStats(k);
    armNow(w);
    until(w, isImpact);
    expect(baseStats(k)).toEqual(before);
    const y = k.pos.y;
    const ev = steps(w, 200);
    expect(k.pos.y).not.toBe(y); // sigue avanzando
    expect(ev.some((e) => e.type === 'attack' && e.sourceId === k.id)).toBe(true);
    expect(w.phase).not.toBe('ended');
    expect(w.mapEvent!.nextAt).toBeGreaterThan(w.mapEvent!.history[0] + QUAKE.minInterval - 1e-9);
  });

  it('determinismo y aleatoriedad intacta', () => {
    const a = createMatch({ content, seed: 9, decks: [DECK, DECK] });
    const b = createMatch({ content, seed: 9, decks: [DECK, DECK], mapEvent: 'quake' });
    expect(b.players).toEqual(a.players);
    expect(b.rng.next()).toBe(a.rng.next());
  });
});
