/** Evento de Jade: RAÍCES ATRAPANTES (inmóviles 5 s, tardan el doble entre ataques; Jade inmune). */
import { describe, expect, it } from 'vitest';
import { ROOTS, createMatch, type GameEvent } from '../src/sim';
import { BIOMES, BIOME_ORDER } from '../src/client/ambient/biomes';
import { DECK, armNow, baseStats, content, eventWorld, place, steps, timerStats, until } from './eventHelpers';

const isImpact = (e: GameEvent) => e.type === 'mapImpact' && e.kind === 'roots';
const attackTicks = (log: { tick: number; ev: GameEvent[] }[], id: number) =>
  log.filter((l) => l.ev.some((e) => e.type === 'attack' && e.sourceId === id)).map((l) => l.tick);

describe('Raíces Atrapantes de Jade', () => {
  it('1. solo la Arena Jade las tiene', () => {
    expect(BIOME_ORDER.filter((id) => BIOMES[id].mapEvent === 'roots')).toEqual(['bosque']);
    expect(BIOMES.bosque.flame).toBe('jade');
  });

  it('2 y 3. intervalos de 10–40 s y nunca más de 4', () => {
    const s = timerStats('roots');
    expect(s.maxCount).toBe(4);
    expect(s.reachedFour).toBeGreaterThan(100);
    for (const g of s.gaps) {
      expect(g).toBeGreaterThanOrEqual(ROOTS.minInterval);
      expect(g).toBeLessThanOrEqual(ROOTS.maxInterval + 0.05 + 1e-9);
    }
  });

  it('4, 5, 6 y 11. atrapa a los dos jugadores 5 s exactos sin moverse; Jade libre; luego recuperan la movilidad', () => {
    const w = eventWorld('roots', 1, true);
    const a = place(w, 0, 'kaelo', 3.5, 19); // anda hacia el faro rival
    const b = place(w, 1, 'kaelo', 14.5, 11);
    const ombu = place(w, 0, 'ombu', 14.5, 19); // Jade
    armNow(w);
    until(w, isImpact);
    expect(a.rootedTicks).toBe(100);
    expect(b.rootedTicks).toBe(100);
    expect(ombu.rootedTicks).toBe(0);
    const pa = { ...a.pos };
    const pb = { ...b.pos };
    const po = { ...ombu.pos };
    let rootedSteps = 0;
    while (a.rootedTicks > 0) {
      steps(w, 1);
      if (a.rootedTicks > 0) {
        expect(a.pos).toEqual(pa);
        expect(b.pos).toEqual(pb);
      }
      rootedSteps++;
    }
    expect(rootedSteps).toBe(100); // 5,0 s a 20 pasos/s (incluido el paso en que se suelta)
    expect(ombu.pos).not.toEqual(po); // Jade siguió andando
    steps(w, 20);
    expect(a.pos).not.toEqual(pa); // 11. vuelve a moverse
  });

  it('7, 8, 9 y 10. atacan desde su sitio, el doble de lento, con el mismo daño, y recuperan su ritmo', () => {
    const w = eventWorld('roots');
    const pira = place(w, 0, 'pira', 9, 22); // ataca cada 1,7 s (34 pasos)
    const dummy = place(w, 1, 'brontar', 9, 18); // solo ataca faros: no le devuelve los golpes
    dummy.hp = dummy.maxHp = 1e9;
    const log: { tick: number; ev: GameEvent[] }[] = [];
    const run = (n: number) => {
      for (let i = 0; i < n; i++) log.push({ tick: w.tick + 1, ev: steps(w, 1) });
    };
    run(80); // ritmo normal establecido
    armNow(w);
    run(1);
    while (!log[log.length - 1].ev.some(isImpact)) run(1);
    const trapTick = w.tick;
    run(100); // los 5 s atrapada
    const releaseTick = w.tick;
    run(120);
    const ticks = attackTicks(log, pira.id);
    const gaps = (from: number, to: number) => {
      const t = ticks.filter((x) => x > from && x <= to);
      return t.slice(1).map((x, i) => x - t[i]);
    };
    // Antes: cada 34 pasos. Atrapada (intervalos completos dentro): cada 68 pasos. Después: cada 34 de nuevo.
    expect(gaps(0, trapTick)).toEqual(gaps(0, trapTick).map(() => 34));
    const inside = gaps(trapTick, releaseTick);
    expect(inside.length).toBeGreaterThanOrEqual(1);
    for (const g of inside) expect(g).toBe(68);
    const after = gaps(releaseTick + 40, w.tick);
    expect(after.length).toBeGreaterThanOrEqual(1);
    for (const g of after) expect(g).toBe(34);
    // 9. Mismo daño por golpe durante el evento.
    const dmg = log.filter((l) => l.tick > trapTick && l.tick <= releaseTick + 30)
      .flatMap((l) => l.ev).filter((e) => e.type === 'damage' && e.targetId === dummy.id && !e.dot);
    expect(dmg.length).toBeGreaterThan(0);
    for (const d of dmg) expect((d as { amount: number }).amount).toBe(content.characters.pira.stats.damage);
    expect(pira.attackInterval).toBe(1.7);
  });

  it('12. las que mueren atrapadas se retiran sin dejar estado colgado', () => {
    const w = eventWorld('roots');
    const victim = place(w, 1, 'pira', 9, 20.2);
    armNow(w);
    until(w, isImpact);
    expect(victim.rootedTicks).toBeGreaterThan(0);
    victim.hp = 1;
    place(w, 0, 'ombu', 9, 21.4); // Jade: libre, la remata
    const ev = steps(w, 100);
    expect(ev.filter((e) => e.type === 'death' && e.entityId === victim.id)).toHaveLength(1);
    expect(w.index.has(victim.id)).toBe(false);
    expect(ev.some((e) => e.type === 'released' && e.entityId === victim.id)).toBe(false);
  });

  it('13 y 14. muchas tropas; no cambia estadísticas y las habilidades siguen funcionando', () => {
    const w = eventWorld('roots');
    const units = Array.from({ length: 12 }, (_, i) => place(w, (i % 2) as 0 | 1, ['kaelo', 'pira', 'nerea', 'brontar', 'vey'][i % 5], 1 + (i % 6) * 3, i % 2 ? 3 : 26));
    const stats = units.map(baseStats);
    // Kaelo atrapado junto a un objetivo: su Brasa creciente sigue acumulando cargas desde su sitio.
    const kaelo = place(w, 0, 'kaelo', 9, 20.4);
    const dummy = place(w, 1, 'brontar', 9, 19);
    dummy.hp = dummy.maxHp = 1e9;
    armNow(w);
    until(w, isImpact);
    for (const u of units) expect(u.rootedTicks).toBe(100);
    expect(kaelo.rootedTicks).toBe(100);
    const stacks = () => Number(kaelo.abilities[0].state.stacks ?? 0);
    const s0 = stacks();
    steps(w, 99);
    expect(kaelo.rootedTicks).toBeGreaterThan(0);
    expect(stacks()).toBeGreaterThan(s0);
    units.forEach((u, i) => expect(baseStats(u)).toEqual(stats[i]));
    const a = createMatch({ content, seed: 9, decks: [DECK, DECK] });
    const b = createMatch({ content, seed: 9, decks: [DECK, DECK], mapEvent: 'roots' });
    expect(b.rng.next()).toBe(a.rng.next());
  });
});
