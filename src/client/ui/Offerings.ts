/**
 * Interfaz de las Ofrendas (referencias: docs/referencias/ofrendas/). Inventario, ficha de cada Ofrenda,
 * animación de apertura y revelado de recompensas.
 *
 * La animación es solo presentación: cuando empieza, la Ofrenda ya se ha abierto y guardado (src/economy). Repetirla,
 * saltarla o recargar la página no concede nada más.
 */
import type { Flame, GameContent } from '../../sim';
import { FLAMES, OFFERINGS, OFFERING_ORDER, OFFERING_SLOTS, OFFERING_STORAGE_CAP, COSMETICS, openingTime, type OfferingKind } from '../../economy/config';
import { slotProgress, slotRemaining, type Economy, type OpeningRecord, type Reward } from '../../economy/economy';
import { FLAME_NAMES } from '../render/characterArt';
import type { Portraits } from '../render/portraits';
import { TEST_TOOLS, h } from './dom';

const ART = import.meta.glob<string>('../assets/offerings/*.webp', { eager: true, import: 'default' });
const art = (name: string): string => ART[`../assets/offerings/${name}.webp`] ?? '';

export const OFFERING_COLOR: Record<OfferingKind, string> = {
  ambar: '#ffa53a', cobalto: '#5fb4ff', jade: '#7ee05a', ceniza: '#b46bff', primordial: '#ffe7a0', celestial: '#a78bfa',
};
const FLAME_COLOR: Record<Flame, string> = { amber: '#ffa53a', cobalt: '#5fb4ff', jade: '#7ee05a', ash: '#b46bff' };
const ESSENCE_ICON: Record<Flame, string> = { amber: 'esencia-ambar', cobalt: 'esencia-cobalto', jade: 'esencia-jade', ash: 'esencia-ceniza' };

/** Números con punto de millar desde 1.000 (como en las láminas). */
export const fmt = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const pct = (p: number): string => `${(p * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`;
const range = ([a, b]: [number, number]): string => `${fmt(a)}–${fmt(b)}`;
/** Duración legible: 3 h, 9 h 30 min, 45 min, 20 s. */
export function fmtTime(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return m ? `${h} h ${m} min` : `${h} h`;
  if (m > 0) return `${m} min ${String(s % 60).padStart(2, '0')} s`;
  return `${s} s`;
}

const diamonds = (kind: OfferingKind): string => '◆'.repeat(kind === 'celestial' ? 5 : kind === 'primordial' ? 4 : 2);

export interface OfferingsUi {
  content: GameContent;
  portraits: Portraits;
  economy: Economy;
  onView(kind: OfferingKind): void;
  /** Hora de confianza (ms). */
  now(): number;
  onClaimSlot(slot: number): void;
  onTestGrant(): void;
  onTestChallenges(): void;
}

/** Barra de recursos: oro, esencias y reliquias. */
function resources(e: Economy): HTMLElement {
  const cell = (icon: string, value: string, label: string, color?: string) =>
    h('div', { class: 'of-res', title: label, 'aria-label': `${label}: ${value}`, style: color ? `--c:${color}` : '' },
      h('img', { src: art(`icono-${icon}`), alt: '' }), h('span', {}, value));
  return h('div', { class: 'of-resources' },
    h('div', { class: 'of-res-row' }, cell('oro', fmt(e.gold), 'Oro'),
      ...FLAMES.map((f) => cell(ESSENCE_ICON[f], String(e.essences[f]), `Esencia de ${FLAME_NAMES[f]}`))),
    h('div', { class: 'of-res-row' }, h('span', { class: 'of-res-label' }, 'Reliquias'),
      ...FLAMES.map((f) => cell('reliquia', String(e.relics[f]), `Reliquia de ${FLAME_NAMES[f]}`, FLAME_COLOR[f]))),
  );
}

/** Pestaña de Ofrendas: recursos y Ofrendas guardadas. */
export function offeringsPanel(ui: OfferingsUi, style: string): HTMLElement {
  const e = ui.economy;
  const counts = new Map<OfferingKind, number>();
  for (const o of e.offerings) counts.set(o.kind, (counts.get(o.kind) ?? 0) + 1);
  const owned = OFFERING_ORDER.filter((k) => counts.get(k));
  const tiles = owned.map((k, i) =>
    h('button', { class: `of-tile of-${k}`, type: 'button', 'data-fx': 'chest', style: `--c:${OFFERING_COLOR[k]};animation-delay:${i * 0.05}s`, 'aria-label': `${OFFERINGS[k].name}: ${counts.get(k)}`, onclick: () => ui.onView(k) },
      h('img', { src: art(`${k}-icono`), alt: '' }),
      h('span', { class: 'of-count' }, `×${counts.get(k)}`),
      h('span', { class: 'of-tile-name' }, OFFERINGS[k].name.replace('Ofrenda ', '')),
      h('span', { class: 'of-tile-rarity' }, diamonds(k)),
      h('span', { class: 'of-tile-time' }, fmtTime(openingTime(k)))));
  // Ranuras de apertura.
  const now = ui.now();
  const slots = h('div', { class: 'of-slots' }, ...Array.from({ length: OFFERING_SLOTS }, (_, i) => {
    const sl = e.slots[i];
    if (!sl) return h('div', { class: 'of-slot empty' }, h('span', { class: 'of-slot-num' }, String(i + 1)), h('span', { class: 'of-slot-empty' }, 'Ranura libre'), h('span', { class: 'm-muted small' }, 'Elige una Ofrenda del almacén'));
    const k = sl.item.kind;
    const left = slotRemaining(sl, now);
    const done = left <= 0;
    return h('div', { class: `of-slot of-${k}${done ? ' ready' : ''}`, style: `--c:${OFFERING_COLOR[k]}`, 'data-slot': i },
      h('span', { class: 'of-slot-num' }, String(i + 1)),
      h('img', { src: art(`${k}-icono`), alt: '' }),
      h('span', { class: 'of-slot-name' }, OFFERINGS[k].name.replace('Ofrenda ', '')),
      h('span', { class: 'of-slot-bar' }, h('span', { style: `width:${slotProgress(sl, now) * 100}%` })),
      done
        ? h('button', { class: 'btn-primary of-slot-claim', type: 'button', 'data-fx': 'chest', onclick: () => ui.onClaimSlot(i) }, 'Reclamar')
        : h('span', { class: 'of-slot-time', 'data-ends': sl.endsAt }, fmtTime(left)));
  }));
  return h('section', { class: 'm-panel of-panel', style, 'aria-label': 'Ofrendas' },
    h('h2', { class: 'm-panel-title' }, 'Ofrendas'),
    h('h3', { class: 'of-h3' }, 'Aperturas', h('small', {}, ` ${e.slots.filter(Boolean).length} / ${OFFERING_SLOTS}`)),
    slots,
    h('h3', { class: 'of-h3' }, 'Almacén', h('small', {}, ` ${e.offerings.length} / ${OFFERING_STORAGE_CAP}${e.offerings.length >= OFFERING_STORAGE_CAP ? ' · lleno' : ''}`)),
    e.pendingCompensations > 0 ? h('p', { class: 'm-muted small' }, `Cosméticos repetidos pendientes de compensar: ${e.pendingCompensations} (la compensación se fijará más adelante).`) : null,
    owned.length
      ? h('div', { class: 'of-grid' }, ...tiles)
      : h('div', { class: 'of-empty' },
        h('p', {}, 'No tienes Ofrendas.'),
        h('p', { class: 'm-muted' }, 'Se consiguen en eventos, misiones, logros y recompensas de temporada (próximamente). Contienen fragmentos de Guardianes, oro, esencias y, con suerte, reliquias y cosméticos.')),
    h('h3', { class: 'of-h3' }, 'Recursos'),
    resources(e),
    !TEST_TOOLS ? null : h('details', { class: 'of-test' },
      h('summary', {}, 'Pruebas (temporal)'),
      h('p', { class: 'm-muted small' }, 'Mientras no existan eventos ni desafíos, estos botones permiten probar el sistema. Se quitarán al implementarlos.'),
      h('div', { class: 'of-test-row' },
        h('button', { class: 'btn-ghost', type: 'button', onclick: () => ui.onTestGrant() }, 'Recibir una de cada Ofrenda'),
        h('button', { class: 'btn-ghost', type: 'button', onclick: () => ui.onTestChallenges() }, 'Marcar desafíos superados'))),
  );
}

/** Ficha de una Ofrenda: ilustración, contenido posible y botón de abrir. */
export function offeringSheet(kind: OfferingKind, count: number, freeSlot: number, onOpen: () => void, onClose: () => void): HTMLElement {
  const d = OFFERINGS[kind];
  const rows: [string, string][] = [
    ['Apertura', `${fmtTime(openingTime(kind))}${kind === 'primordial' ? ' (3 veces la elemental)' : kind === 'celestial' ? ' (5 veces la elemental)' : ''}`],
    ['Requisitos', 'Ninguno'],
    ['Fragmentos', `${range(d.fragments)} · ${d.flame ? `80 % de un Guardián de ${FLAME_NAMES[d.flame]}, 20 % de otro` : 'de cualquier Guardián'}`],
    ['Oro', range(d.gold)],
    ['Esencia', `${range(d.essence.amount)} · ${pct(d.essence.chance)}${d.flame ? ` · solo de ${FLAME_NAMES[d.flame]}` : ' · de cualquier elemento'}`],
  ];
  if (d.relicChance > 0) rows.push(['Reliquia', `1 · ${pct(d.relicChance)} · de cualquier elemento`]);
  rows.push(['Cosmético', `1 · ${pct(d.cosmetic.chance)} · ${d.cosmetic.tier === 'uncommon' ? 'poco común' : d.cosmetic.tier === 'special' ? 'especial' : 'exclusivo'}`]);
  const wrap = h('div', { class: 'm-modal of-sheet-wrap', role: 'dialog', 'aria-label': d.name, onclick: (ev: Event) => { if (ev.target === wrap) onClose(); } },
    h('div', { class: `m-modal-box of-sheet of-${kind}`, style: `--c:${OFFERING_COLOR[kind]}` },
      h('div', { class: 'of-sheet-art' }, h('img', { src: art(`${kind}-grande`), alt: `Ilustración de la ${d.name}` })),
      h('h2', { class: 'm-panel-title' }, d.name),
      h('p', { class: 'of-tag' }, `${d.tier === 'elemental' ? `Elemento ${FLAME_NAMES[d.flame!]}` : `Ofrenda ${d.rarity.toLowerCase()}`} · ${diamonds(kind)} ${d.rarity}`),
      h('p', { class: 'm-muted' }, d.description),
      h('dl', { class: 'of-table' }, ...rows.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
      h('div', { class: 'm-actions' },
        h('button', { class: 'btn-primary', id: 'of-open', type: 'button', onclick: onOpen, disabled: count <= 0 || freeSlot < 0 },
          count <= 0 ? 'No te quedan' : freeSlot < 0 ? 'Las 3 ranuras están ocupadas' : `Empezar a abrir en la ranura ${freeSlot + 1} (tienes ${count})`),
        h('button', { class: 'btn-ghost', type: 'button', onclick: onClose }, 'Volver'))));
  return wrap;
}

function rewardCard(r: Reward, content: GameContent, portraits: Portraits): HTMLElement {
  let icon = '';
  let title = '';
  let amount = '';
  let note = '';
  let rare = '';
  let color = '';
  switch (r.type) {
    case 'fragments': {
      const c = content.characters[r.guardian];
      icon = portraits[r.guardian];
      title = `Fragmentos de ${c.name}`;
      amount = `×${fmt(r.amount)}`;
      color = FLAME_COLOR[c.flame];
      if (r.convertedGold) note = `Nivel máximo: convertidos en ${fmt(r.convertedGold)} de oro`;
      break;
    }
    case 'gold':
      icon = art('icono-oro');
      title = 'Oro';
      amount = `×${fmt(r.amount)}`;
      color = '#ffd24a';
      break;
    case 'essence':
      icon = art(`icono-${ESSENCE_ICON[r.flame]}`);
      title = `Esencia de ${FLAME_NAMES[r.flame]}`;
      amount = `×${r.amount}`;
      color = FLAME_COLOR[r.flame];
      rare = 'of-rare';
      break;
    case 'relic':
      icon = art('icono-reliquia');
      title = `Reliquia de ${FLAME_NAMES[r.flame]}`;
      amount = '×1';
      note = 'Sube un nivel a un Guardián de su elemento';
      color = FLAME_COLOR[r.flame];
      rare = 'of-epic';
      break;
    case 'cosmetic': {
      const c = COSMETICS.find((x) => x.id === r.id);
      icon = art(c?.tier === 'exclusive' ? 'icono-cosmetico-exclusivo' : 'icono-cosmetico');
      title = c?.name ?? 'Cosmético';
      amount = '×1';
      note = r.duplicate ? (r.compensationPending ? 'Repetido: compensación pendiente' : `Repetido: +${fmt(r.compensationGold)} de oro`) : 'Cosmético nuevo';
      color = '#f0abfc';
      rare = 'of-epic';
      break;
    }
  }
  return h('div', { class: `of-reward ${rare}`, style: `--rc:${color}` },
    h('div', { class: 'of-reward-icon' }, h('img', { src: icon, alt: '' })),
    h('span', { class: 'of-reward-title' }, title),
    h('span', { class: 'of-reward-amount' }, amount),
    note ? h('span', { class: 'of-reward-note' }, note) : null);
}

/**
 * Animación de apertura y revelado. Fotogramas de la lámina oficial (6) con efectos propios por encima.
 * Las elementales comparten estructura; la Primordial y la Celestial son más largas y espectaculares.
 */
export function openingScene(rec: OpeningRecord, content: GameContent, portraits: Portraits, onDone: () => void): HTMLElement {
  const kind = rec.kind;
  const special = kind === 'primordial' || kind === 'celestial';
  const k = special ? 1.45 : 1;
  // Momentos (ms) en que entra cada fotograma.
  const at = [0, 420, 800, 1180, 1480, 1820].map((t) => t * k);
  const revealAt = (special ? 2350 : 2150) * k;
  const img = h('img', { class: 'of-frame', src: art(`${kind}-1`), alt: '' });
  const stage = h('div', { class: 'of-stage' },
    h('div', { class: 'of-rays' }), special ? h('div', { class: 'of-rays two' }) : null,
    h('div', { class: 'of-glow' }), h('div', { class: 'of-ring' }), special ? h('div', { class: 'of-ring two' }) : null,
    kind === 'celestial' ? h('div', { class: 'of-galaxy' }) : null,
    img, h('div', { class: 'of-sparks' }));
  const rewards = h('div', { class: 'of-rewards' });
  const cont = h('button', { class: 'btn-primary of-continue', type: 'button', onclick: onDone }, 'Continuar');
  const scene = h('div', { class: `of-scene of-${kind}${special ? ' of-special' : ''}`, style: `--c:${OFFERING_COLOR[kind]}`, role: 'dialog', 'aria-label': `Abriendo ${OFFERINGS[kind].name}` },
    h('p', { class: 'of-scene-title' }, OFFERINGS[kind].name), stage, rewards, cont,
    h('p', { class: 'of-skip' }, 'Toca para saltar'));

  const timers: number[] = [];
  const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  // Precarga de fotogramas para que no parpadeen.
  for (let i = 2; i <= 6; i++) new Image().src = art(`${kind}-${i}`);

  const sparks = stage.querySelector('.of-sparks') as HTMLElement;
  const burst = (n: number, spread: number, inward = false) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const d = spread * (0.5 + Math.random() * 0.6);
      const s = h('span', { class: `of-spark${inward ? ' in' : ''}`, style: `--dx:${Math.cos(a) * d}cqw;--dy:${Math.sin(a) * d * 0.8}cqw;--d:${0.5 + Math.random() * 0.6}s` });
      sparks.append(s);
      window.setTimeout(() => s.remove(), 1300);
    }
  };

  let revealed = false;
  const reveal = () => {
    if (revealed) return;
    revealed = true;
    timers.forEach(clearTimeout);
    img.src = art(`${kind}-6`);
    scene.classList.add('revealed');
    rec.rewards.forEach((r, i) => {
      const card = rewardCard(r, content, portraits);
      card.style.animationDelay = `${i * 0.16}s`;
      rewards.append(card);
    });
    window.setTimeout(() => cont.focus({ preventScroll: true }), 50);
  };

  if (reduced) {
    reveal();
  } else {
    scene.classList.add('ph-1');
    later(at[1], () => { img.src = art(`${kind}-2`); scene.classList.add('ph-2'); });
    later(at[2], () => { img.src = art(`${kind}-3`); scene.classList.add('ph-3'); burst(special ? 22 : 14, 24, true); });
    later(at[3], () => { img.src = art(`${kind}-4`); scene.classList.add('ph-4'); burst(special ? 30 : 18, 30); });
    later(at[4], () => { img.src = art(`${kind}-5`); scene.classList.add('ph-5'); burst(special ? 40 : 24, 42); });
    later(at[5], () => { img.src = art(`${kind}-6`); scene.classList.add('ph-6'); if (special) burst(30, 50); });
    later(revealAt, reveal);
  }
  // Tocar durante la animación la salta (las recompensas ya están guardadas).
  scene.addEventListener('click', (ev) => {
    if (!revealed && ev.target !== cont) reveal();
  });
  return scene;
}
