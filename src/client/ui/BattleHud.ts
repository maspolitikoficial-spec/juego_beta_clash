/**
 * Interfaz del combate en HTML: reloj, faros apagados, mano de cartas, próximas cartas, barra de Lumbre y avisos.
 * Se actualiza leyendo el estado del mundo; las acciones del jugador salen por callbacks.
 */
import { remainingTime, type DeployError, type GameContent, type GameEvent, type World } from '../../sim';
import type { Portraits } from '../render/portraits';
import { h } from './dom';
import { DEPLOY_ERRORS, formatTime } from './labels';

export interface HudCallbacks {
  onCardDown(index: number, ev: PointerEvent): void;
  onPause(): void;
}

export class BattleHud {
  readonly top: HTMLElement;
  readonly panel: HTMLElement;
  private readonly toasts: HTMLElement;
  private readonly clock: HTMLElement;
  private readonly phaseLabel: HTMLElement;
  private readonly scoreAlly: HTMLElement;
  private readonly scoreFoe: HTMLElement;
  private readonly cardsEl: HTMLElement;
  private readonly nextEl: HTMLElement;
  private readonly energyFill: HTMLElement;
  private readonly energyNum: HTMLElement;
  private cardButtons: HTMLButtonElement[] = [];
  private handKey = '';
  private selected = -1;

  constructor(
    private readonly content: GameContent,
    private readonly portraits: Portraits,
    private readonly cb: HudCallbacks,
  ) {
    this.clock = h('span', { class: 'time' }, '3:00');
    this.phaseLabel = h('span', { class: 'phase' });
    this.scoreAlly = h('span', { class: 'score ally', title: 'Faros rivales apagados' }, '0');
    this.scoreFoe = h('span', { class: 'score foe', title: 'Faros tuyos apagados' }, '0');
    this.top = h('div', { class: 'hud-top' },
      h('button', { class: 'icon-btn', id: 'pause', type: 'button', 'aria-label': 'Pausa', onclick: () => cb.onPause() }, h('span', { class: 'pause-glyph' })),
      h('div', { class: 'clock-box' }, this.scoreAlly, h('div', { class: 'clock' }, this.clock, this.phaseLabel), this.scoreFoe),
    );
    this.toasts = h('div', { class: 'toasts', 'aria-live': 'polite' });
    this.top.append(this.toasts);

    this.nextEl = h('div', { class: 'next-cards' });
    this.cardsEl = h('div', { class: 'cards' });
    this.energyFill = h('div', { class: 'energy-fill' });
    this.energyNum = h('span', { class: 'energy-num' }, '0');
    this.panel = h('div', { class: 'hand-panel' },
      h('div', { class: 'hand-row' }, h('div', { class: 'next' }, h('span', { class: 'next-label' }, 'Próximas'), this.nextEl), this.cardsEl),
      h('div', { class: 'energy', role: 'meter', 'aria-label': 'Lumbre', 'aria-valuemin': '0', 'aria-valuemax': '10' },
        this.energyNum,
        h('div', { class: 'energy-bar' }, this.energyFill, h('div', { class: 'energy-ticks' })),
      ),
    );
  }

  setSelected(index: number): void {
    this.selected = index;
    this.cardButtons.forEach((b, i) => b.classList.toggle('sel', i === index));
  }

  toast(text: string, kind: 'info' | 'good' | 'bad' | 'warn' = 'info'): void {
    const t = h('div', { class: `toast ${kind}` }, text);
    this.toasts.append(t);
    while (this.toasts.children.length > 3) this.toasts.firstElementChild?.remove();
    setTimeout(() => t.classList.add('out'), 1800);
    setTimeout(() => t.remove(), 2200);
  }

  showDeployError(reason: DeployError): void {
    this.toast(DEPLOY_ERRORS[reason], 'warn');
  }

  private rebuildHand(world: World): void {
    const p = world.players[0];
    this.cardButtons = p.hand.map((id, i) => {
      const c = this.content.characters[id];
      const b = h('button', { class: `card flame-${c.flame}`, type: 'button', id: `card-${i}`, 'aria-label': `${c.name}, coste ${c.cost}`, title: `${c.name}: ${c.ui.abilityName}` },
        h('img', { src: this.portraits[id], alt: '', draggable: 'false' }),
        h('span', { class: 'card-name' }, c.name),
        h('span', { class: 'cost' }, String(c.cost)),
        h('span', { class: 'key', 'data-alt': 'QWER'[i] ?? '' }, String(i + 1)),
      );
      b.addEventListener('pointerdown', (ev) => this.cb.onCardDown(i, ev));
      return b;
    });
    this.cardsEl.replaceChildren(...this.cardButtons);
    this.nextEl.replaceChildren(
      ...p.queue.slice(0, world.rules.visibleNext).map((id) => h('img', { src: this.portraits[id], alt: this.content.characters[id].name, title: this.content.characters[id].name })),
    );
    this.setSelected(this.selected);
  }

  update(world: World, events: GameEvent[]): void {
    const p = world.players[0];
    const key = p.hand.join(',') + '|' + p.queue.slice(0, world.rules.visibleNext).join(',');
    if (key !== this.handKey) {
      this.handKey = key;
      this.rebuildHand(world);
    }
    p.hand.forEach((id, i) => this.cardButtons[i]?.classList.toggle('poor', this.content.characters[id].cost > p.energy + 1e-9));

    const max = world.rules.energy.max;
    this.energyFill.style.width = `${(p.energy / max) * 100}%`;
    this.energyNum.textContent = String(Math.floor(p.energy + 1e-9));
    this.panel.querySelector('.energy')?.setAttribute('aria-valuenow', String(Math.floor(p.energy)));

    const left = remainingTime(world);
    this.clock.textContent = formatTime(left);
    this.clock.classList.toggle('urgent', left <= 10 && world.phase !== 'ended');
    this.phaseLabel.textContent = world.phase === 'overtime' ? 'Noche Cerrada' : world.doubleEnergy ? 'Lumbre ×2' : '';
    this.top.classList.toggle('overtime', world.phase === 'overtime');
    this.scoreAlly.textContent = String(world.score[0]);
    this.scoreFoe.textContent = String(world.score[1]);

    for (const ev of events) {
      if (ev.type === 'phase') {
        if (ev.phase === 'double') this.toast('Crepúsculo: la Lumbre se recarga al doble', 'info');
        else this.toast('Noche Cerrada: el primer faro apagado gana', 'warn');
      } else if (ev.type === 'structureDestroyed') {
        const core = ev.structureType === 'core';
        if (ev.team === 1) this.toast(core ? '¡Gran Faro rival apagado!' : '¡Farol rival apagado!', 'good');
        else this.toast(core ? 'Han apagado tu Gran Faro' : 'Han apagado uno de tus Faroles', 'bad');
      } else if (ev.type === 'rescoldo' && ev.team === 0) {
        this.toast(`Rescoldo: +${ev.energy} de Lumbre`, 'info');
      } else if (ev.type === 'deployRejected' && ev.team === 0) {
        this.showDeployError(ev.reason);
      }
    }
  }
}
