/**
 * Una partida en curso en el cliente: avanza la simulación a paso fijo, recoge las jugadas del
 * jugador y de la IA, y entrega los eventos de cada fotograma al renderizador y a la interfaz.
 */
import { RuleBasedAI, createMatch, step, type Action, type Difficulty, type GameContent, type GameEvent, type MapEventKind, type World } from '../../sim';

export interface SessionOptions {
  content: GameContent;
  difficulty: Difficulty;
  playerDeck: string[];
  aiDeck: string[];
  seed?: number;
  /** Evento ambiental de la arena elegida (p. ej. la Congelación de Cobalto). */
  mapEvent?: MapEventKind | null;
}

export class GameSession {
  readonly world: World;
  private readonly ai: RuleBasedAI;
  private accumulator = 0;
  private pending: Action[] = [];
  paused = false;
  /** Semilla de la partida y registro de jugadas con su paso exacto: con esto se puede repetir la partida
   * (repeticiones, depuración de fallos y, en el futuro, comprobación en el servidor). */
  readonly seed: number;
  readonly log: { tick: number; action: Action }[] = [];
  /** Dificultad de la IA rival (cuenta para las misiones de victorias). */
  readonly difficulty: SessionOptions['difficulty'];

  constructor(opts: SessionOptions) {
    const seed = opts.seed ?? (Date.now() ^ (Math.random() * 1e9)) >>> 0;
    this.seed = seed;
    this.difficulty = opts.difficulty;
    this.world = createMatch({ content: opts.content, seed, decks: [opts.playerDeck, opts.aiDeck], mapEvent: opts.mapEvent ?? null });
    this.ai = new RuleBasedAI(1, opts.difficulty, seed ^ 0x5bd1e995);
  }

  /** Fracción entre el último paso y el siguiente (para interpolar el dibujo). */
  get alpha(): number {
    return this.accumulator / this.world.dt;
  }

  /** El jugador local siempre es el equipo 0. La jugada se aplica en el siguiente paso. */
  deploy(handIndex: number, x: number, y: number): void {
    this.pending.push({ type: 'deploy', team: 0, handIndex, x, y });
  }

  get ended(): boolean {
    return this.world.phase === 'ended';
  }

  update(realDt: number): GameEvent[] {
    const events: GameEvent[] = [];
    if (this.paused || this.ended) return events;
    // Limitar el salto evita la "espiral" tras volver de otra pestaña.
    this.accumulator += Math.min(realDt, 0.25);
    while (this.accumulator >= this.world.dt && !this.ended) {
      const aiAction = this.ai.decide(this.world);
      const actions = aiAction ? [...this.pending, aiAction] : this.pending;
      this.pending = [];
      for (const action of actions) this.log.push({ tick: this.world.tick, action });
      step(this.world, actions);
      events.push(...this.world.events);
      this.accumulator -= this.world.dt;
    }
    return events;
  }
}
