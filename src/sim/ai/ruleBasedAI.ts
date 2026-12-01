/**
 * IA rival basada en reglas. Juega con la misma API que el jugador (acciones de despliegue)
 * y solo mira información que un jugador también ve en pantalla.
 * Sus decisiones se basan en las estadísticas de los datos, no en nombres concretos,
 * así que sigue funcionando al añadir personajes nuevos.
 */
import { Rng } from '../core/rng';
import { isAlive } from '../entities';
import { clamp, dist, riverMid, toWorldY } from '../geometry';
import { checkDeploy } from '../systems/deploy';
import type { Action, CharacterDef, Entity, Team, Vec, World } from '../types';

export type Difficulty = 'aprendiz' | 'guardian' | 'maestro';

interface Profile {
  /** Segundos entre decisiones (mínimo, máximo). */
  think: [number, number];
  /** Lumbre a partir de la cual lanza un ataque. */
  attackAt: number;
  /** Elige respuestas según el tipo de amenaza. */
  smartCounters: boolean;
  /** Acompaña a sus tanques con apoyo a distancia. */
  supportPushes: boolean;
  /** Imprecisión al colocar (casillas). */
  jitter: number;
}

const PROFILES: Record<Difficulty, Profile> = {
  aprendiz: { think: [1.8, 2.8], attackAt: 9.6, smartCounters: false, supportPushes: false, jitter: 2 },
  guardian: { think: [1.0, 1.6], attackAt: 8.5, smartCounters: true, supportPushes: false, jitter: 1 },
  maestro: { think: [0.5, 0.9], attackAt: 7.5, smartCounters: true, supportPushes: true, jitter: 0.4 },
};

interface Option {
  index: number;
  def: CharacterDef;
}

const dps = (d: CharacterDef): number => (d.stats.damage / d.stats.attackInterval) * d.count;
const isRanged = (d: CharacterDef): boolean => d.stats.range >= 3;
const isTank = (d: CharacterDef): boolean => d.stats.hp * d.count >= 2000;

export class RuleBasedAI {
  private readonly rng: Rng;
  private readonly profile: Profile;
  private nextThink = 1.5;

  constructor(
    readonly team: Team,
    readonly difficulty: Difficulty,
    seed: number,
  ) {
    this.rng = new Rng(seed);
    this.profile = PROFILES[difficulty];
  }

  /** Devuelve como mucho una jugada por llamada. Llamar una vez por paso de simulación. */
  decide(world: World): Action | null {
    if (world.phase === 'ended' || world.time < this.nextThink) return null;
    this.nextThink = world.time + this.rng.range(...this.profile.think);

    const me = world.players[this.team];
    const options: Option[] = me.hand
      .map((id, index) => ({ index, def: world.content.characters[id] }))
      .filter((o) => o.def && o.def.cost <= me.energy);
    if (options.length === 0) return null;

    return this.defend(world, options) ?? this.support(world, options) ?? this.attack(world, options);
  }

  // ---------- Coordenadas locales: la IA razona como si jugase abajo ----------

  private localY(world: World, y: number): number {
    return toWorldY(world.arena, this.team, y);
  }

  private action(world: World, opt: Option, localPos: Vec): Action | null {
    const j = this.profile.jitter;
    const candidates: Vec[] = [
      { x: localPos.x + this.rng.range(-j, j), y: localPos.y + this.rng.range(-j / 2, j / 2) },
      localPos,
      { x: world.arena.width / 2, y: 21 },
    ];
    for (const c of candidates) {
      const x = clamp(c.x, 1, world.arena.width - 1);
      const y = toWorldY(world.arena, this.team, clamp(c.y, world.arena.deployLine + 0.2, world.arena.height - 1));
      if (checkDeploy(world, this.team, opt.index, x, y) === null) {
        return { type: 'deploy', team: this.team, handIndex: opt.index, x, y };
      }
    }
    return null;
  }

  // ---------- Defensa ----------

  private defend(world: World, options: Option[]): Action | null {
    const mid = riverMid(world.arena);
    const threats = world.entities.filter(
      (e) => e.team !== this.team && e.kind === 'unit' && isAlive(e) && this.localY(world, e.pos.y) > mid - 2.5,
    );
    if (threats.length === 0) return null;

    // La amenaza principal es la que está más cerca de mis estructuras.
    const main = threats.reduce((a, b) => (this.localY(world, a.pos.y) > this.localY(world, b.pos.y) ? a : b));
    const group = threats.filter((t) => dist(t.pos, main.pos) < 3);
    const groupValue = group.reduce((s, t) => s + (world.content.characters[t.defId]?.cost ?? 0) / (world.content.characters[t.defId]?.count ?? 1), 0);
    // No gastar en amenazas mínimas si la Lumbre va justa.
    if (groupValue < 2 && world.players[this.team].energy < 6) return null;

    const scored = options
      .map((o) => ({ o, s: this.counterScore(world, o.def, main, group) }))
      .filter((x) => x.s > -Infinity)
      .sort((a, b) => b.s - a.s);
    if (scored.length === 0) return null;
    const pick = this.profile.smartCounters ? scored[0].o : this.rng.pick(scored).o;

    const tLocalY = this.localY(world, main.pos.y);
    if (pick.def.kind === 'building') {
      return this.action(world, pick, { x: clamp((main.pos.x + world.arena.width / 2) / 2, 4, 14), y: 21.5 });
    }
    const behind = isRanged(pick.def) ? 4 : 1.8;
    return this.action(world, pick, { x: main.pos.x, y: tLocalY + behind });
  }

  /** Puntuación genérica de una carta como respuesta a una amenaza, a partir de sus estadísticas. */
  private counterScore(world: World, def: CharacterDef, main: Entity, group: Entity[]): number {
    if (def.stats.onlyStructures) return -Infinity;
    const threatDef = world.content.characters[main.defId];
    if (main.flying && !def.stats.targetsAir) return -Infinity;
    let s = 0;
    if (group.length >= 3 && def.stats.areaRadius > 0) s += 4;
    if (group.length >= 3 && def.count > 1) s -= 1;
    if (threatDef && isTank(threatDef)) s += dps(def) / 50 + (def.kind === 'building' ? 1.5 : 0);
    if (threatDef?.stats.onlyStructures && def.kind === 'building') s += 2;
    if (threatDef && isRanged(threatDef) && world.rules.moveSpeeds[def.stats.moveSpeed] >= 1.5) s += 1.5;
    if (!this.profile.smartCounters) s = 0;
    return s - def.cost * 0.3 + this.rng.range(0, 0.5);
  }

  // ---------- Apoyo a un empuje propio ----------

  private support(world: World, options: Option[]): Action | null {
    if (!this.profile.supportPushes) return null;
    const tank = world.entities.find((e) => {
      const d = world.content.characters[e.defId];
      return e.team === this.team && e.kind === 'unit' && isAlive(e) && d && isTank(d) && this.localY(world, e.pos.y) < 22;
    });
    if (!tank) return null;
    const ranged = options.filter((o) => o.def.kind === 'unit' && isRanged(o.def));
    if (ranged.length === 0) return null;
    const opt = this.rng.pick(ranged);
    const tLocal = this.localY(world, tank.pos.y);
    return this.action(world, opt, { x: tank.pos.x, y: Math.max(world.arena.deployLine + 0.5, tLocal + 2.5) });
  }

  // ---------- Ataque ----------

  private attack(world: World, options: Option[]): Action | null {
    const me = world.players[this.team];
    const full = me.energy >= world.rules.energy.max - 0.05;
    if (me.energy < this.profile.attackAt && !full) return null;

    const units = options.filter((o) => o.def.kind === 'unit');
    const pool = units.length ? units : options;
    let opt: Option;
    if (this.difficulty === 'maestro') {
      // Prefiere abrir con un tanque y dejar el apoyo para cuando cruce.
      opt = pool.find((o) => isTank(o.def)) ?? this.rng.pick(pool);
    } else {
      opt = full ? pool.reduce((a, b) => (a.def.cost <= b.def.cost ? a : b)) : this.rng.pick(pool);
    }

    const lane = this.weakerEnemyLane(world);
    const laneX = world.arena.bridges[lane]?.x ?? world.arena.width / 2;
    if (opt.def.kind === 'building') return this.action(world, opt, { x: world.arena.width / 2, y: 21.5 });
    const slow = world.rules.moveSpeeds[opt.def.stats.moveSpeed] <= 0.9;
    return this.action(world, opt, { x: laneX, y: slow ? 25.8 : 18 });
  }

  private weakerEnemyLane(world: World): 0 | 1 {
    const enemy = (1 - this.team) as Team;
    const hp = (lane: 0 | 1): number => {
      const post = world.entities.find((e) => e.team === enemy && e.structureType === 'post' && e.lane === lane);
      return post ? post.hp : 0;
    };
    const [a, b] = [hp(0), hp(1)];
    if (a === 0 || b === 0) return a === 0 ? 0 : 1; // carril abierto: ir a por el Gran Faro
    if (Math.abs(a - b) < 200) return this.rng.next() < 0.5 ? 0 : 1;
    return a < b ? 0 : 1;
  }
}
