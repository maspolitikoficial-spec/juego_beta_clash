/** Una partida se puede repetir exactamente con su semilla y el registro de jugadas (base de repeticiones y servidor). */
import { describe, expect, it } from 'vitest';
import { STARTER_DECK } from '../src/data/decks';
import { loadGameContent } from '../src/data/loadContent';
import { RuleBasedAI, createMatch, step, type Action } from '../src/sim';

const content = loadGameContent();

describe('Repetición de partidas', () => {
  it('semilla + jugadas con su paso reproducen la misma partida, en las cinco variantes de evento', () => {
    for (const kind of [null, 'quake', 'frost', 'fog', 'roots', 'dragon'] as const) {
      const seed = 4242;
      const w = createMatch({ content, seed, decks: [STARTER_DECK, STARTER_DECK], mapEvent: kind });
      const ais = [new RuleBasedAI(0, 'maestro', 1), new RuleBasedAI(1, 'guardian', 2)];
      const log: { tick: number; action: Action }[] = [];
      while (w.phase !== 'ended') {
        const acts = ais.map((a) => a.decide(w)).filter((a): a is Action => a !== null);
        for (const action of acts) log.push({ tick: w.tick, action });
        step(w, acts);
      }
      const r = createMatch({ content, seed, decks: [STARTER_DECK, STARTER_DECK], mapEvent: kind });
      let i = 0;
      while (r.phase !== 'ended') {
        const acts: Action[] = [];
        while (i < log.length && log[i].tick === r.tick) acts.push(log[i++].action);
        step(r, acts);
      }
      expect(r.result).toEqual(w.result);
      expect(r.tick).toBe(w.tick);
      expect(r.entities.map((e) => [e.defId, e.hp])).toEqual(w.entities.map((e) => [e.defId, e.hp]));
    }
  });
});
