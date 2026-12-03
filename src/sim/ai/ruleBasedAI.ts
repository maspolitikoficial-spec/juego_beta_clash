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
import { cloneWorld } from '../core/world';
import { step } from '../core/step';
import type { Action, CharacterDef, Entity, Team, Vec, World } from '../types';
import trained from './maestro-tuning.json';

/**
 * Números con los que decide la IA. Los de Aprendiz y Guardián son los de siempre; los del Maestro salen del
 * entrenamiento por autojuego (tools/train-ai.ts → maestro-tuning.json): miles de partidas contra sí misma en las
 * cinco arenas, quedándose con los cambios que ganan más.
 */
export interface Tuning {
  /** Segundos de simulación con los que prueba cada jugada. */
  horizon: number;
  /** Cuánta vida de tropa "vale" un punto de Lumbre al comparar jugadas. */
  elixirHp: number;
  /** Peso de la vida del Gran Faro, de los faros laterales y de las tropas al valorar la partida. */
  wCore: number;
  wPost: number;
  wUnit: number;
  /** Valor de cada punto de marcador. */
  wScore: number;
  /** No responde a amenazas por debajo de este valor si tiene menos Lumbre que `minThreatEnergy`. */
  minThreatValue: number;
  minThreatEnergy: number;
  /** Distancia (casillas) a la que coloca su respuesta detrás de la amenaza: a distancia y cuerpo a cuerpo. */
  rangedBehind: number;
  meleeBehind: number;
  /** Distancia del apoyo detrás de su tanque. */
  supportOffset: number;
  /** Contraataque: vida mínima del grupo propio y Lumbre mínima. */
  counterPushHp: number;
  counterPushEnergy: number;
  /** Lumbre de margen para abrir con tanque. */
  tankMargin: number;
  /** Fila (casillas desde su lado) donde suelta las tropas lentas y las rápidas al atacar. */
  slowY: number;
  fastY: number;
  /** Diferencia de vida entre faros rivales por debajo de la cual elige carril al azar. */
  laneTie: number;
}

export const DEFAULT_TUNING: Tuning = {
  horizon: 4, elixirHp: 260, wCore: 3, wPost: 1.5, wUnit: 0.6, wScore: 3000, minThreatValue: 2, minThreatEnergy: 6,
  rangedBehind: 4, meleeBehind: 1.8, supportOffset: 2.5, counterPushHp: 1200, counterPushEnergy: 5, tankMargin: 1.5,
  slowY: 25.8, fastY: 18, laneTie: 200,
};

/** Valores entrenados del Maestro (si el archivo falta o está incompleto, se usan los de siempre). */
export const MAESTRO_TUNING: Tuning = { ...DEFAULT_TUNING, ...(trained as { tuning?: Partial<Tuning> }).tuning };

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
  /**
   * Hasta dónde deja entrar a una amenaza antes de responder (casillas desde el centro del río hacia su campo).
   * Responder demasiado pronto, unidad a unidad, gasta la Lumbre sin la ayuda de los faros.
   */
  defendDepth: number;
  /** Probabilidad (0–1) de probar sus respuestas simulando unos segundos antes de jugar. */
  lookahead: number;
  tuning: Tuning;
}

// Dificultad subida dos veces un ~20 % (peticiones del usuario): piensa más rápido, ataca antes, coloca con más
// precisión, apoya sus empujes y responde mejor.
const PROFILES: Record<Difficulty, Profile> = {
  aprendiz: { think: [1.15, 1.8], attackAt: 9, smartCounters: false, supportPushes: true, jitter: 1.3, defendDepth: -2.5, lookahead: 0.3, tuning: DEFAULT_TUNING },
  guardian: { think: [0.64, 1.04], attackAt: 7.8, smartCounters: true, supportPushes: true, jitter: 0.6, defendDepth: -1, lookahead: 0.55, tuning: DEFAULT_TUNING },
  maestro: { think: [0.32, 0.58], attackAt: (trained as { attackAt?: number }).attackAt ?? 7.3, smartCounters: true, supportPushes: true, jitter: 0.24, defendDepth: (trained as { defendDepth?: number }).defendDepth ?? 1, lookahead: 1, tuning: MAESTRO_TUNING },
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
    /** Solo para el entrenamiento: sustituye números del perfil. */
    override?: { tuning?: Partial<Tuning>; attackAt?: number; defendDepth?: number },
  ) {
    this.rng = new Rng(seed);
    const p = PROFILES[difficulty];
    this.profile = override
      ? { ...p, attackAt: override.attackAt ?? p.attackAt, defendDepth: override.defendDepth ?? p.defendDepth, tuning: { ...p.tuning, ...override.tuning } }
      : p;
  }

  private get T(): Tuning {
    return this.profile.tuning;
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

    // Los hechizos van aparte: las tropas y defensas no los consideran al elegir qué soltar.
    const spells = options.filter((o) => o.def.kind === 'spell');
    const cards = options.filter((o) => o.def.kind !== 'spell');
    const cast = this.castSpell(world, spells);
    if (cast) return cast;
    if (cards.length === 0) return null;
    return this.defend(world, cards) ?? this.support(world, cards) ?? this.attack(world, cards);
  }

  /**
   * Hechizos de zona (Eclipse): busca el punto que atrapa más valor enemigo (coste de las tropas y vida que quitaría).
   * Lo lanza si vale la pena: un empuje cerca de sus faros o un grupo caro. El Aprendiz lo usa peor (umbral más alto).
   */
  private castSpell(world: World, spells: Option[]): Action | null {
    if (spells.length === 0) return null;
    const opt = spells[0];
    const sp = opt.def.spell;
    if (!sp) return null;
    const enemies = world.entities.filter((e) => e.team !== this.team && e.kind === 'unit' && isAlive(e) && e.deployTimer <= 0 && e.heldTicks <= 0);
    if (enemies.length === 0) return null;
    const mid = riverMid(world.arena);
    let best: { pos: Vec; v: number } | null = null;
    for (const c of enemies) {
      const inside = enemies.filter((e) => dist(e.pos, c.pos) <= sp.radius - 0.5 + e.radius);
      let v = 0;
      for (const e of inside) {
        const d = world.content.characters[e.defId];
        v += (d ? d.cost / d.count : 1) + (e.hp * sp.currentHpFraction) / 400;
        // Vale más si está entrando en mi campo (lo frena bajo mis faros).
        if (this.localY(world, e.pos.y) > mid) v += 1;
      }
      if (!best || v > best.v) best = { pos: { ...c.pos }, v };
    }
    const threshold = this.difficulty === 'aprendiz' ? 11 : this.difficulty === 'guardian' ? 9 : 8;
    if (!best || best.v < threshold) return null;
    if (checkDeploy(world, this.team, opt.index, best.pos.x, best.pos.y) !== null) return null;
    return { type: 'deploy', team: this.team, handIndex: opt.index, x: best.pos.x, y: best.pos.y };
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
      (e) => e.team !== this.team && e.kind === 'unit' && isAlive(e) && this.localY(world, e.pos.y) > mid + this.profile.defendDepth,
    );
    if (threats.length === 0) return null;

    // La amenaza principal es la que está más cerca de mis estructuras.
    const main = threats.reduce((a, b) => (this.localY(world, a.pos.y) > this.localY(world, b.pos.y) ? a : b));
    const group = threats.filter((t) => dist(t.pos, main.pos) < 3);
    const groupValue = group.reduce((s, t) => s + (world.content.characters[t.defId]?.cost ?? 0) / (world.content.characters[t.defId]?.count ?? 1), 0);
    // No gastar en amenazas mínimas si la Lumbre va justa.
    if (groupValue < this.T.minThreatValue && world.players[this.team].energy < this.T.minThreatEnergy) return null;

    const scored = options
      .map((o) => ({ o, s: this.counterScore(world, o.def, main, group) }))
      .filter((x) => x.s > -Infinity)
      .sort((a, b) => b.s - a.s);
    if (scored.length === 0) return null;
    // El Maestro prueba cada respuesta posible simulando unos segundos y se queda con la que mejor deja la partida.
    if (this.profile.lookahead > 0 && this.rng.next() < this.profile.lookahead) {
      const best = this.plan(world, scored.map((x) => x.o), main);
      if (best !== undefined) return best;
    }
    const pick = this.profile.smartCounters ? scored[0].o : this.rng.pick(scored).o;

    const tLocalY = this.localY(world, main.pos.y);
    if (pick.def.kind === 'building') {
      return this.action(world, pick, { x: clamp((main.pos.x + world.arena.width / 2) / 2, 4, 14), y: 21.5 });
    }
    const behind = isRanged(pick.def) ? this.T.rangedBehind : this.T.meleeBehind;
    return this.action(world, pick, { x: main.pos.x, y: tLocalY + behind });
  }

  /** Valor de la partida para este equipo: vida de faros (pesa mucho) y vida de tropas, propia menos rival. */
  private value(w: World): number {
    let v = 0;
    for (const e of w.entities) {
      const sign = e.team === this.team ? 1 : -1;
      if (e.kind === 'structure') v += sign * Math.max(0, e.hp) * (e.structureType === 'core' ? this.T.wCore : this.T.wPost);
      else v += sign * Math.max(0, e.hp) * this.T.wUnit;
    }
    v += (w.score[this.team] - w.score[(1 - this.team) as Team]) * this.T.wScore;
    return v;
  }

  /**
   * Prueba cada carta en dos posiciones (y no jugar nada) simulando 4 s; el coste de la Lumbre se descuenta.
   * Devuelve la mejor jugada, null si lo mejor es esperar, o undefined si no puede decidir.
   */
  private plan(world: World, cards: Option[], main: Entity): Action | null | undefined {
    const HORIZON = Math.round(this.T.horizon / world.dt);
    const ELIXIR_HP = this.T.elixirHp;
    const sim = (action: Action | null): number => {
      const w = cloneWorld(world);
      step(w, action ? [action] : []);
      for (let i = 1; i < HORIZON && w.phase !== 'ended'; i++) step(w);
      return this.value(w);
    };
    const base = sim(null);
    let best: { a: Action; s: number } | null = null;
    const tLocalY = this.localY(world, main.pos.y);
    for (const o of cards.slice(0, 4)) {
      const spots = o.def.kind === 'building'
        ? [{ x: clamp((main.pos.x + world.arena.width / 2) / 2, 4, 14), y: 21.5 }]
        : [{ x: main.pos.x, y: tLocalY + (isRanged(o.def) ? this.T.rangedBehind : this.T.meleeBehind) }, { x: main.pos.x, y: Math.min(world.arena.height - 1.5, tLocalY + (isRanged(o.def) ? this.T.rangedBehind + 2 : this.T.meleeBehind + 1.7)) }];
      for (const p of spots) {
        const x = clamp(p.x, 1, world.arena.width - 1);
        const y = toWorldY(world.arena, this.team, clamp(p.y, world.arena.deployLine + 0.2, world.arena.height - 1));
        if (checkDeploy(world, this.team, o.index, x, y) !== null) continue;
        const a: Action = { type: 'deploy', team: this.team, handIndex: o.index, x, y };
        const s = sim(a) - o.def.cost * ELIXIR_HP;
        if (!best || s > best.s) best = { a, s };
      }
    }
    if (!best) return undefined;
    return best.s > base ? best.a : null;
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
    }) ?? this.counterPush(world);
    if (!tank) return null;
    const ranged = options.filter((o) => o.def.kind === 'unit' && isRanged(o.def));
    if (ranged.length === 0) return null;
    const opt = this.rng.pick(ranged);
    const tLocal = this.localY(world, tank.pos.y);
    return this.action(world, opt, { x: tank.pos.x, y: Math.max(world.arena.deployLine + 0.5, tLocal + this.T.supportOffset) });
  }

  /**
   * Contraataque: si un grupo propio con bastante vida ya cruza hacia el campo rival tras defender, se apoya
   * (con más Lumbre que el rival no puede responder igual de bien).
   */
  private counterPush(world: World): Entity | undefined {
    if (world.players[this.team].energy < this.T.counterPushEnergy) return undefined;
    const mid = riverMid(world.arena);
    const mine = world.entities.filter((e) => e.team === this.team && e.kind === 'unit' && isAlive(e) && this.localY(world, e.pos.y) < mid + 1.5);
    const hp = mine.reduce((s, e) => s + e.hp, 0);
    if (hp < this.T.counterPushHp) return undefined;
    return mine.reduce((a, b) => (a.hp > b.hp ? a : b));
  }

  // ---------- Ataque ----------

  private attack(world: World, options: Option[]): Action | null {
    const me = world.players[this.team];
    const full = me.energy >= world.rules.energy.max - 0.05;
    // Con un tanque en la mano empuja en cuanto puede pagarlo con algo de margen para el apoyo.
    const tankReady = options.some((o) => isTank(o.def) && me.energy >= o.def.cost + this.T.tankMargin);
    if (me.energy < this.profile.attackAt && !full && !tankReady) return null;

    const units = options.filter((o) => o.def.kind === 'unit');
    const pool = units.length ? units : options;
    let opt: Option;
    const tank = pool.find((o) => isTank(o.def));
    if (tank && (this.difficulty !== 'aprendiz' || tankReady || this.rng.next() < 0.6)) {
      // Abre el empuje con un tanque y deja el apoyo para cuando cruce.
      opt = tank;
    } else if (full) {
      // Con la Lumbre llena juega la carta más cara: si no, las caras se quedan atascadas en la mano y el mazo
      // se reduce en la práctica a las cartas baratas.
      opt = pool.reduce((a, b) => (a.def.cost >= b.def.cost ? a : b));
    } else {
      opt = this.rng.pick(pool);
    }

    const lane = this.weakerEnemyLane(world);
    const laneX = world.arena.bridges[lane]?.x ?? world.arena.width / 2;
    if (opt.def.kind === 'building') return this.action(world, opt, { x: world.arena.width / 2, y: 21.5 });
    const slow = world.rules.moveSpeeds[opt.def.stats.moveSpeed] <= 0.9;
    return this.action(world, opt, { x: laneX, y: slow ? this.T.slowY : this.T.fastY });
  }

  private weakerEnemyLane(world: World): 0 | 1 {
    const enemy = (1 - this.team) as Team;
    const hp = (lane: 0 | 1): number => {
      const post = world.entities.find((e) => e.team === enemy && e.structureType === 'post' && e.lane === lane);
      return post ? post.hp : 0;
    };
    const [a, b] = [hp(0), hp(1)];
    if (a === 0 || b === 0) return a === 0 ? 0 : 1; // carril abierto: ir a por el Gran Faro
    if (Math.abs(a - b) < this.T.laneTie) return this.rng.next() < 0.5 ? 0 : 1;
    return a < b ? 0 : 1;
  }
}
