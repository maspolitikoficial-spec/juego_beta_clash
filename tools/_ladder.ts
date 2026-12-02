import { STARTER_DECK } from '../src/data/decks';
import { loadGameContent } from '../src/data/loadContent';
import { RuleBasedAI, createMatch, step, type Difficulty } from '../src/sim';
const content = loadGameContent();
for (const [a, b] of [['maestro', 'aprendiz'], ['guardian', 'aprendiz'], ['maestro', 'guardian']] as [Difficulty, Difficulty][]) {
  let wa = 0, wb = 0;
  for (let i = 0; i < 100; i++) {
    const w = createMatch({ content, seed: 900 + i, decks: [STARTER_DECK, STARTER_DECK] });
    const s = i % 2;
    const ais = s === 0 ? [new RuleBasedAI(0, a, i * 3 + 1), new RuleBasedAI(1, b, i * 3 + 2)] : [new RuleBasedAI(0, b, i * 3 + 1), new RuleBasedAI(1, a, i * 3 + 2)];
    while (w.phase !== 'ended') step(w, ais.map((ai) => ai.decide(w)).filter((x) => x !== null));
    const win = w.result!.winner;
    if (win === s) wa++; else if (win !== -1) wb++;
  }
  console.log(a, wa, 'vs', b, wb);
}
