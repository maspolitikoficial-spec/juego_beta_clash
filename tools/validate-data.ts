/** Valida todos los datos del juego e imprime un resumen del plantel. Uso: npm run validate-data */
import { loadGameContent } from '../src/data/loadContent';

const content = loadGameContent();
const rows = Object.values(content.characters).map((c) => ({
  carta: c.token ? 'invocación' : 'sí',
  id: c.id,
  coste: c.cost,
  vida: c.stats.hp * c.count,
  dps: Math.round((c.stats.damage / c.stats.attackInterval) * c.count),
  alcance: c.stats.range,
  habilidades: c.abilities.map((a) => a.effect).join(', '),
}));
console.table(rows);
console.log(`OK: ${rows.length} personajes, arena "${content.arena.name}", ${content.arena.structures.length} estructuras por bando.`);
