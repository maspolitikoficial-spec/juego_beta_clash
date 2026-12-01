import type { GameEvent, World } from '../types';

/** Registra un evento del paso actual. El cliente los usa para efectos, sonidos y avisos. */
export function emit(world: World, event: GameEvent): void {
  world.events.push(event);
}
