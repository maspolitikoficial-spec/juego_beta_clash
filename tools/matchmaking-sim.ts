/**
 * Simulación del emparejamiento con jugadores sintéticos (NO son datos reales de producción).
 * Uso: npm run matchmaking → docs/matchmaking-report.md
 *
 * Modelo: cada jugador tiene una habilidad real oculta (Elo, media 1500, desviación 300), una región, un nivel de
 * cuenta y cartas de nivel 1–15. Llegan a la cola de forma aleatoria. El resultado de cada partida sale de su
 * habilidad real y, en públicas, de la ventaja de poder del mazo (supuesto: +10 % de poder ≈ +70 puntos Elo).
 */
import { writeFileSync } from 'node:fs';
import { Rng } from '../src/sim/core/rng';
import { NEW_PLAYER, update } from '../src/matchmaking/glicko2';
import { PUBLIC_SEARCH, RANKED_SEARCH, type Region } from '../src/matchmaking/config';
import { deckPower, matchQueue, recordPeak, normalizedDeck, pingBetween, rankedPointsDelta, rankedTier, type Player } from '../src/matchmaking/matchmaker';

const rng = new Rng(2026);
const gauss = () => Math.sqrt(-2 * Math.log(rng.next() || 1e-9)) * Math.cos(2 * Math.PI * rng.next());
const REGIONS: [Region, number][] = [['eu', 0.38], ['na', 0.27], ['sa', 0.15], ['asia', 0.14], ['oce', 0.06]];
const pickRegion = (): Region => { let x = rng.next(); for (const [r, p] of REGIONS) { if ((x -= p) <= 0) return r; } return 'eu'; };

type Kind = 'principiante' | 'intermedio' | 'avanzado' | 'experto' | 'cartas altas, poca habilidad';
interface Sim extends Player { skill: number; kind: Kind; wins: number; games: number; waits: number[]; }

function makePlayers(n: number): Sim[] {
  const out: Sim[] = [];
  for (let i = 0; i < n; i++) {
    const whale = rng.next() < 0.06;
    const skill = whale ? 1250 + gauss() * 120 : 1500 + gauss() * 300;
    const kind: Kind = whale ? 'cartas altas, poca habilidad' : skill < 1250 ? 'principiante' : skill < 1550 ? 'intermedio' : skill < 1800 ? 'avanzado' : 'experto';
    // Nivel de cartas: crece con la experiencia; quien paga, mucho más alto.
    const baseLv = whale ? 13 : Math.max(1, Math.min(15, Math.round(4 + (skill - 1200) / 120 + gauss() * 2)));
    const deck = Array.from({ length: 6 }, (_, k) => ({ id: `c${k}`, base: 1, level: Math.max(1, Math.min(15, baseLv + Math.round(gauss()))) }));
    out.push({
      id: `p${i}`, region: pickRegion(), accountLevel: Math.max(1, Math.round(baseLv * 1.6)), gamesPlayed: 0,
      publicRating: { ...NEW_PLAYER }, rankedRating: { ...NEW_PLAYER }, publicPeak: 0, rankedPoints: 0,
      deck, recentPower: [], queuedAt: 0, skill, kind, wins: 0, games: 0, waits: [],
    });
  }
  return out;
}

const winProb = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400));

function run(mode: 'public' | 'ranked', players: Sim[], seconds: number, arrivalsPerSec: number) {
  let queue: Sim[] = [];
  const idle = new Set(players);
  const stats = { matches: 0, dPow: 0, dSkill: 0, ping: 0, fair: 0, waits: [] as number[], timeouts: 0, lateM: 0, lateFair: 0, lateSkill: 0 };
  for (let t = 0; t < seconds; t++) {
    // Llegadas a la cola.
    for (let k = 0; k < arrivalsPerSec; k++) {
      const arr = [...idle];
      if (!arr.length) break;
      const p = arr[Math.floor(rng.next() * arr.length)];
      idle.delete(p);
      p.queuedAt = t;
      queue.push(p);
    }
    const { pairs, waiting } = matchQueue(queue, t, mode);
    queue = waiting as Sim[];
    // Espera máxima: se sale de la cola (en el juego se le ofrecería una partida contra la IA).
    const maxWait = mode === 'public' ? PUBLIC_SEARCH.maxWait : RANKED_SEARCH.maxWait;
    queue = queue.filter((p) => { if (t - p.queuedAt > maxWait) { stats.timeouts++; idle.add(p); return false; } return true; });
    for (const [a0, b0] of pairs) {
      const a = a0 as Sim; const b = b0 as Sim;
      const powA = mode === 'public' ? deckPower(a.deck) : deckPower(normalizedDeck(a.deck, a.rankedPoints));
      const powB = mode === 'public' ? deckPower(b.deck) : deckPower(normalizedDeck(b.deck, b.rankedPoints));
      const edge = 700 * Math.log10(powA / powB); // +10 % de poder ≈ +29 Elo con log10… ×700 ≈ +70 Elo (supuesto documentado)
      const p = winProb(a.skill + edge, b.skill);
      const aWins = rng.next() < p;
      stats.matches++;
      stats.dPow += Math.abs(powA - powB);
      stats.dSkill += Math.abs(a.skill - b.skill);
      stats.ping += pingBetween(a, b);
      if (p >= 0.4 && p <= 0.6) stats.fair++;
      if (t > seconds * 2 / 3) { stats.lateM++; stats.lateSkill += Math.abs(a.skill + edge - b.skill); if (p >= 0.4 && p <= 0.6) stats.lateFair++; }
      for (const [me, op, won] of [[a, b, aWins], [b, a, !aWins]] as [Sim, Sim, boolean][]) {
        stats.waits.push(t - me.queuedAt);
        me.games++; me.gamesPlayed++; if (won) me.wins++;
        if (mode === 'public') {
          me.publicRating = update(me.publicRating, op.publicRating, won ? 1 : 0);
          me.publicPeak = recordPeak(me.publicPeak, me.publicRating);
          me.recentPower = [...me.recentPower, deckPower(me.deck)].slice(-5);
        } else {
          me.rankedPoints = Math.max(0, me.rankedPoints + rankedPointsDelta(me.rankedRating, op.rankedRating, won, me.rankedPoints));
          me.rankedRating = update(me.rankedRating, op.rankedRating, won ? 1 : 0);
        }
        idle.add(me);
      }
    }
  }
  return stats;
}

const pct = (x: number) => `${Math.round(x * 100)} %`;
const corr = (xs: number[], ys: number[]) => {
  const n = xs.length; const mx = xs.reduce((s, v) => s + v, 0) / n; const my = ys.reduce((s, v) => s + v, 0) / n;
  let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { a += (xs[i] - mx) * (ys[i] - my); b += (xs[i] - mx) ** 2; c += (ys[i] - my) ** 2; }
  return a / Math.sqrt(b * c);
};
const quant = (a: number[], q: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(q * (s.length - 1))] ?? 0; };

const out: string[] = ['# Simulación del emparejamiento (datos sintéticos, no de producción)', '', 'Generado con `npm run matchmaking`. 3.000 jugadores sintéticos, 18 h de cola simulada por modo (≈ 65 partidas por jugador), 3 llegadas a la cola por segundo.', ''];
for (const mode of ['public', 'ranked'] as const) {
  const players = makePlayers(3000);
  const s = run(mode, players, 18 * 3600, 3);
  out.push(`## ${mode === 'public' ? 'Partidas públicas' : 'Ranked'}`, '');
  out.push(`- Partidas: ${s.matches} · sin rival a tiempo (irían contra la IA): ${s.timeouts}`);
  out.push(`- Espera: media ${(s.waits.reduce((a, b) => a + b, 0) / s.waits.length).toFixed(1)} s · mediana ${quant(s.waits, 0.5)} s · 95 % por debajo de ${quant(s.waits, 0.95)} s`);
  out.push(`- Diferencia media de poder de mazo: ${(s.dPow / s.matches).toFixed(1)} puntos (100 = mazo a nivel 1)`);
  out.push(`- Diferencia media de habilidad real: ${Math.round(s.dSkill / s.matches)} Elo · partidas igualadas (40–60 % para cada uno): ${pct(s.fair / s.matches)}`);
  out.push(`- **Fase estable** (último tercio, ratings ya asentados): diferencia de fuerza real ${Math.round(s.lateSkill / Math.max(1, s.lateM))} Elo · partidas igualadas ${pct(s.lateFair / Math.max(1, s.lateM))}`);
  out.push(`- Ping medio: ${Math.round(s.ping / s.matches)} ms`);
  const played = players.filter((p) => p.games >= 10);
  const r = mode === 'public' ? played.map((p) => p.publicRating.rating) : played.map((p) => p.rankedRating.rating);
  out.push(`- El rating encuentra la habilidad real: correlación ${corr(played.map((p) => p.skill), r).toFixed(2)} (jugadores con ≥ 10 partidas)`);
  out.push('', '| Perfil | Jugadores | Partidas medias | % victorias | ' + (mode === 'ranked' ? 'Rango medio |' : 'Poder de mazo medio |'), '|---|---|---|---|---|');
  for (const k of ['principiante', 'intermedio', 'avanzado', 'experto', 'cartas altas, poca habilidad'] as Kind[]) {
    const g = players.filter((p) => p.kind === k && p.games > 0);
    const wr = g.reduce((s, p) => s + p.wins, 0) / Math.max(1, g.reduce((s, p) => s + p.games, 0));
    const extra = mode === 'ranked'
      ? (() => { const avg = g.reduce((s, p) => s + p.rankedPoints, 0) / Math.max(1, g.length); const t = rankedTier(avg); return `${t.name} ${t.division} (${Math.round(avg)} pts)`; })()
      : (g.reduce((s, p) => s + deckPower(p.deck), 0) / Math.max(1, g.length)).toFixed(0);
    out.push(`| ${k} | ${g.length} | ${(g.reduce((s, p) => s + p.games, 0) / Math.max(1, g.length)).toFixed(1)} | ${pct(wr)} | ${extra} |`);
  }
  out.push('');
}
writeFileSync('docs/matchmaking-report.md', out.join('\n') + '\n');
console.log(out.join('\n'));
