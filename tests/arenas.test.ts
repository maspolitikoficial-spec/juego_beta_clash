/**
 * Catálogo de arenas: cinco escenarios, todos con la misma simulación (mismo campo, mismas reglas).
 * Nido (quinta arena) no tiene Llama; su evento es el Aliento del Dragón Ancestral (tests/dragon.test.ts).
 */
import { describe, expect, it } from 'vitest';
import { BIOMES, BIOME_ORDER, MAP_SIZE } from '../src/client/ambient/biomes';
import { MAP_LIFE } from '../src/client/ambient/features';
import { Projection } from '../src/client/maps/projection';
import { STARTER_DECK } from '../src/data/decks';
import { loadGameContent } from '../src/data/loadContent';
import { createMatch, step } from '../src/sim';

describe('Arenas', () => {
  it('hay cinco arenas y Nido es la quinta, con su nombre exacto', () => {
    expect(BIOME_ORDER).toEqual(['santuario', 'bosque', 'cumbre', 'ruinas', 'nido']);
    expect(BIOMES.nido.name).toBe('NIDO');
  });

  it('las cuatro originales conservan su Llama y su evento', () => {
    expect([BIOMES.santuario, BIOMES.bosque, BIOMES.cumbre, BIOMES.ruinas].map((b) => [b.flame, b.mapEvent])).toEqual([
      ['amber', 'quake'], ['jade', 'roots'], ['cobalt', 'frost'], ['ash', 'fog'],
    ]);
  });

  it('Nido no tiene Llama propia; su evento es el Aliento del Dragón Ancestral', () => {
    expect(BIOMES.nido.flame).toBeNull();
    expect(BIOMES.nido.mapEvent).toBe('dragon');
  });

  it('cada arena proyecta todo el campo dentro de su imagen, de forma ordenada', () => {
    const content = loadGameContent();
    const a = content.arena;
    for (const id of BIOME_ORDER) {
      const b = BIOMES[id];
      const p = new Projection(b.knots.x, b.knots.y, MAP_SIZE.width, MAP_SIZE.height, b.unit);
      for (const k of [b.knots.x, b.knots.y]) for (let i = 1; i < k.length; i++) expect(k[i][1]).toBeGreaterThan(k[i - 1][1]);
      for (const [x, y] of [[0, 0], [a.width, a.height]]) {
        expect(p.x(x)).toBeGreaterThanOrEqual(0);
        expect(p.x(x)).toBeLessThanOrEqual(MAP_SIZE.width);
        expect(p.y(y)).toBeGreaterThanOrEqual(0);
        expect(p.y(y)).toBeLessThanOrEqual(MAP_SIZE.height);
      }
      // Simetría izquierda/derecha de los carriles alrededor del centro (la lógica es simétrica).
      const mid = p.x(a.width / 2);
      expect(Math.abs((p.x(3.5) + p.x(14.5)) / 2 - mid)).toBeLessThan(20);
      expect(MAP_LIFE[id]).toBeDefined();
    }
  });

  it('una partida sin evento de arena (como en Nido) se juega hasta el final', () => {
    const content = loadGameContent();
    const w = createMatch({ content, seed: 7, decks: [STARTER_DECK, STARTER_DECK], mapEvent: null });
    let guard = 0;
    while (w.phase !== 'ended' && guard++ < 20 * 60 * 8) step(w);
    expect(w.phase).toBe('ended');
    expect(w.mapEvent).toBeNull();
  });
});
