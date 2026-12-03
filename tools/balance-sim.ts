/**
 * Simulador de balance sin gráficos. Uso: npm run balance [-- --games 200]
 * 1) Duelos aislados con el mismo presupuesto de Lumbre: quién gana a quién.
 * 2) Partidas completas IA contra IA: ventaja de lado, duración, prórrogas y ventaja de la dificultad.
 * Escribe el informe en docs/balance-report.md.
 */
import { writeFileSync } from 'node:fs';
import { loadGameContent } from '../src/data/loadContent';
import { RuleBasedAI, createMatch, step, type Difficulty, type Team, type World } from '../src/sim';
import { spawnCharacter } from '../src/sim/entities';

const content = loadGameContent();
const ids = Object.values(content.characters).filter((c) => !c.token && c.kind !== 'spell').map((c) => c.id);
const games = Number(process.argv[process.argv.indexOf('--games') + 1]) || 200;
const BUDGET = 12;

// ---------- 1. Duelos ----------

function duel(a: string, b: string, seed: number): number {
  const w = createMatch({ content, seed, decks: [ids, ids], withStructures: false });
  const side = (team: Team, id: string, y: number) => {
    const def = content.characters[id];
    const copies = Math.max(1, Math.floor(BUDGET / def.cost));
    for (let i = 0; i < copies; i++) {
      const sq = w.nextId++;
      for (let k = 0; k < def.count; k++) {
        const x = 9 + (i - (copies - 1) / 2) * 1.6 + (k - (def.count - 1) / 2) * 0.6;
        const e = spawnCharacter(w, team, def, { x, y: y + (team === 0 ? k * 0.3 : -k * 0.3) }, sq);
        e.deployTimer = 0;
      }
    }
  };
  // A 4,5 casillas: dentro del alcance de visión de todos, para que nadie se quede quieto.
  side(0, a, 24);
  side(1, b, 19.5);
  const hp = (t: Team) => w.entities.filter((e) => e.team === t).reduce((s, e) => s + Math.max(0, e.hp), 0);
  const start = [hp(0), hp(1)];
  for (let i = 0; i < 20 * 60; i++) {
    step(w);
    if (hp(0) <= 0 || hp(1) <= 0) break;
  }
  // Resultado en [-1, 1]: fracción de vida que conserva A menos la que conserva B.
  return hp(0) / start[0] - hp(1) / start[1];
}

const matrix: Record<string, Record<string, number>> = {};
for (const a of ids) {
  matrix[a] = {};
  for (const b of ids) matrix[a][b] = a === b ? 0 : (duel(a, b, 1) - duel(b, a, 2)) / 2;
}

// ---------- 2. Partidas completas ----------

interface Summary {
  wins: [number, number];
  draws: number;
  overtime: number;
  duration: number;
  structuresDown: number;
  reasons: Record<string, number>;
}

function play(d0: Difficulty, d1: Difficulty, seed: number): World {
  const w = createMatch({ content, seed, decks: [ids, ids] });
  const ais = [new RuleBasedAI(0, d0, seed * 3 + 1), new RuleBasedAI(1, d1, seed * 7 + 5)];
  while (w.phase !== 'ended') step(w, ais.map((ai) => ai.decide(w)).filter((a) => a !== null));
  return w;
}

function series(d0: Difficulty, d1: Difficulty, n: number): Summary {
  const s: Summary = { wins: [0, 0], draws: 0, overtime: 0, duration: 0, structuresDown: 0, reasons: {} };
  for (let i = 0; i < n; i++) {
    const w = play(d0, d1, 1000 + i);
    const r = w.result!;
    if (r.winner === -1) s.draws++;
    else s.wins[r.winner]++;
    if (w.time > w.rules.matchDuration) s.overtime++;
    s.duration += w.time;
    s.structuresDown += r.score[0] + r.score[1] === 6 ? 3 : r.score[0] + r.score[1];
    s.reasons[r.reason] = (s.reasons[r.reason] ?? 0) + 1;
  }
  s.duration /= n;
  s.structuresDown /= n;
  return s;
}

const t0 = Date.now();
const mirror = series('guardian', 'guardian', games);
const ladder = series('maestro', 'aprendiz', Math.max(20, games / 4));
const elapsed = ((Date.now() - t0) / 1000).toFixed(1);

// ---------- Informe ----------

const pct = (v: number, n: number) => `${Math.round((v / n) * 100)} %`;
const fmtDuel = (v: number) => (v > 0.15 ? `**+${v.toFixed(2)}**` : v < -0.15 ? `${v.toFixed(2)}` : v.toFixed(2));
const lines: string[] = [];
lines.push('# Informe de balance (generado automáticamente)', '');
lines.push(`Generado con \`npm run balance\`. Partidas: ${games} espejo + ${Math.max(20, games / 4)} de dificultad. Tiempo: ${elapsed} s.`, '');
lines.push('## Duelos con el mismo presupuesto de Lumbre (12)', '');
lines.push('Fila contra columna. +1 = la fila gana sin perder vida; −1 = pierde sin hacer daño. En **negrita**, ventajas claras (> 0,15).');
lines.push('Brontar solo ataca estructuras, así que pierde todos los duelos contra unidades: es lo esperado, no un desequilibrio.', '');
lines.push(`| | ${ids.join(' | ')} | Media |`);
lines.push(`|---|${ids.map(() => '---').join('|')}|---|`);
for (const a of ids) {
  const vals = ids.filter((b) => b !== a).map((b) => matrix[a][b]);
  const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
  lines.push(`| ${a} | ${ids.map((b) => (a === b ? '—' : fmtDuel(matrix[a][b]))).join(' | ')} | ${avg.toFixed(2)} |`);
}
lines.push('', '## Partidas completas: Guardián contra Guardián (mismo mazo)', '');
lines.push(`- Victorias del jugador de abajo: ${pct(mirror.wins[0], games)} · de arriba: ${pct(mirror.wins[1], games)} · empates: ${pct(mirror.draws, games)}`);
lines.push(`- Duración media: ${Math.round(mirror.duration)} s · llegan a Noche Cerrada: ${pct(mirror.overtime, games)}`);
lines.push(`- Faros apagados por partida: ${mirror.structuresDown.toFixed(2)}`);
lines.push(`- Cómo terminan: ${Object.entries(mirror.reasons).map(([k, v]) => `${k} ${pct(v, games)}`).join(' · ')}`);
const n2 = Math.max(20, games / 4);
lines.push('', '## Maestro contra Aprendiz', '');
lines.push(`- Victorias del Maestro: ${pct(ladder.wins[0], n2)} · del Aprendiz: ${pct(ladder.wins[1], n2)} · empates: ${pct(ladder.draws, n2)}`);
lines.push(`- Duración media: ${Math.round(ladder.duration)} s`);
writeFileSync('docs/balance-report.md', lines.join('\n') + '\n');
console.log(lines.join('\n'));
