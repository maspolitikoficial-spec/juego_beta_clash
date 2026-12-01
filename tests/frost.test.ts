/**
 * Evento ambiental de Cobalto: CONGELACIÓN. Pruebas de las reglas oficiales (docs/decisiones.md).
 */
import { describe, expect, it } from 'vitest';
import { loadGameContent } from '../src/data/loadContent';
import { FROST, RuleBasedAI, createMatch, isFrostImmune, step, type Entity, type GameEvent, type Team, type World } from '../src/sim';
import { spawnCharacter } from '../src/sim/entities';
import { BIOMES, BIOME_ORDER } from '../src/client/ambient/biomes';

const content = loadGameContent();
const DECK = Object.values(content.characters).filter((c) => !c.token).map((c) => c.id);

function frostWorld(seed = 1, structures = false): World {
  return createMatch({ content, seed, decks: [DECK, DECK], withStructures: structures, mapEvent: 'frost' });
}

function place(world: World, team: Team, id: string, x: number, y: number): Entity {
  const e = spawnCharacter(world, team, content.characters[id], { x, y }, world.nextId++);
  e.deployTimer = 0;
  return e;
}

/** Avanza n pasos y devuelve todos los eventos producidos. */
function steps(world: World, n: number): GameEvent[] {
  const out: GameEvent[] = [];
  for (let i = 0; i < n && world.phase !== 'ended'; i++) {
    step(world);
    out.push(...world.events);
  }
  return out;
}

/** Fuerza una activación en el siguiente paso y avanza hasta justo después de la onda. */
function triggerNow(world: World): GameEvent[] {
  world.mapEvent!.nextAt = world.time;
  const ticksToWaveEnd = Math.ceil((FROST.warn + FROST.charge + FROST.expand) / world.dt) + 2;
  return steps(world, ticksToWaveEnd);
}

describe('Congelación de Cobalto', () => {
  it('1. solo la arena Cobalto tiene el evento; sin él no se congela nada', () => {
    const withFrost = BIOME_ORDER.filter((id) => BIOMES[id].mapEvent === 'frost');
    expect(withFrost).toEqual(['cumbre']);
    expect(BIOMES.cumbre.mapEvent).toBe('frost');
    expect(BIOMES.cumbre.flame).toBe('cobalt');

    const plain = createMatch({ content, seed: 5, decks: [DECK, DECK] });
    expect(plain.mapEvent).toBeNull();
    const ais = [new RuleBasedAI(0, 'maestro', 1), new RuleBasedAI(1, 'maestro', 2)];
    let frozen = 0;
    for (let i = 0; i < 20 * 120; i++) {
      step(plain, ais.map((a) => a.decide(plain)).filter((a) => a !== null));
      frozen += plain.events.filter((e) => e.type === 'frozen' || e.type === 'mapEvent').length;
    }
    expect(frozen).toBe(0);
  });

  it('2 y 3. los intervalos están entre 10 y 40 s y nunca hay más de 4 activaciones', () => {
    let reachedFour = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const w = frostWorld(seed);
      steps(w, Math.round(300 / w.dt)); // más que una partida completa con prórroga
      const h = w.mapEvent!.history;
      expect(h.length).toBeLessThanOrEqual(4);
      if (h.length === 4) reachedFour++;
      let prev = 0;
      for (const t of h) {
        // Se comprueba en pasos de 0,05 s: la activación cae en el primer paso tras el momento sorteado.
        expect(t - prev).toBeGreaterThanOrEqual(FROST.minInterval);
        expect(t - prev).toBeLessThanOrEqual(FROST.maxInterval + w.dt + 1e-9);
        prev = t;
      }
    }
    expect(reachedFour).toBeGreaterThan(100);
  });

  it('4 y 9. afecta a las tropas de los dos jugadores, a muchas a la vez', () => {
    const w = frostWorld();
    const units: Entity[] = [];
    for (let i = 0; i < 6; i++) {
      units.push(place(w, 0, i % 2 ? 'kaelo' : 'pira', 2 + i * 2.5, 22));
      units.push(place(w, 1, i % 2 ? 'vey' : 'ombu', 2 + i * 2.5, 8));
    }
    // Lejos del rival para que nadie muera antes de la onda.
    const ev = triggerNow(w);
    const frozenIds = new Set(ev.filter((e) => e.type === 'frozen').map((e) => (e as { entityId: number }).entityId));
    for (const u of units) {
      if (u.dead) continue;
      expect(frozenIds.has(u.id)).toBe(true);
      expect(u.frozenTicks).toBeGreaterThan(0);
    }
    expect(units.some((u) => u.team === 0 && u.frozenTicks > 0)).toBe(true);
    expect(units.some((u) => u.team === 1 && u.frozenTicks > 0)).toBe(true);
  });

  it('5. las tropas de Llama Cobalto (hielo) son inmunes del todo', () => {
    const w = frostWorld(1, true); // con faros: Brontar tiene hacia dónde andar
    const nerea = place(w, 0, 'nerea', 5, 20);
    const brontar = place(w, 1, 'brontar', 9, 12);
    const kaelo = place(w, 0, 'kaelo', 13, 20);
    expect(isFrostImmune(w, nerea)).toBe(true);
    expect(isFrostImmune(w, brontar)).toBe(true);
    expect(isFrostImmune(w, kaelo)).toBe(false);
    const by = brontar.pos.y;
    const ev = triggerNow(w);
    const frozen = ev.filter((e) => e.type === 'frozen').map((e) => (e as { entityId: number }).entityId);
    expect(frozen).not.toContain(nerea.id);
    expect(frozen).not.toContain(brontar.id);
    expect(frozen).toContain(kaelo.id);
    expect(nerea.frozenTicks).toBe(0);
    expect(brontar.frozenTicks).toBe(0);
    // Brontar sigue andando hacia los faros durante la congelación de los demás.
    steps(w, 20);
    expect(brontar.pos.y).not.toBe(by);
  });

  it('6. cada tropa queda congelada exactamente 3 s (60 pasos)', () => {
    const w = frostWorld();
    const units = [place(w, 0, 'kaelo', 9, 15.5), place(w, 1, 'pira', 2, 3), place(w, 0, 'vey', 16, 27)];
    w.mapEvent!.nextAt = w.time;
    const frozenTicks = new Map<number, number>();
    for (let i = 0; i < 200; i++) {
      step(w);
      for (const u of units) if (u.frozenTicks > 0) frozenTicks.set(u.id, (frozenTicks.get(u.id) ?? 0) + 1);
    }
    for (const u of units) expect(frozenTicks.get(u.id)).toBe(Math.round(FROST.freeze / w.dt));
    expect(Math.round(FROST.freeze / w.dt)).toBe(60);
  });

  it('7 y 8. congelada no se mueve, no ataca ni usa habilidades; al terminar vuelve a la normalidad', () => {
    const w = frostWorld();
    // Kaelo pegado a un Ombú rival: sin congelación le pegaría cada 1,2 s.
    const kaelo = place(w, 0, 'kaelo', 9, 21.2);
    const ombu = place(w, 1, 'ombu', 9, 20.0);
    // Un Kaelo rival lejos, andando: comprobamos que no se mueve.
    const walker = place(w, 1, 'kaelo', 3.5, 11);
    place(w, 0, 'pira', 3.5, 17); // le da a quién perseguir (también se congela)
    w.mapEvent!.nextAt = w.time;
    // Avanza hasta que estén congelados.
    while (kaelo.frozenTicks === 0 || walker.frozenTicks === 0) step(w);
    const kaeloHp = kaelo.hp;
    const ombuHp = ombu.hp;
    const pos = { ...walker.pos };
    const retonos = () => w.entities.filter((e) => e.defId === 'retono').length;
    const before = retonos();
    const ombuState = JSON.stringify(ombu.abilities.map((a) => a.state));
    let attacks = 0;
    while (kaelo.frozenTicks > 0 || ombu.frozenTicks > 0 || walker.frozenTicks > 0) {
      step(w);
      const frozenIds = [kaelo, ombu, walker].filter((u) => u.frozenTicks > 0).map((u) => u.id);
      attacks += w.events.filter((e) => e.type === 'attack' && frozenIds.includes(e.sourceId)).length;
      if (walker.frozenTicks > 0) expect(walker.pos).toEqual(pos);
      if (ombu.frozenTicks > 0) {
        expect(retonos()).toBe(before); // los Brotes de Ombú no avanzan mientras está congelado
        expect(JSON.stringify(ombu.abilities.map((a) => a.state))).toBe(ombuState);
      }
      if (kaelo.frozenTicks > 0 && ombu.frozenTicks > 0) {
        expect(ombu.hp).toBe(ombuHp);
        expect(kaelo.hp).toBe(kaeloHp);
      }
    }
    expect(attacks).toBe(0);
    // Recuperación: vuelven a atacar y a andar.
    const ev = steps(w, 60);
    expect(ev.some((e) => e.type === 'attack' && e.sourceId === kaelo.id)).toBe(true);
    expect(walker.pos).not.toEqual(pos);
  });

  it('una tropa que muere congelada desaparece sin dejar estado colgado', () => {
    const w = frostWorld();
    const pira = place(w, 0, 'pira', 9, 20);
    w.mapEvent!.nextAt = w.time;
    while (pira.frozenTicks === 0) step(w);
    pira.hp = 1;
    const nerea = place(w, 1, 'nerea', 9, 14); // inmune: dispara a la Pira congelada
    let died = false;
    for (let i = 0; i < 60 && !died; i++) {
      const ev = steps(w, 1);
      died = ev.some((e) => e.type === 'death' && e.entityId === pira.id);
    }
    expect(died).toBe(true);
    expect(w.index.has(pira.id)).toBe(false);
    expect(nerea.frozenTicks).toBe(0);
    // Los pasos siguientes no fallan y no emiten "descongelada" para una tropa que ya no existe.
    const ev = steps(w, 80);
    expect(ev.some((e) => e.type === 'thawed' && e.entityId === pira.id)).toBe(false);
  });

  it('no se aplica dos veces en la misma activación ni se acumula', () => {
    const w = frostWorld();
    const k = place(w, 0, 'kaelo', 9, 20);
    const ev = triggerNow(w);
    expect(ev.filter((e) => e.type === 'frozen' && e.entityId === k.id)).toHaveLength(1);
    expect(k.frozenTicks).toBeLessThanOrEqual(60);
  });

  it('10. no cambia estadísticas ni la aleatoriedad del resto de la partida', () => {
    const plain = createMatch({ content, seed: 77, decks: [DECK, DECK] });
    const frost = createMatch({ content, seed: 77, decks: [DECK, DECK], mapEvent: 'frost' });
    // Mismo reparto de cartas y mismo generador principal: el evento usa el suyo propio.
    expect(frost.players).toEqual(plain.players);
    expect(frost.rng.next()).toBe(plain.rng.next());

    const w = frostWorld();
    const k = place(w, 0, 'kaelo', 9, 20);
    const stats = () => [k.maxHp, k.damage, k.attackInterval, k.range, k.baseMoveSpeed, k.areaRadius, k.modifiers.length];
    const before = stats();
    triggerNow(w);
    steps(w, 80);
    expect(stats()).toEqual(before);
  });

  it('la partida con Congelación sigue siendo determinista', () => {
    const play = () => {
      const w = frostWorld(42, true);
      const ais = [new RuleBasedAI(0, 'maestro', 7), new RuleBasedAI(1, 'guardian', 9)];
      for (let i = 0; i < 20 * 150; i++) step(w, ais.map((a) => a.decide(w)).filter((a) => a !== null));
      return JSON.stringify({ e: w.entities.map((e) => [e.defId, e.pos, e.hp, e.frozenTicks]), s: w.score, h: w.mapEvent!.history });
    };
    expect(play()).toEqual(play());
  });
});
