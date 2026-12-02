/**
 * ENTRENAMIENTO DE LA IA (Maestro) por autojuego, y caza de fallos durante esas partidas.
 * Uso: npx tsx tools/train-ai.ts [--iters 60] [--seeds 8]
 *
 * 1. Campeón = los números actuales del Maestro. En cada ronda se crea un aspirante cambiando 2–4 números.
 * 2. Aspirante contra campeón en las seis variantes de arena (sin evento y los cinco eventos), cada semilla dos veces
 *    cambiando de bando (así no influye el lado). Si gana ≥ 56 %, se confirma con otra tanda nueva (≥ 53 % en total):
 *    solo entonces pasa a ser el campeón. Evita quedarse con mejoras que solo fueron suerte.
 * 3. Al final se mide el campeón contra el Maestro original con muchas partidas nuevas y se guarda
 *    src/sim/ai/maestro-tuning.json e informe en docs/ai-training.md.
 * Mientras tanto, cada partida comprueba invariantes (números válidos, nadie fuera del mapa, vida ≤ máximo, Lumbre en
 * rango, partida que termina, tropas atascadas) y los fallos se apuntan en el informe.
 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { STARTER_DECK } from '../src/data/decks';
import { loadGameContent } from '../src/data/loadContent';
import { DEFAULT_TUNING, RuleBasedAI, createMatch, step, type MapEventKind, type Tuning, type World } from '../src/sim';

interface Genome { tuning: Tuning; attackAt: number; defendDepth: number }
interface Job { id: number; a: Genome; b: Genome; seeds: number[] }
interface Result { id: number; a: number; b: number; draws: number; games: number; anomalies: string[]; seconds: number }

const ARENAS: (MapEventKind | null)[] = [null, 'quake', 'roots', 'frost', 'fog', 'dragon'];

// ---------------- Trabajador: juega lotes de partidas ----------------

function runWorker(): void {
  const content = loadGameContent();
  const rl = createInterface({ input: process.stdin });
  rl.on('line', (line) => {
    const job = JSON.parse(line) as Job;
    const t0 = Date.now();
    const res: Result = { id: job.id, a: 0, b: 0, draws: 0, games: 0, anomalies: [], seconds: 0 };
    for (const seed of job.seeds) {
      for (const kind of ARENAS) {
        for (const aTeam of [0, 1] as const) {
          const w = createMatch({ content, seed, decks: [STARTER_DECK, STARTER_DECK], mapEvent: kind });
          const ga = job.a;
          const gb = job.b;
          const ais = [0, 1].map((team) => {
            const g = team === aTeam ? ga : gb;
            return new RuleBasedAI(team as 0 | 1, 'maestro', seed * 31 + team * 7 + (team === aTeam ? 0 : 1000), { tuning: g.tuning, attackAt: g.attackAt, defendDepth: g.defendDepth });
          });
          let guard = 0;
          while (w.phase !== 'ended' && guard++ < 20 * 60 * 15) {
            step(w, ais.map((ai) => ai.decide(w)).filter((x) => x !== null));
            if (guard % 20 === 0) check(w, kind, seed, res.anomalies);
          }
          if (w.phase !== 'ended') res.anomalies.push(`partida sin terminar tras 15 min (arena ${kind ?? 'sin evento'}, semilla ${seed})`);
          res.games++;
          const win = w.result?.winner;
          if (win === undefined || win === null) res.draws++;
          else if (win === aTeam) res.a++;
          else res.b++;
        }
      }
    }
    res.seconds = (Date.now() - t0) / 1000;
    process.stdout.write(`${JSON.stringify(res)}\n`);
  });
}

/** Invariantes de la simulación: si algo falla aquí, es un fallo del juego. */
function check(w: World, kind: MapEventKind | null, seed: number, out: string[]): void {
  if (out.length > 40) return;
  const where = `(arena ${kind ?? 'sin evento'}, semilla ${seed}, t=${w.time.toFixed(1)} s)`;
  for (const p of w.players) {
    if (!Number.isFinite(p.energy) || p.energy < -1e-6 || p.energy > w.rules.energy.max + 1e-6) out.push(`Lumbre fuera de rango: ${p.energy} ${where}`);
  }
  for (const e of w.entities) {
    if (e.dead) continue;
    const bad = !Number.isFinite(e.pos.x) || !Number.isFinite(e.pos.y) || !Number.isFinite(e.hp);
    if (bad) out.push(`valor no numérico en ${e.defId} ${where}`);
    if (e.pos.x < -0.5 || e.pos.x > w.arena.width + 0.5 || e.pos.y < -0.5 || e.pos.y > w.arena.height + 0.5) out.push(`${e.defId} fuera del mapa (${e.pos.x.toFixed(2)}, ${e.pos.y.toFixed(2)}) ${where}`);
    if (e.hp > e.maxHp + 1e-6) out.push(`${e.defId} con más vida que el máximo (${e.hp}/${e.maxHp}) ${where}`);
    if (e.kind === 'unit' && e.stuckTicks > 20 * 12) out.push(`${e.defId} atascado más de 12 s en (${e.pos.x.toFixed(1)}, ${e.pos.y.toFixed(1)}) ${where}`);
  }
}

// ---------------- Coordinador ----------------

type Key = keyof Tuning;
const RANGES: Record<Key, [number, number]> = {
  horizon: [2, 6], elixirHp: [120, 480], wCore: [1.5, 5], wPost: [0.7, 3], wUnit: [0.2, 1.3], wScore: [800, 6000],
  minThreatValue: [0.5, 3.5], minThreatEnergy: [3, 9], rangedBehind: [2.5, 6.5], meleeBehind: [0.6, 3.2], supportOffset: [1, 4.5],
  counterPushHp: [500, 2200], counterPushEnergy: [3, 8], tankMargin: [0, 3.5], slowY: [22, 27.5], fastY: [16.6, 21.5], laneTie: [50, 700],
};
const EXTRA: Record<'attackAt' | 'defendDepth', [number, number]> = { attackAt: [5, 10], defendDepth: [-3, 3] };

function mutate(g: Genome, scale: number, rnd: () => number): { g: Genome; changed: string[] } {
  const keys = [...Object.keys(RANGES), 'attackAt', 'defendDepth'];
  const n = 2 + Math.floor(rnd() * 3);
  const next: Genome = { tuning: { ...g.tuning }, attackAt: g.attackAt, defendDepth: g.defendDepth };
  const changed: string[] = [];
  for (let i = 0; i < n; i++) {
    const k = keys[Math.floor(rnd() * keys.length)];
    const [lo, hi] = (RANGES as Record<string, [number, number]>)[k] ?? EXTRA[k as 'attackAt'];
    const cur = k in RANGES ? next.tuning[k as Key] : next[k as 'attackAt'];
    const v = Math.max(lo, Math.min(hi, cur + (rnd() * 2 - 1) * (hi - lo) * scale));
    const r = Math.round(v * 100) / 100;
    if (k in RANGES) next.tuning[k as Key] = r;
    else next[k as 'attackAt'] = r;
    changed.push(`${k} ${cur} → ${r}`);
  }
  return { g: next, changed };
}

async function main(): Promise<void> {
  const arg = (name: string, d: number) => Number(process.argv[process.argv.indexOf(name) + 1]) || d;
  const ITERS = arg('--iters', 60);
  const SEEDS = arg('--seeds', 8);
  const W = 4;
  const workers = Array.from({ length: W }, () => {
    const p = spawn(process.execPath, [...process.execArgv, process.argv[1], '--worker'], { stdio: ['pipe', 'pipe', 'inherit'] });
    const pending = new Map<number, (r: Result) => void>();
    createInterface({ input: p.stdout! }).on('line', (l) => {
      const r = JSON.parse(l) as Result;
      pending.get(r.id)?.(r);
      pending.delete(r.id);
    });
    return { p, pending };
  });
  let jobId = 0;
  let seedBase = 1000;
  const anomalies = new Map<string, number>();
  let totalGames = 0;
  /** Juega `seeds` semillas nuevas (× 6 arenas × 2 bandos) repartidas entre los trabajadores. */
  const match = async (a: Genome, b: Genome, seeds: number): Promise<{ rate: number; games: number }> => {
    const list = Array.from({ length: seeds }, () => seedBase++);
    const chunks = Array.from({ length: W }, (_, i) => list.filter((_, j) => j % W === i)).filter((c) => c.length);
    const results = await Promise.all(chunks.map((seedsChunk, i) => new Promise<Result>((res) => {
      const id = jobId++;
      workers[i].pending.set(id, res);
      workers[i].p.stdin!.write(`${JSON.stringify({ id, a, b, seeds: seedsChunk } satisfies Job)}\n`);
    })));
    let wa = 0;
    let games = 0;
    for (const r of results) {
      wa += r.a + r.draws * 0.5;
      games += r.games;
      for (const an of r.anomalies) {
        const key = an.replace(/\(arena[^)]*\)/, '').replace(/[\d.]+/g, '#');
        anomalies.set(key, (anomalies.get(key) ?? 0) + 1);
        if ((anomalies.get(key) ?? 0) === 1) anomalies.set(`EJEMPLO ${an}`, 1);
      }
    }
    totalGames += games;
    return { rate: wa / games, games };
  };

  const original: Genome = { tuning: { ...DEFAULT_TUNING }, attackAt: 7.3, defendDepth: 1 };
  let champ: Genome = JSON.parse(JSON.stringify(original));
  let s = 1234567;
  const rnd = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
  const log: string[] = [];
  const t0 = Date.now();
  for (let it = 1; it <= ITERS; it++) {
    const scale = 0.3 * (1 - (it - 1) / ITERS) + 0.06;
    const { g, changed } = mutate(champ, scale, rnd);
    const r1 = await match(g, champ, SEEDS);
    let verdict = `rechazado (${(r1.rate * 100).toFixed(1)} %)`;
    if (r1.rate >= 0.56) {
      const r2 = await match(g, champ, SEEDS);
      const both = (r1.rate + r2.rate) / 2;
      if (both >= 0.53) {
        champ = g;
        verdict = `ADOPTADO (${(r1.rate * 100).toFixed(1)} % y confirmación ${(r2.rate * 100).toFixed(1)} %)`;
      } else verdict = `no confirmado (${(r1.rate * 100).toFixed(1)} % → ${(r2.rate * 100).toFixed(1)} %)`;
    }
    const line = `${it}. ${changed.join(', ')} → ${verdict}`;
    log.push(line);
    console.log(`[${((Date.now() - t0) / 1000).toFixed(0)} s] ${line}`);
  }
  // Prueba final con partidas nuevas: campeón contra el Maestro original.
  const final = await match(champ, original, 60);
  console.log(`FINAL: campeón vs Maestro original ${(final.rate * 100).toFixed(1)} % en ${final.games} partidas`);
  for (const w of workers) w.p.kill();

  writeFileSync('src/sim/ai/maestro-tuning.json', `${JSON.stringify({
    note: 'Valores del Maestro entrenados por autojuego (tools/train-ai.ts). Vacío = valores de siempre.',
    winRateVsPrevious: Math.round(final.rate * 1000) / 1000,
    games: totalGames,
    attackAt: champ.attackAt,
    defendDepth: champ.defendDepth,
    tuning: champ.tuning,
  }, null, 1)}\n`);
  const diff = (Object.keys(RANGES) as Key[]).filter((k) => champ.tuning[k] !== original.tuning[k]).map((k) => `| ${k} | ${original.tuning[k]} | ${champ.tuning[k]} |`);
  for (const k of ['attackAt', 'defendDepth'] as const) if (champ[k] !== original[k]) diff.push(`| ${k} | ${original[k]} | ${champ[k]} |`);
  const anomalyRows = [...anomalies.entries()].filter(([k]) => !k.startsWith('EJEMPLO')).map(([k, n]) => `- ${n} × ${k}`);
  const examples = [...anomalies.keys()].filter((k) => k.startsWith('EJEMPLO')).slice(0, 15).map((k) => `- ${k.replace('EJEMPLO ', '')}`);
  writeFileSync('docs/ai-training.md', [
    '# Entrenamiento de la IA (Maestro) — generado por `npx tsx tools/train-ai.ts`', '',
    `- Partidas jugadas: **${totalGames}** (Maestro contra Maestro, seis variantes de arena, los dos bandos).`,
    `- Resultado final: el Maestro entrenado gana el **${(final.rate * 100).toFixed(1)} %** contra el Maestro anterior en ${final.games} partidas nuevas.`,
    '', '## Números que cambiaron', '', '| Parámetro | Antes | Ahora |', '|---|---|---|', ...(diff.length ? diff : ['| (ninguno) | | |']),
    '', '## Rondas', '', ...log.map((l) => `- ${l}`),
    '', '## Fallos detectados en las partidas (invariantes)', '', ...(anomalyRows.length ? anomalyRows : ['- Ninguno: todas las partidas terminaron, sin valores imposibles ni tropas fuera del mapa o atascadas.']),
    ...(examples.length ? ['', 'Ejemplos:', ...examples] : []), '',
  ].join('\n'));
  console.log('guardado: src/sim/ai/maestro-tuning.json y docs/ai-training.md');
}

if (process.argv.includes('--worker')) runWorker();
else void main();
