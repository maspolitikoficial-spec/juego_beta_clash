/**
 * Ruta de Velaria (Beta) — referencia: docs/referencias/ruta-de-velaria.webp.
 * Recorrido de 10 hitos sobre el paisaje de la referencia (preparado con tools/cut-route.py). Los datos salen de
 * src/economy/config.ts (ROUTE_REWARDS) y el estado de src/economy/economy.ts; aquí solo se dibuja.
 */
import { OFFERINGS, ROUTE_REWARDS, routeXpFor, type OfferingKind, type RouteReward } from '../../economy/config';
import { routeState, routeUnlocked, type Economy } from '../../economy/economy';
import { TEST_TOOLS, h } from './dom';
import { fmt } from './format';

const ROUTE_ART = import.meta.glob<string>('../assets/route/*.webp', { eager: true, import: 'default' });
// Solo lo que usa la Ruta: la Ofrenda (fotograma 1), su icono y los iconos de recompensa.
const OFFER_ART = import.meta.glob<string>(['../assets/offerings/*-1.webp', '../assets/offerings/*-icono.webp', '../assets/offerings/icono-*.webp'], { eager: true, import: 'default' });
const r = (name: string): string => ROUTE_ART[`../assets/route/${name}.webp`] ?? '';
const of = (name: string): string => OFFER_ART[`../assets/offerings/${name}.webp`] ?? '';

/** Tamaño del escenario y posición de cada hito (objeto y disco del número), en píxeles del escenario. */
const SCENE = { w: 1545, h: 683 };
const NODES: { item: [number, number]; badge: [number, number] }[] = [
  { item: [143, 505], badge: [143, 556] },
  { item: [355, 483], badge: [355, 545] },
  { item: [555, 463], badge: [555, 530] },
  { item: [470, 263], badge: [470, 345] },
  { item: [665, 290], badge: [665, 338] },
  { item: [855, 263], badge: [855, 346] },
  { item: [1023, 293], badge: [1023, 368] },
  { item: [1180, 398], badge: [1180, 471] },
  { item: [1402, 330], badge: [1408, 408] },
  { item: [1335, 112], badge: [1335, 186] },
];

export type NavId = 'inicio' | 'coleccion' | 'progresion' | 'ruta' | 'misiones' | 'tienda';
const SIDEBAR: { id: NavId; label: string; icon: string; ready: boolean }[] = [
  { id: 'inicio', label: 'Inicio', icon: 'nav-inicio', ready: true },
  { id: 'coleccion', label: 'Colección', icon: 'nav-coleccion', ready: true },
  { id: 'progresion', label: 'Progresión', icon: 'nav-progresion', ready: true },
  { id: 'ruta', label: 'Ruta de Velaria', icon: 'emblema', ready: true },
  { id: 'misiones', label: 'Misiones', icon: 'nav-misiones', ready: true },
  { id: 'tienda', label: 'Tienda', icon: 'nav-tienda', ready: false },
];

export function rewardIcon(rw: RouteReward, big = false): string {
  if (rw.type === 'gold') return r('oro');
  if (rw.type === 'fragments') return r('fragmentos');
  return of(`${rw.kind}-${big ? 1 : 'icono'}`);
}

/** Tipo de efecto de cada recompensa: oro, fragmentos o la Ofrenda concreta. */
export type FxKind = 'gold' | 'fragments' | OfferingKind;
export const fxKind = (rw: RouteReward): FxKind => (rw.type === 'offering' ? rw.kind : rw.type);

/**
 * Estallido de partículas con la estética de la recompensa: monedas que saltan y caen (oro), esquirlas de carta
 * violetas (fragmentos), ascuas (Ámbar), copos y esquirlas de hielo (Cobalto), hojas (Jade), humo y chispas violetas
 * (Ceniza) y rayos y estrellas doradas (Primordial).
 */
export function burst(host: HTMLElement, kind: FxKind, n: number, spread = 1): void {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const layer = h('span', { class: `rt-burst fx-${kind}`, 'aria-hidden': 'true' });
  host.append(layer);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
    const d = (0.6 + Math.random() * 0.7) * spread;
    const p = h('span', { class: 'rt-p', style: `--dx:${Math.cos(a) * d}em;--dy:${Math.sin(a) * d * 0.7 - 0.6 * spread}em;--r:${Math.round(Math.random() * 360)}deg;--t:${0.55 + Math.random() * 0.45}s;--s:${0.6 + Math.random() * 0.7}` });
    layer.append(p);
  }
  window.setTimeout(() => layer.remove(), 1200);
}

/** Rótulo corto bajo cada hito (como en la referencia). */
function shortLabel(rw: RouteReward): string {
  if (rw.type === 'gold') return 'Oro';
  if (rw.type === 'fragments') return 'Fragmentos';
  return rw.kind === 'primordial' ? 'Primordial' : OFFERINGS[rw.kind].name.replace('Ofrenda de ', '');
}

export function rewardLabel(rw: RouteReward): [string, string] {
  if (rw.type === 'gold') return ['Oro', `×${fmt(rw.amount)}`];
  if (rw.type === 'fragments') return ['Fragmentos (aleatorio)', `×${rw.amount}`];
  return [OFFERINGS[rw.kind].name, '×1'];
}

const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#16a34a" stroke="#052e16" stroke-width="1.5"/><path d="M6 12.5l4 4 8-9" fill="none" stroke="#ecfdf5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" fill="#f5c542" stroke="#5a3a0a" stroke-width="1.5"/><path fill="none" stroke="#f5c542" stroke-width="2.4" d="M8 10V7a4 4 0 0 1 8 0v3"/><rect x="11" y="14" width="2" height="4" fill="#5a3a0a"/></svg>';
const HOURGLASS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#f5c542" d="M6 2h12v2h-1v3l-4 5 4 5v3h1v2H6v-2h1v-3l4-5-4-5V4H6z"/><path fill="#7a4b0a" d="M9 5h6v2l-3 4-3-4zM9 19v-2l3-3 3 3v2z"/></svg>';

const svg = (markup: string, cls: string): HTMLElement => {
  const e = h('span', { class: cls });
  e.innerHTML = markup;
  return e;
};

export interface RouteUi {
  economy: Economy;
  onNav(id: NavId): void;
  onSelect(level: number): void;
  /** Reclamar un hito disponible: abre la escena de recompensa. */
  onClaim(level: number): void;
  onTestXp(): void;
}

export function routeScreen(ui: RouteUi, style: string): HTMLElement {
  const e = ui.economy;
  const claimed = e.routeClaimed.length;
  const total = ROUTE_REWARDS.length;
  const current = Math.min(total, claimed + 1);
  const pct = Math.round((claimed / total) * 100);
  const unlocked = routeUnlocked(e);

  const side = h('nav', { class: 'rt-side', 'aria-label': 'Navegación' },
    ...SIDEBAR.map((n) => h('button', {
      class: 'rt-nav' + (n.id === 'ruta' ? ' on' : '') + (n.ready ? '' : ' soon'), type: 'button', 'data-fx': n.ready ? 'tab' : 'locked',
      'aria-current': n.id === 'ruta' ? 'page' : undefined, 'aria-label': n.ready ? n.label : `${n.label} (próximamente)`, onclick: () => ui.onNav(n.id),
    }, h('img', { src: r(n.icon), alt: '' }), h('span', {}, n.label))));

  const head = h('header', { class: 'rt-head' },
    h('img', { class: 'rt-emblem', src: r('emblema'), alt: '' }),
    h('div', { class: 'rt-head-text' },
      h('h2', {}, 'Ruta de Velaria ', h('small', {}, '(Beta)')),
      h('p', {}, 'Completa este recorrido introductorio y obtén recompensas exclusivas.'),
      h('p', { class: 'rt-time' }, svg(HOURGLASS, 'rt-ico'), 'Duración estimada: 2–3 horas')),
    h('span', { class: 'rt-levels' }, svg(HOURGLASS, 'rt-ico'), `${total} niveles`));

  // Escenario con los hitos. Coordenadas en % del escenario: se adapta a cualquier tamaño.
  const px = (x: number) => `${(x / SCENE.w) * 100}%`;
  const py = (y: number) => `${(y / SCENE.h) * 100}%`;
  const nodes = ROUTE_REWARDS.map((rw, i) => {
    const level = i + 1;
    const st = routeState(e, level);
    const n = NODES[i];
    const final = level === total;
    const [title, amount] = rewardLabel(rw);
    const offering = rw.type === 'offering';
    return h('button', {
      class: `rt-node rt-${st}${final ? ' rt-final' : ''}${offering ? ' rt-offering' : ''}`, type: 'button', 'data-level': level,
      'data-fx': st === 'claimable' ? 'gold' : st === 'locked' ? 'locked' : 'spark',
      'aria-label': `Nivel ${level}: ${title} ${amount}. ${st === 'claimed' ? 'Reclamado' : st === 'claimable' ? 'Disponible' : 'Bloqueado'}`,
      style: `left:${px(n.item[0])};top:${py(n.item[1])};--bx:${((n.badge[0] - n.item[0]) / SCENE.h) * 100}cqh;--by:${((n.badge[1] - n.item[1]) / SCENE.h) * 100}cqh`,
      'data-kind': fxKind(rw),
      onclick: (ev: Event) => {
        const node = ev.currentTarget as HTMLElement;
        burst(node, fxKind(rw), 14);
        window.setTimeout(() => (st === 'claimable' ? ui.onClaim(level) : ui.onSelect(level)), 260);
      },
    },
    h('span', { class: 'rt-aura' }),
    h('img', { class: 'rt-item', src: rewardIcon(rw, true), alt: '', style: offering ? `--glow:${OFFER_GLOW[(rw as { kind: OfferingKind }).kind]}` : '' }),
    h('span', { class: 'rt-badge' }, String(level)),
    h('span', { class: 'rt-label' }, h('span', {}, shortLabel(rw)), h('b', {}, amount)),
    st === 'claimed' ? svg(CHECK, 'rt-state') : st === 'locked' ? svg(LOCK, 'rt-state') : h('span', { class: 'rt-claim' }, '¡Reclamar!'));
  });
  const scene = h('div', { class: 'rt-scene', style: `background-image:url(${r('escenario')})` }, ...nodes);
  // La cabecera va sobre el paisaje, arriba a la izquierda, como en la referencia.
  const scroller = h('div', { class: 'rt-scroll' }, scene);


  const nextXp = claimed >= total ? null : routeXpFor(Math.max(claimed, unlocked) + 1);
  const progress = h('section', { class: 'rt-panel rt-progress' },
    h('img', { class: 'rt-emblem small', src: r('emblema'), alt: '' }),
    h('div', { class: 'rt-progress-main' },
      h('p', { class: 'rt-progress-kicker' }, 'Progreso de la Ruta'),
      h('p', { class: 'rt-progress-level' }, claimed >= total ? 'Ruta completada' : `Nivel ${current} de ${total}`),
      h('div', { class: 'rt-bar' }, h('span', { style: `width:${pct}%` })),
      h('p', { class: 'rt-xp' }, nextXp === null ? '¡Has completado la Ruta!' : unlocked > claimed ? `Tienes ${unlocked - claimed} hito${unlocked - claimed > 1 ? 's' : ''} por reclamar` : `PX de Ruta: ${fmt(e.routeXp)} / ${fmt(nextXp)} · se gana jugando Vigilias`)),
    unlocked > claimed && claimed < total
      ? h('button', { class: 'btn-primary rt-claim-btn', type: 'button', 'data-fx': 'gold', onclick: () => ui.onClaim(claimed + 1) }, `Reclamar nivel ${claimed + 1}`)
      : h('span', { class: 'rt-pct' }, `${pct}%`));

  // Recompensas totales, agrupadas a partir de los datos.
  const totals: { key: string; rw: RouteReward; n: number }[] = [];
  for (const rw of ROUTE_REWARDS) {
    const key = rw.type === 'offering' ? rw.kind : rw.type;
    const t = totals.find((x) => x.key === key);
    const add = rw.type === 'offering' ? 1 : rw.amount;
    if (t) t.n += add;
    else totals.push({ key, rw, n: add });
  }
  const order = ['gold', 'fragments', 'ceniza', 'ambar', 'cobalto', 'jade', 'primordial'];
  totals.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  const sums = h('section', { class: 'rt-panel rt-totals' },
    h('p', { class: 'rt-progress-kicker' }, 'Recompensas totales'),
    h('div', { class: 'rt-total-row' }, ...totals.map((t) => h('div', { class: 'rt-total', title: rewardLabel(t.rw)[0] },
      h('img', { src: rewardIcon(t.rw), alt: rewardLabel(t.rw)[0] }), h('b', {}, `×${fmt(t.n)}`)))));

  const test = !TEST_TOOLS ? null : h('details', { class: 'of-test rt-test' }, h('summary', {}, 'Pruebas (temporal)'),
    h('button', { class: 'btn-ghost', type: 'button', onclick: () => ui.onTestXp() }, 'Desbloquear el siguiente hito'));

  return h('section', { class: 'rt', style, 'aria-label': 'Ruta de Velaria' },
    side, h('div', { class: 'rt-main' }, head, scroller, h('div', { class: 'rt-bottom' }, progress, sums), test));
}

const OFFER_GLOW: Record<OfferingKind, string> = {
  ambar: '#ffa53a', cobalto: '#5fb4ff', jade: '#7ee05a', ceniza: '#b46bff', primordial: '#ffe7a0', celestial: '#a78bfa',
};

/** Ficha de un hito: recompensa, estado y botón de reclamar. */
export function routeNodeSheet(level: number, economy: Economy, onClaim: () => void, onClose: () => void, claimedText?: string): HTMLElement {
  const rw = ROUTE_REWARDS[level - 1];
  const st = routeState(economy, level);
  const [title, amount] = rewardLabel(rw);
  const why = st === 'claimed'
    ? claimedText ?? 'Ya has reclamado esta recompensa.'
    : st === 'claimable' ? '¡Disponible! Reclámala para añadirla a tu inventario.'
      : level > economy.routeClaimed.length + 1 ? `Primero reclama el nivel ${economy.routeClaimed.length + 1}.`
        : `Se desbloquea con ${fmt(routeXpFor(level))} PX de Ruta (tienes ${fmt(economy.routeXp)}).`;
  const kind = fxKind(rw);
  const art = h('div', { class: `rt-sheet-art fx-${kind}` }, h('span', { class: 'rt-sheet-glow' }), h('img', { src: rewardIcon(rw, true), alt: '' }));
  requestAnimationFrame(() => burst(art, kind, 22, 1.8));
  const claim = () => {
    art.closest('.rt-sheet')?.classList.add('claiming');
    burst(art, kind, 40, 3);
    window.setTimeout(onClaim, 450);
  };
  const wrap = h('div', { class: 'm-modal', role: 'dialog', 'aria-label': `Nivel ${level}`, onclick: (ev: Event) => { if (ev.target === wrap) onClose(); } },
    h('div', { class: `m-modal-box rt-sheet rt-${st}` },
      h('p', { class: 'rt-progress-kicker' }, `Ruta de Velaria · Nivel ${level} de ${ROUTE_REWARDS.length}`),
      art,
      h('h2', { class: 'm-panel-title' }, `${title} ${amount}`),
      rw.type === 'fragments' ? h('p', { class: 'm-muted' }, 'Fragmentos de un Guardián al azar. Si ya está al nivel 15, se convierten en oro (15 por fragmento).') : null,
      rw.type === 'offering' ? h('p', { class: 'm-muted' }, `${OFFERINGS[rw.kind].description} Se guarda en tu inventario de Ofrendas.`) : null,
      h('p', { class: 'rt-why' }, why),
      h('div', { class: 'm-actions' },
        st === 'claimable' ? h('button', { class: 'btn-primary', id: 'rt-claim', type: 'button', onclick: claim }, 'Reclamar') : null,
        h('button', { class: 'btn-ghost', type: 'button', onclick: onClose }, 'Volver'))));
  return wrap;
}

/**
 * Escena de recompensa al reclamar un hito (diseño propio): el sello dorado de la Ruta gira y se resquebraja con
 * rayos de luz, se abre con un destello y aparece la recompensa con partículas de su estética; la cantidad cuenta
 * hacia arriba. La recompensa ya está guardada antes de empezar: la escena solo la muestra.
 */
export function claimScene(level: number, reward: { title: string; amount: number; icon: string; note?: string; kind: FxKind }, onDone: () => void): HTMLElement {
  const amountEl = h('b', { class: 'rc-amount' }, '×0');
  const icon = h('img', { class: 'rc-icon', src: reward.icon, alt: '' });
  const prize = h('div', { class: `rc-prize fx-${reward.kind}` }, h('span', { class: 'rc-halo' }), icon);
  const scene = h('div', { class: `rc-scene fx-${reward.kind}`, role: 'dialog', 'aria-label': `Recompensa del nivel ${level}` },
    h('p', { class: 'rc-kicker' }, `Ruta de Velaria · Nivel ${level}`),
    h('div', { class: 'rc-stage' },
      h('span', { class: 'rc-rays' }),
      h('img', { class: 'rc-seal', src: r('emblema'), alt: '' }),
      prize),
    h('div', { class: 'rc-info' },
      h('p', { class: 'rc-title' }, '¡Recompensa obtenida!'),
      h('p', { class: 'rc-name' }, reward.title), amountEl,
      reward.note ? h('p', { class: 'rc-note' }, reward.note) : null,
      h('button', { class: 'btn-primary rc-continue', type: 'button', onclick: onDone }, 'Continuar')));
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const show = () => {
    if (scene.classList.contains('open')) return;
    scene.classList.add('open');
    burst(prize, reward.kind, 36, 3.2);
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      amountEl.textContent = `×${fmt(Math.round(reward.amount * (1 - (1 - k) ** 3)))}`;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if (reduced) requestAnimationFrame(show);
  else window.setTimeout(show, 1150);
  const onOutside = (ev: MouseEvent) => {
    if (!scene.isConnected) return document.removeEventListener('click', onOutside, true);
    if (scene.contains(ev.target as Node)) return;
    ev.stopPropagation();
    ev.preventDefault();
    if (!scene.classList.contains('open')) show();
    else { document.removeEventListener('click', onOutside, true); onDone(); }
  };
  window.setTimeout(() => document.addEventListener('click', onOutside, true), 0);
  scene.addEventListener('click', (ev) => {
    if (ev.target === scene.querySelector('.rc-continue')) return;
    // Primer toque: muestra la recompensa; después, tocar en cualquier sitio cierra.
    if (!scene.classList.contains('open')) show();
    else onDone();
  });
  return scene;
}
