/**
 * Análisis del meta: partidas completas IA contra IA en cada arena (con su evento) y estadísticas por Guardián.
 * Uso: npm run meta [-- --games 15]   → docs/meta-report.md
 * Mide, por personaje: veces jugado, daño a tropas y a faros por carta, bajas, vida que absorbe, cuánto vive,
 * tasa de victoria del bando que más lo jugó, y qué parte de las muertes y del daño causan los eventos de arena.
 */
import { writeFileSync } from 'node:fs';
import { STARTER_DECK } from '../src/data/decks';
import { loadGameContent } from '../src/data/loadContent';
import { RuleBasedAI, createMatch, step, type Difficulty, type MapEventKind, type Team, type World } from '../src/sim';

const content = loadGameContent();
const games = Number(process.argv[process.argv.indexOf('--games') + 1]) || 15;
const ARENAS: [string, MapEventKind | null][] = [['Sin evento', null], ['Ámbar · Terremoto', 'quake'], ['Jade · Raíces', 'roots'], ['Cobalto · Congelación', 'frost'], ['Ceniza · Niebla', 'fog'], ['Nido · Aliento del Dragón', 'dragon']];

interface CharStats {
  plays: number;
  dmgUnits: number;
  dmgStructures: number;
  kills: number;
  taken: number;
  life: number;
  died: number;
  winPlays: number;
}
const blank = (): CharStats => ({ plays: 0, dmgUnits: 0, dmgStructures: 0, kills: 0, taken: 0, life: 0, died: 0, winPlays: 0 });

interface ArenaSummary {
  wins: [number, number, number];
  duration: number;
  faros: number;
  eventDeaths: number;
  deaths: number;
  eventDamage: number;
  totalDamage: number;
  activations: number;
  reasons: Record<string, number>;
  chars: Record<string, CharStats>;
}

function playOne(kind: MapEventKind | null, seed: number, diff: [Difficulty, Difficulty], s: ArenaSummary): void {
  const w: World = createMatch({ content, seed, decks: [STARTER_DECK, STARTER_DECK], mapEvent: kind });
  const ais = [new RuleBasedAI(0, diff[0], seed * 3 + 1), new RuleBasedAI(1, diff[1], seed * 7 + 5)];
  const born = new Map<number, { def: string; team: Team; t: number }>();
  const plays: [Record<string, number>, Record<string, number>] = [{}, {}];
  const chars = s.chars;
  while (w.phase !== 'ended') {
    step(w, ais.map((ai) => ai.decide(w)).filter((a) => a !== null));
    // Hechizos: el daño que hacen al lanzarse (sin fuente) se apunta al hechizo, no a los eventos de arena.
    const spellHit = new Map<number, string>();
    for (const ev of w.events) if (ev.type === 'spell') for (const id of ev.hitIds) spellHit.set(id, ev.defId);
    for (const ev of w.events) {
      if (ev.type === 'spell') {
        const c = (chars[ev.defId] ??= blank());
        c.plays++;
        plays[ev.team][ev.defId] = (plays[ev.team][ev.defId] ?? 0) + 1;
      } else if (ev.type === 'deploy') {
        const c = (chars[ev.defId] ??= blank());
        c.plays++;
        plays[ev.team][ev.defId] = (plays[ev.team][ev.defId] ?? 0) + 1;
        for (const id of ev.entityIds) born.set(id, { def: ev.defId, team: ev.team, t: w.time });
      } else if (ev.type === 'damage') {
        s.totalDamage += ev.amount;
        const tgt = born.get(ev.targetId);
        if (tgt) (chars[tgt.def] ??= blank()).taken += ev.amount;
        if (ev.sourceId === null) {
          const sp = !ev.dot ? spellHit.get(ev.targetId) : undefined;
          if (sp) (chars[sp] ??= blank()).dmgUnits += ev.amount;
          else s.eventDamage += ev.amount;
          continue;
        }
        const src = w.index.get(ev.sourceId);
        const def = src?.defId ?? born.get(ev.sourceId)?.def;
        if (!def || def.startsWith('structure')) continue;
        const c = (chars[def] ??= blank());
        if (tgt || w.index.get(ev.targetId)?.kind === 'unit') c.dmgUnits += ev.amount;
        else c.dmgStructures += ev.amount;
      } else if (ev.type === 'death' && ev.kind === 'unit') {
        s.deaths++;
        const b = born.get(ev.entityId);
        if (b) {
          const c = (chars[b.def] ??= blank());
          c.died++;
          c.life += w.time - b.t;
          born.delete(ev.entityId);
        }
      }
    }
    // Bajas: quién dio el último golpe (aproximado con el último daño del paso).
    const deaths = new Set(w.events.filter((e) => e.type === 'death').map((e) => (e as { entityId: number }).entityId));
    for (const ev of w.events) {
      if (ev.type !== 'damage' || !deaths.has(ev.targetId)) continue;
      deaths.delete(ev.targetId);
      if (ev.sourceId === null) {
        s.eventDeaths++;
        continue;
      }
      const def = w.index.get(ev.sourceId)?.defId;
      if (def && !def.startsWith('structure')) (chars[def] ??= blank()).kills++;
    }
  }
  for (const [, b] of born) {
    const c = (chars[b.def] ??= blank());
    c.life += w.time - b.t;
  }
  const r = w.result!;
  s.wins[r.winner === -1 ? 2 : r.winner]++;
  s.duration += w.time;
  s.faros += r.score[0] + r.score[1];
  s.activations += w.mapEvent?.activations ?? 0;
  s.reasons[r.reason] = (s.reasons[r.reason] ?? 0) + 1;
  if (r.winner !== -1) for (const [id, n] of Object.entries(plays[r.winner])) (chars[id] ??= blank()).winPlays += n;
}

const out: string[] = ['# Informe del meta (generado automáticamente)', '', `\`npm run meta\` · ${games} partidas Guardián contra Guardián y ${games} Maestro contra Maestro por arena, mazo de los seis Guardianes.`, ''];
const global: Record<string, CharStats> = {};
for (const [name, kind] of ARENAS) {
  const s: ArenaSummary = { wins: [0, 0, 0], duration: 0, faros: 0, eventDeaths: 0, deaths: 0, eventDamage: 0, totalDamage: 0, activations: 0, reasons: {}, chars: {} };
  for (let i = 0; i < games; i++) {
    playOne(kind, 5000 + i, ['guardian', 'guardian'], s);
    playOne(kind, 9000 + i, ['maestro', 'maestro'], s);
  }
  const n = games * 2;
  out.push(`## ${name}`, '');
  out.push(`- Victorias abajo/arriba/empate: ${s.wins.join(' / ')} · duración media ${Math.round(s.duration / n)} s · faros caídos por partida ${(s.faros / n).toFixed(2)}`);
  out.push(`- Cómo terminan: ${Object.entries(s.reasons).map(([k, v]) => `${k} ${v}`).join(' · ')}`);
  if (kind) out.push(`- Activaciones por partida ${(s.activations / n).toFixed(1)} · muertes por el evento ${s.eventDeaths}/${s.deaths} (${Math.round((100 * s.eventDeaths) / Math.max(1, s.deaths))} %) · daño del evento ${Math.round((100 * s.eventDamage) / Math.max(1, s.totalDamage))} % del total`);
  out.push('', '| Guardián | Jugado | Daño a tropas/carta | Daño a faros/carta | Bajas/carta | Daño recibido/carta | Vida media (s) | % jugadas en el bando ganador |', '|---|---|---|---|---|---|---|---|');
  for (const id of STARTER_DECK) {
    const c = s.chars[id] ?? blank();
    const g = (global[id] ??= blank());
    for (const k of Object.keys(c) as (keyof CharStats)[]) g[k] += c[k];
    const p = Math.max(1, c.plays);
    out.push(`| ${content.characters[id].name} | ${c.plays} | ${Math.round(c.dmgUnits / p)} | ${Math.round(c.dmgStructures / p)} | ${(c.kills / p).toFixed(2)} | ${Math.round(c.taken / p)} | ${(c.life / Math.max(1, c.died)).toFixed(1)} | ${Math.round((100 * c.winPlays) / p)} % |`);
  }
  out.push('');
}
out.push('## Todas las arenas', '', '| Guardián | Coste | Daño total/carta | Daño/Lumbre | Faros/carta | % en bando ganador |', '|---|---|---|---|---|---|');
for (const id of STARTER_DECK) {
  const c = global[id];
  const p = Math.max(1, c.plays);
  const cost = content.characters[id].cost;
  out.push(`| ${content.characters[id].name} | ${cost} | ${Math.round((c.dmgUnits + c.dmgStructures) / p)} | ${Math.round((c.dmgUnits + c.dmgStructures) / p / cost)} | ${Math.round(c.dmgStructures / p)} | ${Math.round((100 * c.winPlays) / p)} % |`);
}
writeFileSync('docs/meta-report.md', out.join('\n') + '\n');
console.log(out.join('\n'));
