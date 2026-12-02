/** Movimiento: rodear faros y cruzarse en los puentes (fallos reportados por el usuario). */
import { describe, expect, it } from 'vitest';
import { loadGameContent } from '../src/data/loadContent';
import { createMatch, step, type Team } from '../src/sim';
import { spawnCharacter } from '../src/sim/entities';

const content = loadGameContent();
const ids = Object.values(content.characters).filter((c) => !c.token).map((c) => c.id);
const place = (w: ReturnType<typeof createMatch>, team: Team, id: string, x: number, y: number) => {
  const e = spawnCharacter(w, team, content.characters[id], { x, y }, w.nextId++);
  e.deployTimer = 0;
  return e;
};
const timeToY = (id: string, x: number, y: number, goalY: number) => {
  const w = createMatch({ content, seed: 1, decks: [ids, ids] });
  const e = place(w, 0, id, x, y);
  let t = 0;
  while (e.pos.y > goalY && t < 30) { step(w); t += w.dt; }
  return t;
};

describe('Movimiento', () => {
  it('una tropa que sale justo detrás de su Farol lo rodea sin frenarse (≤ 30 % más que saliendo al lado)', () => {
    for (const id of ['kaelo', 'brontar', 'ombu', 'vey', 'pira', 'nerea']) {
      const behind = timeToY(id, 3.5, 26.6, 20);
      const side = timeToY(id, 6.0, 26.6, 20);
      expect(behind).toBeLessThan(side * 1.3);
    }
  });

  it('dos Brontar de bandos contrarios (no se atacan) se cruzan en el puente', () => {
    const w = createMatch({ content, seed: 1, decks: [ids, ids] });
    const a = place(w, 0, 'brontar', 3.5, 15.4);
    const b = place(w, 1, 'brontar', 3.5, 14.6);
    for (let i = 0; i < 20 * 10; i++) step(w);
    expect(a.pos.y).toBeLessThan(13);
    expect(b.pos.y).toBeGreaterThan(17);
  });

  it('varias tropas grandes propias y rivales en el mismo puente no se quedan atascadas', () => {
    const w = createMatch({ content, seed: 3, decks: [ids, ids] });
    const mine = [place(w, 0, 'brontar', 14.5, 15.6), place(w, 0, 'ombu', 14.3, 16.2)];
    place(w, 1, 'brontar', 14.6, 14.4);
    place(w, 1, 'ombu', 14.4, 13.8);
    for (let i = 0; i < 20 * 15; i++) step(w);
    // Cruzan o pelean: ninguna se queda en el puente sin hacer nada.
    for (const e of mine) if (!e.dead) expect(e.pos.y < 14 || e.targetId !== null).toBe(true);
    expect(mine.some((e) => e.dead || e.pos.y < 14)).toBe(true);
  });
});
