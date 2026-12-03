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

/** Opciones con el almacén lleno: quedarse el oro o cambiar una Ofrenda del almacén por la nueva. */
export interface FullStorageChoice {
  /** Ofrendas guardadas ahora mismo, por tipo (cuántas de cada). */
  stored: { kind: OfferingKind; count: number }[];
  onGold(): void;
  /** Cambia una Ofrenda de ese tipo por la nueva. Devuelve false si ya no se puede. */
  onSwap(kind: OfferingKind): boolean;
}

function offeringRow(o: { kind: OfferingKind; stored: boolean; bonusGold: number }, choice?: FullStorageChoice): HTMLElement {
  const name = OFFERINGS[o.kind].name;
  if (o.stored || !choice) {
    return h('p', { class: `result-offering${o.stored ? '' : ' full'}` },
      h('img', { src: offeringUrl(o.kind), alt: '' }),
      h('span', {}, o.stored ? `+1 ${name}` : `${name} · almacén lleno: +${o.bonusGold} de oro`));
  }
  const box = h('div', { class: 'result-choice', id: 'full-choice' });
  // Cambiar por otra del mismo tipo no sirve de nada: solo se ofrecen tipos distintos.
  const options = choice.stored.filter((st) => st.kind !== o.kind);
  const done = (img: OfferingKind | null, text: string) => {
    box.replaceChildren(h('p', { class: 'result-offering' }, img ? h('img', { src: offeringUrl(img), alt: '' }) : null, h('span', {}, text)));
  };
  const ask = () => box.replaceChildren(
    h('p', { class: 'result-offering full' }, h('img', { src: offeringUrl(o.kind), alt: '' }),
      h('span', {}, `¡${name}! Almacén lleno (10/10)`)),
    h('div', { class: 'rc-actions' },
      h('button', { class: 'btn-ghost', type: 'button', id: 'rc-gold', onclick: () => { choice.onGold(); done(null, `+${o.bonusGold} de oro en lugar de la ${name}`); } }, `Quedarme +${o.bonusGold} de oro`),
      options.length ? h('button', { class: 'btn-primary', type: 'button', id: 'rc-swap', onclick: pick }, 'Cambiar por una del almacén') : null,
    ));
  const pick = () => box.replaceChildren(
    h('p', { class: 'muted small' }, `Elige qué Ofrenda de tu almacén se elimina para dejar sitio a la ${name}:`),
    h('div', { class: 'rc-pick' },
      ...options.map((st) => h('button', { class: 'rc-of', type: 'button', 'data-kind': st.kind, 'aria-label': `Eliminar una ${OFFERINGS[st.kind].name}`,
        onclick: () => {
          if (choice.onSwap(st.kind)) done(o.kind, `+1 ${name} (sustituye a una ${OFFERINGS[st.kind].name})`);
          else ask();
        } },
        h('img', { src: offeringUrl(st.kind), alt: '' }),
        h('span', { class: 'rc-n' }, `×${st.count}`),
        h('span', { class: 'rc-name' }, OFFERINGS[st.kind].name.replace('Ofrenda ', '').replace(/^de /, '')))),
    ),
    h('button', { class: 'btn-ghost small', type: 'button', onclick: ask }, 'Volver'),
  );
  ask();
  return box;
}

export function resultPanel(
  result: MatchResult,
  stats: PlayerStats,
  reward: { xp: number; levelUp: boolean; gold: number; offering: { kind: OfferingKind; stored: boolean; bonusGold: number } | null },
  opts: { onRematch(): void; onMenu(): void; fullStorage?: FullStorageChoice },
): HTMLElement {
  const won = result.winner === 0;
  const title = result.winner === -1 ? 'Empate' : won ? 'Victoria' : 'Derrota';
  const pct = (v: number) => `${Math.round(v * 100)} %`;
  return h('div', { class: `overlay result ${result.winner === -1 ? 'draw' : won ? 'win' : 'lose'}`, role: 'dialog', 'aria-labelledby': 'result-title' },
    h('div', { class: 'panel' },
      h('h2', { id: 'result-title', class: 'result-title' }, title),
      h('p', { class: 'muted' }, REASONS[result.reason](won)),
      h('p', { class: 'reward' }, `+${reward.xp} PX · +${reward.gold} de oro` + (reward.levelUp ? ' · ¡Subes de nivel!' : '')),
      reward.offering ? offeringRow(reward.offering, opts.fullStorage) : null,
      reward.offering && !reward.offering.stored && opts.fullStorage ? null : h('p', { class: 'muted small' }, 'También avanza tu Ruta de Velaria.'),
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
