import { OFFERINGS, type OfferingKind } from '../../economy/config';
import { offeringUrl } from './sanctuary/offering';
import type { MatchResult, PlayerStats } from '../../sim';
import { h } from './dom';

const REASONS: Record<MatchResult['reason'], (won: boolean) => string> = {
  core: (won) => (won ? 'Has apagado el Gran Faro rival.' : 'Han apagado tu Gran Faro.'),
  score: (won) => (won ? 'Más faros apagados al acabar el tiempo.' : 'El rival apagó más faros antes del final.'),
  overtime: (won) => (won ? 'Apagaste el primer faro de la Noche Cerrada.' : 'El rival apagó el primer faro de la Noche Cerrada.'),
  tiebreak: () => 'Desempate por la vida que conservaba cada faro.',
  draw: () => 'Nadie consiguió ventaja ni en el desempate.',
};

export function resultPanel(
  result: MatchResult,
  stats: PlayerStats,
  reward: { xp: number; levelUp: boolean; gold: number; offering: { kind: OfferingKind; stored: boolean; bonusGold: number } | null },
  opts: { onRematch(): void; onMenu(): void },
): HTMLElement {
  const won = result.winner === 0;
  const title = result.winner === -1 ? 'Empate' : won ? 'Victoria' : 'Derrota';
  const pct = (v: number) => `${Math.round(v * 100)} %`;
  return h('div', { class: `overlay result ${result.winner === -1 ? 'draw' : won ? 'win' : 'lose'}`, role: 'dialog', 'aria-labelledby': 'result-title' },
    h('div', { class: 'panel' },
      h('h2', { id: 'result-title', class: 'result-title' }, title),
      h('p', { class: 'muted' }, REASONS[result.reason](won)),
      h('p', { class: 'reward' }, `+${reward.xp} PX · +${reward.gold} de oro` + (reward.levelUp ? ' · ¡Subes de nivel!' : '')),
      reward.offering
        ? h('p', { class: `result-offering${reward.offering.stored ? '' : ' full'}` },
          h('img', { src: offeringUrl(reward.offering.kind), alt: '' }),
          h('span', {}, reward.offering.stored ? `+1 ${OFFERINGS[reward.offering.kind].name}` : `${OFFERINGS[reward.offering.kind].name} · almacén lleno: +${reward.offering.bonusGold} de oro`))
        : null,
      h('p', { class: 'muted small' }, 'También avanza tu Ruta de Velaria.'),
      h('dl', { class: 'result-stats' },
        h('div', {}, h('dt', {}, 'Faros apagados'), h('dd', {}, `${result.score[0]} – ${result.score[1]}`)),
        h('div', {}, h('dt', {}, 'Vida de tus faros'), h('dd', {}, pct(result.structureHealth[0]))),
        h('div', {}, h('dt', {}, 'Lumbre gastada'), h('dd', {}, String(stats.energySpent))),
        h('div', {}, h('dt', {}, 'Daño a faros'), h('dd', {}, String(Math.round(stats.structureDamage)))),
      ),
      h('div', { class: 'actions' },
        h('button', { class: 'btn-primary', id: 'rematch', type: 'button', onclick: opts.onRematch }, 'Revancha'),
        h('button', { class: 'btn-ghost', id: 'menu', type: 'button', onclick: opts.onMenu }, 'Menú'),
      ),
    ),
  );
}
