/**
 * Tipos compartidos de la simulación.
 * La simulación trabaja en "casillas" (1 casilla = 1 unidad) y en segundos.
 * Nunca depende del DOM ni del renderizado: puede ejecutarse en un navegador, en Node o en un servidor.
 */
import type { Rng } from './core/rng';

export type Team = 0 | 1;
export interface Vec {
  x: number;
  y: number;
}

// ---------- Contenido (datos de diseño) ----------

export type Flame = 'amber' | 'cobalt' | 'jade' | 'ash';
export type Role =
  | 'tank'
  | 'warrior'
  | 'ranged'
  | 'assassin'
  | 'support'
  | 'control'
  | 'summoner'
  | 'specialist'
  | 'defensive'
  | 'swarm';
export type MoveSpeedClass = 'none' | 'slow' | 'medium' | 'fast' | 'veryfast';
export type AbilityParams = Record<string, number | boolean | string>;

export interface CharacterStats {
  hp: number;
  damage: number;
  /** Segundos entre ataques. */
  attackInterval: number;
  /** Alcance de borde a borde, en casillas. */
  range: number;
  moveSpeed: MoveSpeedClass;
  /** Ajuste fino sobre la clase de velocidad (1 = sin cambio). */
  moveSpeedMultiplier: number;
  radius: number;
  flying: boolean;
  targetsAir: boolean;
  /** Solo ataca estructuras y edificios (p. ej. Brontar). */
  onlyStructures: boolean;
  /** Radio de daño en área de cada ataque; 0 = objetivo único. */
  areaRadius: number;
  /** Fracción del daño para los demás enemigos del área (el objetivo principal recibe el 100 %). */
  splashFraction: number;
  /** Velocidad del proyectil en casillas/s; 0 = cuerpo a cuerpo (golpe instantáneo). */
  projectileSpeed: number;
  /** Solo edificios: segundos de vida antes de desmoronarse (sin valor = no caduca). */
  lifetime?: number;
  /** Multiplicador del daño que recibe (0,9 = recibe un 10 % menos). */
  damageTakenMultiplier: number;
}

/** Hechizo (carta sin tropa): se lanza en cualquier punto de la arena y actúa al instante. */
export interface SpellConfig {
  /** Radio de la zona, en casillas. */
  radius: number;
  /** Fracción de la vida ACTUAL que pierden las tropas enemigas alcanzadas. */
  currentHpFraction: number;
  /** Segundos que quedan inmóviles. */
  immobile: number;
  /** Segundos (desde el principio) en los que tampoco pueden atacar. */
  disarm: number;
}

export interface AbilityConfig {
  effect: string;
  params: AbilityParams;
}

export interface CharacterDef {
  id: string;
  name: string;
  title: string;
  flame: Flame;
  role: Role;
  kind: 'unit' | 'building' | 'spell';
  /** Solo hechizos. */
  spell?: SpellConfig;
  /** Unidad invocada por otra (p. ej. Retoño): no es una carta y no puede ir en un mazo. */
  token: boolean;
  cost: number;
  count: number;
  stats: CharacterStats;
  abilities: AbilityConfig[];
  ui: { abilityName: string; abilityText: string; blurb: string };
}

export interface StructureConfig {
  type: 'core' | 'post';
  lane?: 0 | 1;
  x: number;
  y: number;
  radius: number;
  hp: number;
  damage: number;
  attackInterval: number;
  range: number;
  projectileSpeed: number;
}

export interface ArenaDef {
  id: string;
  name: string;
  width: number;
  height: number;
  river: { top: number; bottom: number };
  bridges: { x: number; halfWidth: number }[];
  /** Línea mínima de despliegue (vista desde el jugador de abajo). */
  deployLine: number;
  /** Línea de despliegue cuando el Farol rival de ese carril está apagado. */
  advancedDeployLine: number;
  /** Estructuras del jugador de abajo; las del rival se generan en espejo. */
  structures: StructureConfig[];
}

export interface Rules {
  tickRate: number;
  matchDuration: number;
  overtimeDuration: number;
  doubleEnergyFrom: number;
  energy: { start: number; max: number; regenInterval: number; doubleMultiplier: number };
  deployDelay: number;
  unitCap: number;
  handSize: number;
  visibleNext: number;
  rescoldoEnergy: number;
  sightRange: number;
  retargetInterval: number;
  windUpFraction: number;
  moveSpeeds: Record<MoveSpeedClass, number>;
}

export interface GameContent {
  rules: Rules;
  arena: ArenaDef;
  characters: Record<string, CharacterDef>;
}

// ---------- Estado de la partida ----------

export type EntityKind = 'unit' | 'building' | 'structure';
export type ModifiableStat = 'moveSpeed' | 'attackSpeed';

export interface Modifier {
  /** Dos modificadores con la misma clave no se acumulan: el nuevo refresca al anterior. */
  key: string;
  stat: ModifiableStat;
  multiplier: number;
  remaining: number;
}

export interface AbilityInstance {
  effectId: string;
  params: AbilityParams;
  /** Estado propio de la habilidad para esta entidad (contadores, objetivos previos...). */
  state: Record<string, number | boolean | string | null>;
}

export interface Entity {
  id: number;
  team: Team;
  kind: EntityKind;
  /** Id del personaje, o "structure:core" / "structure:post". */
  defId: string;
  structureType?: 'core' | 'post';
  lane?: 0 | 1;
  /** Las unidades desplegadas juntas (p. ej. los tres Hollín) comparten escuadra. */
  squadId: number;
  pos: Vec;
  /** Posición en el paso anterior; el cliente interpola entre prevPos y pos. */
  prevPos: Vec;
  radius: number;
  flying: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  damage: number;
  attackInterval: number;
  range: number;
  baseMoveSpeed: number;
  targetsAir: boolean;
  onlyStructures: boolean;
  areaRadius: number;
  projectileSpeed: number;
  attackCooldown: number;
  /** Mientras sea > 0 la unidad se está desplegando: no actúa y no se puede atacar. */
  deployTimer: number;
  lifetime: number;
  age: number;
  targetId: number | null;
  retargetTimer: number;
  stunTimer: number;
  /**
   * Pasos de simulación que le quedan congelada por un evento del mapa (0 = libre). Mientras sea > 0 no se
   * mueve, no ataca, no apunta, no usa habilidades y no se la puede empujar. Se cuenta en pasos (enteros)
   * para que la duración sea exacta.
   */
  frozenTicks: number;
  /** Pasos que le quedan atrapada por raíces (Jade): no se mueve y tarda el doble entre ataques. */
  rootedTicks: number;
  /** Pasos que le quedan inmóvil por un hechizo (Eclipse): no se mueve. */
  heldTicks: number;
  /** Pasos que le quedan sin poder atacar (Eclipse, sus primeros 3 s). */
  disarmTicks: number;
  /** Multiplicador del daño que recibe. */
  damageTaken: number;
  /** Pasos seguidos que lleva sin avanzar queriendo andar (para el alivio de atascos). */
  stuckTicks: number;
  /** Lo que quiso andar en este paso (solo para medir el avance). */
  wantedStep?: number;
  /** Niebla tóxica (Ceniza): daño pendiente, repartido en pasos fijos. El último paso aplica el resto exacto. */
  toxic: { total: number; left: number; perTick: number; ticksLeft: number } | null;
  modifiers: Modifier[];
  abilities: AbilityInstance[];
  /** Invisible para el rival: no se le puede apuntar (p. ej. Vey hasta su primer golpe). */
  stealthed: boolean;
  dead: boolean;
  lastHitTick: number;
  lastAttackTick: number;
}

export interface Projectile {
  id: number;
  team: Team;
  sourceId: number;
  sourceDefId: string;
  targetId: number;
  pos: Vec;
  prevPos: Vec;
  /** Último punto conocido del objetivo: si muere, el proyectil acaba allí. */
  aim: Vec;
  speed: number;
  damage: number;
  empowered: boolean;
  areaRadius: number;
  targetsAir: boolean;
  onlyStructures: boolean;
  done: boolean;
}

export interface Zone {
  id: number;
  team: Team;
  sourceDefId: string;
  pos: Vec;
  radius: number;
  dps: number;
  remaining: number;
  duration: number;
  affectsAir: boolean;
}

export interface PlayerStats {
  energySpent: number;
  deployed: number;
  structureDamage: number;
}

export interface PlayerState {
  energy: number;
  hand: string[];
  /** Cola del mazo: queue[0] y queue[1] son las próximas cartas visibles. */
  queue: string[];
  stats: PlayerStats;
}

export type Phase = 'regular' | 'overtime' | 'ended';
export type EndReason = 'core' | 'score' | 'overtime' | 'tiebreak' | 'draw';

export interface MatchResult {
  winner: Team | -1;
  reason: EndReason;
  score: [number, number];
  /** Porcentaje de vida total de estructuras restante (0-1) de cada jugador. */
  structureHealth: [number, number];
}

export type DeployError = 'ended' | 'invalidCard' | 'energy' | 'zone' | 'blocked' | 'cap';

export type GameEvent =
  | { type: 'deploy'; team: Team; defId: string; pos: Vec; entityIds: number[] }
  | { type: 'spell'; team: Team; defId: string; pos: Vec; radius: number; hitIds: number[] }
  | { type: 'deployRejected'; team: Team; reason: DeployError }
  | { type: 'attack'; sourceId: number; targetId: number; ranged: boolean }
  | { type: 'damage'; targetId: number; sourceId: number | null; team: Team; amount: number; pos: Vec; empowered: boolean; dot: boolean }
  | { type: 'death'; entityId: number; defId: string; team: Team; kind: EntityKind; pos: Vec }
  | { type: 'structureDestroyed'; team: Team; structureType: 'core' | 'post'; pos: Vec }
  | { type: 'rescoldo'; team: Team; energy: number }
  | { type: 'area'; team: Team; pos: Vec; radius: number; sourceDefId: string }
  | { type: 'pulse'; team: Team; pos: Vec; radius: number }
  | { type: 'frostNova'; team: Team; pos: Vec; radius: number }
  | { type: 'leap'; team: Team; entityId: number; from: Vec; to: Vec }
  | { type: 'zone'; zoneId: number; team: Team; pos: Vec; radius: number }
  | { type: 'phase'; phase: 'double' | 'overtime' }
  | { type: 'mapEvent'; kind: MapEventKind; activation: number }
  | { type: 'frozen'; entityId: number; ticks: number }
  | { type: 'thawed'; entityId: number }
  | { type: 'mapImpact'; kind: MapEventKind }
  | { type: 'poisoned'; entityId: number; total: number }
  | { type: 'rooted'; entityId: number; ticks: number }
  | { type: 'released'; entityId: number }
  | { type: 'matchEnd'; result: MatchResult };

export interface DeployAction {
  type: 'deploy';
  team: Team;
  handIndex: number;
  x: number;
  y: number;
}
export type Action = DeployAction;

// ---------- Eventos ambientales de las arenas ----------

export type MapEventKind = 'frost' | 'quake' | 'fog' | 'roots' | 'dragon';

/** Estado de un evento ambiental durante la partida (p. ej. la Congelación de Cobalto). */
export interface MapEventState {
  kind: MapEventKind;
  /** Generador propio: el evento no altera el resto de la aleatoriedad de la partida. */
  rng: Rng;
  /** Momento (s) de la próxima activación; Infinity si ya no quedan. */
  nextAt: number;
  activations: number;
  maxActivations: number;
  /** Inicio (s) de la activación en curso, o null si no hay ninguna. */
  activeSince: number | null;
  /** Centro de la onda (casillas) y radio que ya ha recorrido en este paso. */
  center: Vec;
  waveRadius: number;
  /** Entidades ya alcanzadas por la onda en esta activación (para no aplicar el efecto dos veces). */
  hit: Set<number>;
  /** Momentos (s) de todas las activaciones, para pruebas y depuración. */
  history: number[];
}

export interface World {
  content: GameContent;
  rules: Rules;
  arena: ArenaDef;
  /** Segundos por paso de simulación (1 / tickRate). */
  dt: number;
  tick: number;
  time: number;
  phase: Phase;
  doubleEnergy: boolean;
  rng: Rng;
  entities: Entity[];
  index: Map<number, Entity>;
  projectiles: Projectile[];
  zones: Zone[];
  nextId: number;
  players: [PlayerState, PlayerState];
  score: [number, number];
  /** Vida máxima total inicial de las estructuras de cada jugador (para el desempate). */
  structureMaxTotal: [number, number];
  /** Eventos producidos en el último paso. Se vacían al empezar cada paso. */
  events: GameEvent[];
  result: MatchResult | null;
  /** Evento ambiental de la arena (solo algunas arenas tienen uno). */
  mapEvent: MapEventState | null;
}
