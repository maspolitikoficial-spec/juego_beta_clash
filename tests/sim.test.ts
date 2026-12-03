import { describe, expect, it } from 'vitest';
import { STARTER_DECK } from '../src/data/decks';
import { loadGameContent } from '../src/data/loadContent';
import { RuleBasedAI, checkDeploy, createMatch, step, type Entity, type Team, type World } from '../src/sim';
import { spawnCharacter } from '../src/sim/entities';
import { dealDamage } from '../src/sim/systems/damage';

const content = loadGameContent();
const DECK = Object.values(content.characters).filter((c) => !c.token).map((c) => c.id);

function newWorld(opts: { seed?: number; structures?: boolean } = {}): World {
  return createMatch({ content, seed: opts.seed ?? 1, decks: [DECK, DECK], withStructures: opts.structures });
}

/** Coloca una unidad ya desplegada (sin el segundo de espera). */
function place(world: World, team: Team, id: string, x: number, y: number): Entity {
  const e = spawnCharacter(world, team, content.characters[id], { x, y }, world.nextId++);
  e.deployTimer = 0;
  return e;
}

function run(world: World, seconds: number): void {
  const ticks = Math.round(seconds / world.dt);
  for (let i = 0; i < ticks && world.phase !== 'ended'; i++) step(world);
}

/** Pone una carta concreta en la mano del jugador para poder jugarla. */
function forceHand(world: World, team: Team, id: string): number {
  world.players[team].hand[0] = id;
  return 0;
}

describe('contenido', () => {
  it('el mazo principal son los seis Guardianes y las invocaciones no son cartas', () => {
    for (const id of STARTER_DECK) expect(content.characters[id]?.token).toBe(false);
    expect(content.characters.retono.token).toBe(true);
    expect(DECK).not.toContain('retono');
  });
});

describe('determinismo', () => {
  it('la misma semilla y las mismas acciones producen la misma partida', () => {
    const play = () => {
      const w = newWorld({ seed: 42 });
      const ais = [new RuleBasedAI(0, 'maestro', 7), new RuleBasedAI(1, 'guardian', 9)];
      for (let i = 0; i < 20 * 90; i++) {
        const actions = ais.map((ai) => ai.decide(w)).filter((a) => a !== null);
        step(w, actions);
      }
      return JSON.stringify({ e: w.entities.map((e) => [e.defId, e.pos, e.hp]), p: w.players, s: w.score });
    };
    expect(play()).toEqual(play());
  });
});

describe('Lumbre y despliegue', () => {
  it('regenera 1 cada 2,7 s y se duplica en el Crepúsculo', () => {
    const w = newWorld();
    w.players[0].energy = 0;
    run(w, 2.7);
    expect(w.players[0].energy).toBeCloseTo(1, 1);
    w.tick = Math.round(130 / w.dt); // saltamos al último minuto
    w.players[0].energy = 0;
    run(w, 2.7);
    expect(w.players[0].energy).toBeCloseTo(2, 1);
    expect(w.doubleEnergy).toBe(true);
  });

  it('rechaza jugadas sin Lumbre o fuera de la zona propia', () => {
    const w = newWorld();
    const i = forceHand(w, 0, 'brontar'); // cuesta 5 (decisión del usuario, antes 6)
    expect(checkDeploy(w, 0, i, 9, 10)).toBe('zone');
    w.players[0].energy = 4;
    expect(checkDeploy(w, 0, i, 9, 20)).toBe('energy');
    w.players[0].energy = 5;
    expect(checkDeploy(w, 0, i, 9, 20)).toBeNull();
  });

  it('al jugar una carta entra la siguiente de la cola y la jugada va al final', () => {
    const w = newWorld();
    const p = w.players[0];
    const played = p.hand[0];
    const next = p.queue[0];
    p.energy = 10;
    step(w, [{ type: 'deploy', team: 0, handIndex: 0, x: 9, y: 20 }]);
    expect(p.hand[0]).toBe(next);
    expect(p.queue[p.queue.length - 1]).toBe(played);
  });

  it('los Hermanos Hollín llegan tres y tardan 1 s en activarse', () => {
    const w = newWorld();
    const i = forceHand(w, 0, 'hollin');
    step(w, [{ type: 'deploy', team: 0, handIndex: i, x: 9, y: 20 }]);
    const squad = w.entities.filter((e) => e.defId === 'hollin');
    expect(squad).toHaveLength(3);
    expect(squad.every((e) => e.deployTimer > 0)).toBe(true);
    run(w, 1.05);
    expect(squad.every((e) => e.deployTimer === 0)).toBe(true);
  });
});

describe('movimiento', () => {
  it('las unidades terrestres solo cruzan la Grieta por los puentes', () => {
    const w = newWorld();
    const k = place(w, 0, 'kaelo', 9, 20);
    const { top, bottom } = w.arena.river;
    for (let i = 0; i < 20 * 25; i++) {
      step(w);
      if (k.dead) break;
      if (k.pos.y > top && k.pos.y < bottom) {
        const onBridge = w.arena.bridges.some((b) => Math.abs(k.pos.x - b.x) <= b.halfWidth);
        expect(onBridge).toBe(true);
      }
    }
    expect(k.pos.y).toBeLessThan(top); // ha cruzado al lado rival
  });
});

describe('habilidades', () => {
  it('Brontar ignora a las unidades y va a por las estructuras', () => {
    const w = newWorld();
    const b = place(w, 0, 'brontar', 3.5, 18);
    place(w, 1, 'kaelo', 3.5, 16.8);
    run(w, 2);
    const t = w.index.get(b.targetId ?? -1);
    expect(t?.kind).toBe('structure');
  });

  it('Kaelo acumula daño con golpes seguidos al mismo objetivo', () => {
    const w = newWorld({ structures: false });
    const k = place(w, 0, 'kaelo', 9, 20);
    const dummy = place(w, 1, 'brontar', 9, 21.3);
    dummy.hp = dummy.maxHp = 99999;
    dummy.baseMoveSpeed = 0;
    const hits: number[] = [];
    for (let i = 0; i < 20 * 6; i++) {
      step(w);
      for (const ev of w.events) if (ev.type === 'damage' && ev.targetId === dummy.id) hits.push(Math.round(ev.amount * 10) / 10);
    }
    const b = content.characters.kaelo.stats.damage;
    expect(hits.slice(0, 5)).toEqual([b, b * 1.15, b * 1.3, b * 1.45, b * 1.45].map((v) => expect.closeTo(v, 0)));
    expect(k.dead).toBe(false);
  });

  it('Nerea hace +50 % en el primer disparo a cada objetivo nuevo', () => {
    const w = newWorld({ structures: false });
    place(w, 0, 'nerea', 9, 24);
    const dummy = place(w, 1, 'brontar', 9, 18);
    dummy.hp = dummy.maxHp = 99999;
    dummy.baseMoveSpeed = 0;
    const hits: number[] = [];
    for (let i = 0; i < 20 * 6; i++) {
      step(w);
      for (const ev of w.events) if (ev.type === 'damage' && ev.targetId === dummy.id) hits.push(Math.round(ev.amount));
    }
    const base = content.characters.nerea.stats.damage;
    expect(hits.slice(0, 3)).toEqual([base * 1.5, base, base]);
  });

  it('Pira deja suelo ardiente en su tercer impacto', () => {
    const w = newWorld({ structures: false });
    place(w, 0, 'pira', 9, 24);
    const dummy = place(w, 1, 'brontar', 9, 19.5);
    dummy.hp = dummy.maxHp = 99999;
    dummy.baseMoveSpeed = 0;
    let zones = 0;
    let areaHits = 0;
    for (let i = 0; i < 20 * 7; i++) {
      step(w);
      for (const ev of w.events) {
        if (ev.type === 'zone') zones++;
        if (ev.type === 'area') areaHits++;
      }
    }
    expect(areaHits).toBeGreaterThanOrEqual(3);
    expect(zones).toBe(Math.floor(areaHits / 3));
  });

  it('Brontar lanza un pulso al perder cada 25 % de vida (máximo 3)', () => {
    const w = newWorld({ structures: false });
    const b = place(w, 0, 'brontar', 9, 20);
    b.baseMoveSpeed = 0;
    const pulses: number[] = [];
    // Fracciones de su vida máxima (lee el dato real): acumula 22 % · 28 % · 53 % · 78 % · 94 %.
    const H = b.maxHp;
    for (const frac of [0.22, 0.06, 0.25, 0.25, 0.16]) {
      w.events = [];
      dealDamageForTest(w, b, frac * H);
      pulses.push(w.events.filter((e) => e.type === 'pulse').length);
    }
    // 22 % nada · 28 % pulso · 53 % pulso · 78 % pulso · 94 % ya no (máximo 3)
    expect(pulses).toEqual([0, 1, 1, 1, 0]);
  });

  it('Hermanos Hollín: al caer uno, los demás aceleran', () => {
    const w = newWorld({ structures: false });
    const sq = w.nextId++;
    const brothers = [0, 1, 2].map((i) => {
      const e = spawnCharacter(w, 0, content.characters.hollin, { x: 7 + i, y: 25 }, sq);
      e.deployTimer = 0;
      return e;
    });
    brothers[0].hp = 0;
    step(w);
    expect(brothers[1].modifiers.some((m) => m.key === 'squadHaste')).toBe(true);
    expect(brothers[2].modifiers.some((m) => m.key === 'squadHaste')).toBe(true);
  });

  it('la Atalaya ralentiza a los enemigos cercanos y se desgasta con el tiempo', () => {
    const w = newWorld({ structures: false });
    const a = place(w, 0, 'atalaya', 9, 22);
    const k = place(w, 1, 'kaelo', 9, 19.5);
    step(w);
    expect(k.modifiers.some((m) => m.key === 'slowAura')).toBe(true);
    const before = a.hp;
    k.dead = true; // lo retiramos para medir solo el desgaste
    k.hp = 0;
    run(w, 10);
    expect(before - a.hp).toBeCloseTo((a.maxHp / 40) * 10, 0);
  });
});

describe('Ombú y Vey', () => {
  it('Ombú hace brotar un Retoño cada 7,5 s y tres al morir', () => {
    const w = newWorld({ structures: false });
    const o = place(w, 0, 'ombu', 9, 25);
    o.baseMoveSpeed = 0;
    run(w, 7.0);
    expect(w.entities.filter((e) => e.defId === 'retono')).toHaveLength(0);
    run(w, 0.6);
    expect(w.entities.filter((e) => e.defId === 'retono')).toHaveLength(1);
    o.hp = 0;
    step(w);
    expect(w.entities.filter((e) => e.defId === 'retono')).toHaveLength(4);
  });

  it('Vey es invisible hasta su primer golpe y salta sobre el tirador más cercano', () => {
    const w = newWorld({ structures: false });
    const nerea = place(w, 1, 'nerea', 9, 19);
    nerea.baseMoveSpeed = 0;
    const kaelo = place(w, 1, 'kaelo', 11, 21);
    kaelo.baseMoveSpeed = 0;
    const vey = spawnCharacter(w, 0, content.characters.vey, { x: 9, y: 23 }, w.nextId++);
    let leaped = false;
    for (let i = 0; i < 25; i++) {
      step(w);
      if (w.events.some((e) => e.type === 'leap')) leaped = true;
    }
    expect(leaped).toBe(true);
    expect(Math.hypot(vey.pos.x - nerea.pos.x, vey.pos.y - nerea.pos.y)).toBeLessThan(1.2);
    // Nadie del rival puede apuntarle mientras es invisible.
    for (let i = 0; i < 5; i++) {
      step(w);
      if (!vey.stealthed) break;
      expect(w.entities.filter((e) => e.team === 1).every((e) => e.targetId !== vey.id)).toBe(true);
    }
    run(w, 3);
    expect(vey.stealthed).toBe(false);
    expect(nerea.hp).toBeLessThan(nerea.maxHp);
  });
});

describe('estructuras y victoria', () => {
  it('apagar un Farol suma un punto y da Rescoldo al defensor', () => {
    const w = newWorld();
    const post = w.entities.find((e) => e.team === 1 && e.structureType === 'post' && e.lane === 0)!;
    w.players[1].energy = 3;
    post.hp = 0;
    step(w);
    expect(w.score).toEqual([1, 0]);
    expect(w.players[1].energy).toBeGreaterThanOrEqual(5);
  });

  it('apagar el Gran Faro da la victoria inmediata', () => {
    const w = newWorld();
    const core = w.entities.find((e) => e.team === 1 && e.structureType === 'core')!;
    core.hp = 0;
    step(w);
    expect(w.phase).toBe('ended');
    expect(w.result?.winner).toBe(0);
    expect(w.result?.reason).toBe('core');
  });

  it('empate al acabar el tiempo: Noche Cerrada y desempate por vida de los faros', () => {
    const w = newWorld();
    w.tick = Math.round(w.rules.matchDuration / w.dt) - 1;
    step(w);
    expect(w.phase).toBe('overtime');
    const post = w.entities.find((e) => e.team === 1 && e.structureType === 'post')!;
    post.hp -= 500;
    w.tick = Math.round((w.rules.matchDuration + w.rules.overtimeDuration) / w.dt) - 1;
    step(w);
    expect(w.result?.reason).toBe('tiebreak');
    expect(w.result?.winner).toBe(0);
  });

  it('en Noche Cerrada el primer faro apagado decide la partida', () => {
    const w = newWorld();
    w.phase = 'overtime';
    const post = w.entities.find((e) => e.team === 0 && e.structureType === 'post')!;
    post.hp = 0;
    step(w);
    expect(w.result).toMatchObject({ winner: 1, reason: 'overtime' });
  });
});

describe('IA', () => {
  it('una partida completa entre IAs termina con un resultado válido', () => {
    const w = newWorld({ seed: 3 });
    const ais = [new RuleBasedAI(0, 'guardian', 1), new RuleBasedAI(1, 'guardian', 2)];
    let guard = 0;
    while (w.phase !== 'ended' && guard++ < 20 * 400) {
      step(w, ais.map((ai) => ai.decide(w)).filter((a) => a !== null));
    }
    expect(w.phase).toBe('ended');
    expect([0, 1, -1]).toContain(w.result?.winner);
    expect(w.players[0].stats.deployed).toBeGreaterThan(5);
  });
});

/** Aplica daño por el mismo camino que el combate. */
function dealDamageForTest(w: World, target: Entity, amount: number): void {
  dealDamage(w, target, amount, { team: target.team === 0 ? 1 : 0, sourceId: null });
}

describe('Pira: daño de área al 20 %', () => {
  it('el objetivo recibe el golpe entero y los demás del círculo el 20 %', async () => {
    const { resolveHit } = await import('../src/sim/systems/damage');
    const w = newWorld({ structures: false });
    const a = place(w, 1, 'kaelo', 9, 10);
    const b = place(w, 1, 'nerea', 9.5, 10);
    const pira = content.characters.pira;
    expect(pira.stats.range).toBe(4);
    expect(pira.stats.splashFraction).toBe(0.2);
    const ha = a.hp;
    const hb = b.hp;
    resolveHit(w, { sourceId: 999, sourceDefId: 'pira', team: 0, damage: 165, empowered: false, areaRadius: pira.stats.areaRadius, targetsAir: true, onlyStructures: false }, a, { ...a.pos });
    expect(ha - a.hp).toBeCloseTo(165, 6);
    expect(hb - b.hp).toBeCloseTo(33, 6);
  });
});

describe('Ajustes del usuario: Brontar, Retoños y Vey', () => {
  it('Brontar al morir congela a las tropas cercanas: −50 % movimiento y ataque durante 3,5 s', () => {
    const w = newWorld({ structures: false });
    const br = place(w, 0, 'brontar', 9, 12);
    const near = place(w, 1, 'kaelo', 10.5, 12);
    const far = place(w, 1, 'nerea', 9, 20);
    const baseInterval = near.attackInterval;
    dealDamage(w, br, br.hp + 1, { team: 1, sourceId: near.id, empowered: false });
    step(w);
    const mods = (e: Entity) => e.modifiers.filter((m) => m.key.startsWith('deathFrost'));
    expect(mods(near).map((m) => [m.stat, m.multiplier])).toEqual([['moveSpeed', 0.5], ['attackSpeed', 0.5]]);
    expect(mods(far)).toHaveLength(0);
    expect(baseInterval).toBe(content.characters.kaelo.stats.attackInterval);
    run(w, 3.0);
    expect(mods(near).length).toBe(2);
    run(w, 0.6);
    expect(mods(near).length).toBe(0);
  });
  it('Retoño hace 44 de daño (+10 %) y Vey se mueve un 10 % más rápido', () => {
    expect(content.characters.retono.stats.damage).toBe(44);
    const w = newWorld({ structures: false });
    const v = place(w, 0, 'vey', 5, 5);
    expect(v.baseMoveSpeed).toBeCloseTo(content.rules.moveSpeeds.fast * 1.1, 9);
  });
});
