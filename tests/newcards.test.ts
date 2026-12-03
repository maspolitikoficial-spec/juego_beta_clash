/** Cartas nuevas del usuario: Eclipse (hechizo), Torreta de Cristal (defensa) y ajustes de Ombú y Vey. */
import { describe, expect, it } from 'vitest';
import { STARTER_DECK } from '../src/data/decks';
import { loadGameContent } from '../src/data/loadContent';
import { checkDeploy, createMatch, step, type Entity, type Team, type World } from '../src/sim';
import { spawnCharacter } from '../src/sim/entities';
import { dealDamage } from '../src/sim/systems/damage';

const content = loadGameContent();

function newWorld(): World {
  const w = createMatch({ content, seed: 3, decks: [STARTER_DECK, STARTER_DECK], withStructures: false, mapEvent: null });
  w.players[0].energy = 10;
  w.players[1].energy = 10;
  return w;
}
function place(world: World, team: Team, id: string, x: number, y: number): Entity {
  const e = spawnCharacter(world, team, content.characters[id], { x, y }, world.nextId++);
  e.deployTimer = 0;
  return e;
}
const ticks = (w: World, s: number) => Math.round(s / w.dt);
function run(world: World, seconds: number): void {
  for (let i = 0; i < ticks(world, seconds); i++) step(world);
}
function cast(world: World, team: Team, x: number, y: number): void {
  world.players[team].hand[0] = 'eclipse';
  step(world, [{ type: 'deploy', team, handIndex: 0, x, y }]);
}

describe('Mazo de 8', () => {
  it('los seis Guardianes, Eclipse y la Torreta de Cristal', () => {
    expect(STARTER_DECK).toHaveLength(8);
    expect(content.characters.eclipse.kind).toBe('spell');
    expect(content.characters.torreta.kind).toBe('building');
  });
});

describe('Eclipse', () => {
  it('cuesta 5 y se puede lanzar en cualquier punto de la arena, también en el campo rival', () => {
    const w = newWorld();
    expect(content.characters.eclipse.cost).toBe(5);
    w.players[0].hand[0] = 'eclipse';
    expect(checkDeploy(w, 0, 0, 9, 5)).toBeNull();
  });

  it('quita el 25 % de la vida actual solo a las tropas enemigas de su radio 4', () => {
    const w = newWorld();
    const a = place(w, 1, 'kaelo', 9, 10);
    a.hp = 1000;
    const out = place(w, 1, 'nerea', 9 + 4 + 0.4 + 0.5, 10); // fuera del radio
    const mine = place(w, 0, 'pira', 9.5, 10);
    const hpOut = out.hp, hpMine = mine.hp;
    cast(w, 0, 9, 10);
    expect(a.hp).toBeCloseTo(750, 6);
    expect(out.hp).toBe(hpOut);
    expect(mine.hp).toBe(hpMine);
  });

  it('inmóviles 5 s; sin atacar los 3 primeros y pueden atacar los 2 últimos', () => {
    const w = newWorld();
    const foe = place(w, 1, 'kaelo', 9, 14);
    cast(w, 0, 9, 14);
    expect(foe.heldTicks).toBe(ticks(w, 5) - 1);
    expect(foe.disarmTicks).toBe(ticks(w, 3) - 1);
    const p0 = { ...foe.pos };
    run(w, 2.9);
    expect(foe.pos).toEqual(p0);
    expect(foe.disarmTicks).toBeGreaterThan(0);
    run(w, 0.2);
    expect(foe.disarmTicks).toBe(0);
    expect(foe.heldTicks).toBeGreaterThan(0);
    run(w, 1.85);
    expect(foe.pos).toEqual(p0);
    run(w, 0.5);
    expect(foe.heldTicks).toBe(0);
  });

  it('sin poder atacar durante 3 s aunque tenga un enemigo al lado', () => {
    const w = newWorld();
    place(w, 1, 'kaelo', 9, 14);
    const target = place(w, 0, 'torreta', 9, 15.5); // estática: no se aleja
    cast(w, 0, 9, 14);
    const hp = target.hp;
    run(w, 2.8);
    expect(target.hp).toBe(hp);
    run(w, 2);
    expect(target.hp).toBeLessThan(hp);
  });

  it('no afecta a faros ni edificios', () => {
    const w = createMatch({ content, seed: 3, decks: [STARTER_DECK, STARTER_DECK], mapEvent: null });
    w.players[0].energy = 10;
    const tower = place(w, 1, 'torreta', 9, 8);
    const post = w.entities.find((e) => e.team === 1 && e.structureType === 'post')!;
    const hpT = tower.hp, hpP = post.hp;
    cast(w, 0, post.pos.x, post.pos.y);
    cast(w, 0, 9, 8);
    expect(post.hp).toBe(hpP);
    expect(tower.hp).toBeCloseTo(hpT, 6);
  });
});

describe('Torreta de Cristal', () => {
  it('1.200 de vida, 168 de daño por segundo, no caduca y no ataca a unidades aéreas', () => {
    const t = content.characters.torreta;
    expect(t.cost).toBe(4);
    expect(t.stats.hp).toBe(1200);
    expect(t.stats.damage / t.stats.attackInterval).toBe(168);
    expect(t.stats.lifetime).toBeUndefined();
    expect(t.stats.targetsAir).toBe(false);
    const w = newWorld();
    const tower = place(w, 0, 'torreta', 9, 25);
    run(w, 60);
    expect(tower.hp).toBe(1200);
  });

  it('dispara a las tropas terrestres enemigas a su alcance', () => {
    const w = newWorld();
    place(w, 0, 'torreta', 9, 25);
    const foe = place(w, 1, 'brontar', 9, 21);
    const hp = foe.hp;
    run(w, 3);
    expect(foe.hp).toBeLessThan(hp);
  });
});

describe('Ombú y Vey', () => {
  it('Ombú recibe un 10 % menos de daño de los ataques', () => {
    const w = newWorld();
    const o = place(w, 0, 'ombu', 9, 25);
    dealDamage(w, o, 100, { team: 1, sourceId: null });
    expect(o.hp).toBeCloseTo(content.characters.ombu.stats.hp - 90, 6);
  });
  it('los eventos y hechizos por porcentaje no se rebajan', () => {
    const w = newWorld();
    const o = place(w, 1, 'ombu', 9, 10);
    const hp = o.hp;
    cast(w, 0, 9, 10);
    expect(o.hp).toBeCloseTo(hp * 0.75, 6);
  });
  it('Vey se mueve un 20 % más rápido', () => {
    expect(content.characters.vey.stats.moveSpeedMultiplier).toBe(1.2);
  });
});
