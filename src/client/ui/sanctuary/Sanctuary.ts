/**
 * SANTUARIO DE LAS OFRENDAS (referencia: docs/referencias/santuario/menu.webp). Menú de las Ofrendas con tres
 * altares (las tres ranuras reales), almacén (10), historial y probabilidades, más la apertura animada.
 *
 * Reglas (src/economy/, sin cambios): colocar una Ofrenda en un altar = `startOpening`; reclamar = `claimSlot`, que
 * calcula y GUARDA las recompensas antes de que empiece la animación. La animación solo las enseña: saltarla,
 * repetirla o recargar no da nada más, y una ranura ya reclamada no se puede reclamar otra vez.
 */
import type { Flame, GameContent } from '../../../sim';
import { COSMETICS, OFFERING_DIAMOND_DROP, OFFERINGS, OFFERING_ORDER, OFFERING_SLOTS, OFFERING_STORAGE_CAP, FLAMES, openingTime, type OfferingKind } from '../../../economy/config';
import { slotProgress, slotRemaining, speedUpCost, type Economy, type OpeningRecord, type Reward } from '../../../economy/economy';
import { FLAME_NAMES } from '../../render/characterArt';
import type { Portraits } from '../../render/portraits';
import { TEST_TOOLS, h } from '../dom';
import { DIAMOND_URL } from '../diamond';
import { fmt, fmtTime } from '../format';
import sceneUrl from '../../assets/sanctuary/escena.webp';
import { offeringImage, offeringUrl } from './offering';
import { AltarStage, OpeningStage, type KeyName } from './stage';
import { OpeningScene3D, canUse3D, type OpeningView } from './three/OpeningScene3D';
import { ALTARS, THEMES, SCENE_ASPECT } from './themes';

// Solo los iconos de recompensa (las demás imágenes de esa carpeta no se usan y no deben ir en el paquete).
const ART = import.meta.glob<string>('../../assets/offerings/icono-*.webp', { eager: true, import: 'default' });
const art = (name: string): string => ART[`../../assets/offerings/${name}.webp`] ?? '';
// Mismo color de Llama que el resto del juego (Ceniza violeta, como su arte oficial).
const FLAME_COLOR: Record<Flame, string> = { amber: '#ffa53a', cobalt: '#5fb4ff', jade: '#7ee05a', ash: '#b46bff' };
const ESSENCE_ICON: Record<Flame, string> = { amber: 'esencia-ambar', cobalt: 'esencia-cobalto', jade: 'esencia-jade', ash: 'esencia-ceniza' };
const short = (k: OfferingKind): string => OFFERINGS[k].name.replace('Ofrenda ', '').replace(/^de /, '');
const rarityLabel = (k: OfferingKind): string => (OFFERINGS[k].tier === 'elemental' ? 'Elemental' : OFFERINGS[k].rarity);
const timeNote = (k: OfferingKind): string => (k === 'primordial' ? '3X' : k === 'celestial' ? '5X' : 'X (base)');

export type SanctuaryView = 'ofrendas' | 'almacen' | 'historial' | 'probabilidades';

export interface SanctuaryUi {
  content: GameContent;
  portraits: Portraits;
  economy: Economy;
  now(): number;
  /** Coloca una Ofrenda de ese tipo en la ranura (startOpening). */
  onPlace(kind: OfferingKind, slot: number): void;
  /** Reclama una ranura terminada (claimSlot) y empieza la apertura. */
  onClaim(slot: number): void;
  /** Termina ya la apertura de un altar pagando diamantes (10 por hora restante). */
  onSpeedUp(slot: number): void;
  onTestGrant(): void;
  onTestChallenges(): void;
  onTestFinish(): void;
  /** Vuelve a dibujar el menú (cambio de vista o selección). */
  refresh(): void;
}

// ---------------- Preferencias e historial (solo de este navegador) ----------------

const SKIP_KEY = 'velaria.sanctuary.skip';
const HIST_KEY = 'velaria.sanctuary.history';
export const skipPref = (): boolean => {
  try {
    return localStorage.getItem(SKIP_KEY) === '1';
  } catch {
    return false;
  }
};
const setSkipPref = (v: boolean): void => {
  try {
    localStorage.setItem(SKIP_KEY, v ? '1' : '0');
  } catch {
    /* sin almacenamiento: solo dura esta sesión */
  }
};
interface HistoryEntry { at: number; kind: OfferingKind; rewards: Reward[] }
export function readHistory(): HistoryEntry[] {
  try {
    const v = JSON.parse(localStorage.getItem(HIST_KEY) ?? '[]');
    // Validación completa: un historial dañado nunca rompe la pantalla (auditoría).
    const okReward = (r: unknown): r is Reward => !!r && typeof r === 'object' && ['fragments', 'gold', 'diamonds', 'essence', 'relic', 'cosmetic'].includes((r as Reward).type);
    return Array.isArray(v)
      ? v.filter((x) => x && typeof x.at === 'number' && Object.hasOwn(OFFERINGS, x.kind) && Array.isArray(x.rewards) && x.rewards.every(okReward)).slice(0, 20)
      : [];
  } catch {
    return [];
  }
}
/** Anota una apertura (ya aplicada) en el historial visible. No afecta a la economía. */
export function pushHistory(rec: OpeningRecord, at: number): void {
  try {
    localStorage.setItem(HIST_KEY, JSON.stringify([{ at, kind: rec.kind, rewards: rec.rewards }, ...readHistory()].slice(0, 20)));
  } catch {
    /* sin almacenamiento */
  }
}

// ---------------- Iconos: la imagen oficial de cada Ofrenda ----------------

export function crystalIcon(kind: OfferingKind, _px = 96): HTMLImageElement {
  return h('img', { class: 'sn-crystal-ico', src: offeringUrl(kind), alt: '', draggable: 'false' });
}

const svgIcon = (d: string): SVGSVGElement => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.innerHTML = d;
  return s;
};
const ICONS: Record<SanctuaryView, string> = {
  ofrendas: '<path d="M12 2c3 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3-1-3-1-5 0-7z" fill="currentColor"/>',
  almacen: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  historial: '<path d="M6 3h10l3 3v15H6z M9 9h7 M9 13h7 M9 17h4" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  probabilidades: '<path d="M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
};
const CLOCK = '<circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 9v4l3 2M9 2h6" fill="none" stroke="currentColor" stroke-width="2"/>';

// ---------------- Estado de la pantalla ----------------

/** Estado que sobrevive a cada redibujado del menú (vista, altar elegido, lienzo animado). */
export class Sanctuary {
  view: SanctuaryView = 'ofrendas';
  /** Altar seleccionado (su Ofrenda sale en el panel de información). */
  selected = -1;
  /** Ventana de selección abierta para esta ranura (o -1 = la primera libre). */
  picking: number | null = null;
  pickKind: OfferingKind | null = null;
  private stage = new AltarStage();

  render(ui: SanctuaryUi, style: string): HTMLElement {
    for (const k of OFFERING_ORDER) offeringImage(k);
    const e = ui.economy;
    const now = ui.now();
    const total = e.offerings.length;
    this.stage.altars = Array.from({ length: OFFERING_SLOTS }, (_, i) => {
      const sl = e.slots[i];
      return sl ? { kind: sl.item.kind, ready: slotRemaining(sl, now) <= 0, progress: slotProgress(sl, now) } : { kind: null, ready: false, progress: 0 };
    });
    this.stage.selected = this.selected;
    // Se (re)arranca cada vez que se muestra: al salir de la pestaña el bucle se para solo para no gastar batería.
    if (!this.stage.running) requestAnimationFrame(() => this.stage.start());

    const nav = h('nav', { class: 'sn-side', 'aria-label': 'Santuario' },
      ...(['ofrendas', 'almacen', 'historial', 'probabilidades'] as SanctuaryView[]).map((v) =>
        h('button', { class: `sn-nav${this.view === v ? ' on' : ''}`, type: 'button', 'data-fx': 'magic', 'aria-pressed': String(this.view === v), onclick: () => { this.view = v; ui.refresh(); } },
          h('span', { class: 'sn-nav-ico' }, svgIcon(ICONS[v])),
          h('span', { class: 'sn-nav-label' }, { ofrendas: 'Ofrendas', almacen: 'Almacén', historial: 'Historial', probabilidades: 'Probabilidades' }[v]),
          v === 'almacen' ? h('span', { class: 'sn-nav-sub' }, `${total}/${OFFERING_STORAGE_CAP}`) : null)));

    const head = h('div', { class: 'sn-res' },
      h('span', { class: 'sn-chip', title: 'Oro', 'aria-label': `Oro: ${fmt(e.gold)}` }, h('img', { src: art('icono-oro'), alt: '' }), fmt(e.gold)),
      ...FLAMES.map((f) => h('span', { class: 'sn-chip small', title: `Esencia de ${FLAME_NAMES[f]}`, 'aria-label': `Esencia de ${FLAME_NAMES[f]}: ${e.essences[f]}` }, h('img', { src: art(`icono-${ESSENCE_ICON[f]}`), alt: '' }), String(e.essences[f]))));

    // Escenario con los tres altares.
    const scene = h('div', { class: 'sn-scene', style: `aspect-ratio:${SCENE_ASPECT}` },
      h('img', { class: 'sn-scene-bg', src: sceneUrl, alt: '' }),
      this.stage.canvas,
      h('div', { class: 'sn-title' }, h('h2', {}, 'Santuario de las Ofrendas'), h('p', {}, 'Consagra y abre tus Ofrendas para obtener recompensas')));
    this.stage.canvas.className = 'sn-canvas';
    ALTARS.forEach((pos, i) => {
      const sl = e.slots[i];
      const left = sl ? slotRemaining(sl, now) : 0;
      const ready = !!sl && left <= 0;
      const pick = () => {
        if (!sl) { this.picking = i; this.pickKind = this.pickKind ?? firstOwned(e); this.selected = i; }
        else if (ready) ui.onClaim(i);
        else this.selected = this.selected === i ? -1 : i;
        ui.refresh();
      };
      scene.append(h('button', { class: `sn-altar${ready ? ' ready' : ''}${sl ? '' : ' empty'}${this.selected === i ? ' sel' : ''}`, type: 'button', 'data-fx': ready ? 'chest' : 'magic', style: `left:${pos.x * 100}%;top:${pos.y * 100}%`, 'data-slot': i,
        'aria-label': !sl ? `Altar ${i + 1}: ranura libre. Elegir una Ofrenda` : ready ? `Altar ${i + 1}: ${OFFERINGS[sl.item.kind].name} lista. Reclamar` : `Altar ${i + 1}: ${OFFERINGS[sl.item.kind].name}, faltan ${fmtTime(left)}`, onclick: pick },
        !sl ? h('span', { class: 'sn-plus', 'aria-hidden': 'true' }, '+') : null));
      scene.append(h('div', { class: `sn-label${ready ? ' ready' : ''}${sl ? ` k-${sl.item.kind}` : ''}`, style: `left:${pos.x * 100}%;top:${(pos.y + 0.2) * 100}%`, 'aria-hidden': 'true' },
        !sl ? h('span', {}, 'Ranura libre')
          : ready ? h('span', { class: 'sn-claim' }, short(sl.item.kind), h('b', {}, '¡Reclamar!'))
            : h('span', {}, short(sl.item.kind), h('small', { class: 'sn-time', 'data-ends': String(sl.endsAt) }, svgIcon(CLOCK), fmtTime(left)))));
    });

    const info = this.infoBar(ui);
    let body: HTMLElement;
    if (this.view === 'almacen') body = this.storage(ui);
    else if (this.view === 'historial') body = this.history(ui);
    else if (this.view === 'probabilidades') body = this.odds();
    else body = this.strip(ui);

    const nodes: HTMLElement[] = [h('div', { class: 'sn-main' }, head, scene, info, body)];
    if (this.picking !== null) nodes.push(this.picker(ui));
    return h('section', { class: 'sn-screen', style, 'aria-label': 'Santuario de las Ofrendas' }, nav, ...nodes);
  }

  /** Actualiza los relojes cada segundo. Devuelve true si alguna ranura acaba de terminar (hay que redibujar). */
  tick(root: HTMLElement, e: Economy, now: number): boolean {
    let finished = false;
    root.querySelectorAll<HTMLElement>('.sn-time').forEach((el) => {
      const left = Number(el.dataset.ends) - now;
      if (left <= 0) finished = true;
      else el.lastChild!.textContent = fmtTime(left);
    });
    this.stage.altars.forEach((a, i) => {
      const sl = e.slots[i];
      if (sl && a.kind) a.progress = slotProgress(sl, now);
    });
    return finished;
  }

  /** Panel inferior del referente: la Ofrenda del altar elegido (o la primera del almacén). */
  private infoBar(ui: SanctuaryUi): HTMLElement {
    const e = ui.economy;
    const sl = this.selected >= 0 ? e.slots[this.selected] : null;
    const kind = sl?.item.kind ?? firstOwned(e);
    if (!kind) {
      return h('div', { class: 'sn-info empty' }, h('p', {}, 'No tienes Ofrendas guardadas. Se consiguen ganando partidas y en la Ruta de Velaria.'));
    }
    const d = OFFERINGS[kind];
    const left = sl ? slotRemaining(sl, ui.now()) : 0;
    const free = e.slots.findIndex((x) => !x);
    const action = sl
      ? left <= 0
        ? h('button', { class: 'btn-primary sn-act', type: 'button', 'data-fx': 'chest', onclick: () => ui.onClaim(this.selected) }, 'Reclamar')
        : h('span', { class: 'sn-act-wrap' },
          h('span', { class: 'sn-act-note' }, `Altar ${this.selected + 1} · faltan ${fmtTime(left)}`),
          h('button', { class: 'vx-btn primary sn-speed', type: 'button', 'data-fx': 'gold', title: '10 diamantes por hora restante', onclick: () => ui.onSpeedUp(this.selected) },
            'Abrir ya', h('img', { class: 'vx-diamond sm', src: DIAMOND_URL, alt: '' }), h('span', { class: 'vx-num' }, String(speedUpCost(left)))))
      : h('button', { class: 'btn-primary sn-act', type: 'button', disabled: free < 0, onclick: () => { this.picking = free; this.pickKind = kind; ui.refresh(); } }, free < 0 ? 'Altares ocupados' : 'Colocar en un altar');
    return h('div', { class: `sn-info k-${kind}` },
      crystalIcon(kind, 64),
      h('div', { class: 'sn-info-text' },
        h('strong', {}, d.name),
        h('span', { class: 'sn-tag' }, rarityLabel(kind)),
        h('span', { class: 'sn-desc' }, describe(kind))),
      h('div', { class: 'sn-info-time' }, h('small', {}, 'Tiempo de apertura:'), h('span', {}, `${fmtTime(openingTime(kind))} · ${timeNote(kind)}`)),
      action);
  }

  /** Vista "Ofrendas": las Ofrendas guardadas, por tipo, listas para colocar. */
  private strip(ui: SanctuaryUi): HTMLElement {
    const e = ui.economy;
    const counts = countKinds(e);
    const owned = OFFERING_ORDER.filter((k) => counts.get(k));
    return h('div', { class: 'sn-body' },
      h('h3', { class: 'sn-h3' }, 'Tus Ofrendas', h('small', {}, ` ${e.offerings.length} / ${OFFERING_STORAGE_CAP}`)),
      owned.length
        ? h('div', { class: 'sn-tiles' }, ...owned.map((k) => this.tile(ui, k, counts.get(k)!)))
        : h('p', { class: 'm-muted' }, 'El almacén está vacío.'),
      testTools(ui));
  }

  private tile(ui: SanctuaryUi, k: OfferingKind, n: number, selected = false): HTMLElement {
    return h('button', { class: `sn-tile k-${k}${selected ? ' on' : ''}`, type: 'button', 'data-fx': 'chest', 'aria-label': `${OFFERINGS[k].name}: ${n}`,
      onclick: () => { this.pickKind = k; if (this.picking === null) this.picking = ui.economy.slots.findIndex((x) => !x); ui.refresh(); } },
    crystalIcon(k, 56), h('span', { class: 'sn-tile-name' }, short(k)), h('span', { class: 'sn-tile-n' }, `x${n}`));
  }

  /** Vista "Almacén": las 10 plazas, recursos y reliquias. */
  private storage(ui: SanctuaryUi): HTMLElement {
    const e = ui.economy;
    const cells = Array.from({ length: OFFERING_STORAGE_CAP }, (_, i) => {
      const o = e.offerings[i];
      return o
        ? h('button', { class: `sn-cell k-${o.kind}`, type: 'button', 'data-fx': 'chest', 'aria-label': OFFERINGS[o.kind].name, onclick: () => { this.pickKind = o.kind; this.picking = e.slots.findIndex((x) => !x); ui.refresh(); } }, crystalIcon(o.kind, 48))
        : h('div', { class: 'sn-cell free', 'aria-hidden': 'true' });
    });
    return h('div', { class: 'sn-body' },
      h('h3', { class: 'sn-h3' }, 'Almacén', h('small', {}, ` ${e.offerings.length} / ${OFFERING_STORAGE_CAP}${e.offerings.length >= OFFERING_STORAGE_CAP ? ' · lleno' : ''}`)),
      h('div', { class: 'sn-cells' }, ...cells),
      h('h3', { class: 'sn-h3' }, 'Reliquias'),
      h('div', { class: 'sn-relics' }, ...FLAMES.map((f) => h('span', { class: 'sn-chip', style: `--c:${FLAME_COLOR[f]}`, title: `Reliquia de ${FLAME_NAMES[f]}` }, h('img', { src: art('icono-reliquia'), alt: '' }), `${FLAME_NAMES[f]} ${e.relics[f]}`))),
      e.pendingCompensations > 0 ? h('p', { class: 'm-muted small' }, `Cosméticos repetidos pendientes de compensar: ${e.pendingCompensations}.`) : null,
      testTools(ui));
  }

  private history(ui: SanctuaryUi): HTMLElement {
    const list = readHistory();
    return h('div', { class: 'sn-body' },
      h('h3', { class: 'sn-h3' }, 'Historial', h('small', {}, ' últimas aperturas en este dispositivo')),
      list.length
        ? h('ol', { class: 'sn-hist' }, ...list.map((it) => h('li', { class: `k-${it.kind}` },
          crystalIcon(it.kind, 36),
          h('div', {}, h('strong', {}, OFFERINGS[it.kind].name), h('small', {}, new Date(it.at).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }))),
          h('span', { class: 'sn-hist-r' }, it.rewards.map((r) => rewardText(r, ui.content)).join(' · ')))))
        : h('p', { class: 'm-muted' }, 'Aún no has abierto ninguna Ofrenda.'));
  }

  /** Vista "Probabilidades": los datos reales de src/economy/config.ts. */
  private odds(): HTMLElement {
    const pct = (p: number) => `${(p * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`;
    const range = ([a, b]: [number, number]) => `${fmt(a)}–${fmt(b)}`;
    return h('div', { class: 'sn-body' },
      h('h3', { class: 'sn-h3' }, 'Probabilidades', h('small', {}, ' por cada Ofrenda')),
      h('div', { class: 'sn-odds' }, ...OFFERING_ORDER.map((k) => {
        const d = OFFERINGS[k];
        const rows: [string, string][] = [
          ['Fragmentos', `${range(d.fragments)} · siempre${d.cardTypes && d.cardTypes > 1 ? ` · ${d.cardTypes} Guardianes distintos` : ''}${d.flame ? ` · 80 % ${FLAME_NAMES[d.flame]}` : ''}`],
          ['Oro', `${range(d.gold)} · siempre`],
          ['Esencia', `${range(d.essence.amount)} · ${pct(d.essence.chance)}`],
          ['Reliquia', d.relicChance ? pct(d.relicChance) : '—'],
          ['Cosmético', pct(d.cosmetic.chance)],
          ['Diamantes', OFFERING_DIAMOND_DROP[k].chances.map(([n, p]) => `${n}: ${pct(p)}`).join(' · ')],
          ['Apertura', `${fmtTime(openingTime(k))} (${timeNote(k)})`],
        ];
        return h('div', { class: `sn-odd k-${k}` }, h('div', { class: 'sn-odd-head' }, crystalIcon(k, 40), h('strong', {}, d.name), h('span', { class: 'sn-tag' }, rarityLabel(k))),
          h('dl', {}, ...rows.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))));
      })));
  }

  /** Ventana "Selecciona una Ofrenda del almacén" (panel 2 de la referencia). */
  private picker(ui: SanctuaryUi): HTMLElement {
    const e = ui.economy;
    const counts = countKinds(e);
    const owned = OFFERING_ORDER.filter((k) => counts.get(k));
    if (!this.pickKind || !counts.get(this.pickKind)) this.pickKind = owned[0] ?? null;
    const slot = this.picking !== null && this.picking >= 0 && !e.slots[this.picking] ? this.picking : e.slots.findIndex((x) => !x);
    const close = () => { this.picking = null; ui.refresh(); };
    const k = this.pickKind;
    const wrap = h('div', { class: 'sn-pick-wrap', role: 'dialog', 'aria-label': 'Selecciona una Ofrenda del almacén', onclick: (ev: Event) => { if (ev.target === wrap) close(); } },
      h('div', { class: 'sn-pick' },
        h('button', { class: 'sn-x', type: 'button', 'aria-label': 'Cerrar', onclick: close }, '✕'),
        h('div', { class: 'sn-pick-list' },
          h('h3', {}, 'Selecciona una Ofrenda del almacén'),
          owned.length
            ? h('div', { class: 'sn-pick-grid' }, ...owned.map((kk) => h('button', { class: `sn-tile k-${kk}${kk === k ? ' on' : ''}`, type: 'button', 'aria-pressed': String(kk === k), onclick: () => { this.pickKind = kk; ui.refresh(); } },
              crystalIcon(kk, 56), h('span', { class: 'sn-tile-name' }, short(kk)), h('span', { class: 'sn-tile-n' }, `x${counts.get(kk)}`))))
            : h('p', { class: 'm-muted' }, 'No tienes Ofrendas guardadas.')),
        k ? h('div', { class: `sn-pick-detail k-${k}` },
          crystalIcon(k, 90),
          h('strong', {}, OFFERINGS[k].name),
          h('span', { class: 'sn-tag' }, rarityLabel(k)),
          h('p', {}, describe(k)),
          h('p', { class: 'sn-pick-time' }, svgIcon(CLOCK), h('span', {}, 'Tiempo de apertura', h('br'), `${fmtTime(openingTime(k))} · ${timeNote(k)}`)),
          h('button', { class: 'btn-primary', id: 'sn-place', type: 'button', 'data-fx': 'chest', disabled: slot < 0,
            onclick: () => { this.picking = null; this.selected = slot; ui.onPlace(k, slot); } }, slot < 0 ? 'Altares ocupados' : `Colocar en ranura ${slot + 1}`)) : null));
    return wrap;
  }
}

function firstOwned(e: Economy): OfferingKind | null {
  for (const k of OFFERING_ORDER) if (e.offerings.some((o) => o.kind === k)) return k;
  return null;
}

function countKinds(e: Economy): Map<OfferingKind, number> {
  const m = new Map<OfferingKind, number>();
  for (const o of e.offerings) m.set(o.kind, (m.get(o.kind) ?? 0) + 1);
  return m;
}

function describe(k: OfferingKind): string {
  const d = OFFERINGS[k];
  return d.flame
    ? `Contiene fragmentos de Guardianes (sobre todo de ${FLAME_NAMES[d.flame]}), oro y, a veces, esencia de ${FLAME_NAMES[d.flame]}.`
    : `Contiene fragmentos de cualquier Guardián, mucho oro, esencias${d.relicChance ? ' y opción a reliquia' : ''} y a cosméticos ${d.cosmetic.tier === 'exclusive' ? 'exclusivos' : 'especiales'}.`;
}

function testTools(ui: SanctuaryUi): HTMLElement | null {
  if (!TEST_TOOLS) return null;
  return h('details', { class: 'of-test' },
    h('summary', {}, 'Pruebas (temporal)'),
    h('p', { class: 'm-muted small' }, 'Solo en pruebas: no existen aún eventos ni desafíos.'),
    h('div', { class: 'of-test-row' },
      h('button', { class: 'btn-ghost', type: 'button', onclick: () => ui.onTestGrant() }, 'Recibir una de cada Ofrenda'),
      h('button', { class: 'btn-ghost', type: 'button', onclick: () => ui.onTestFinish() }, 'Terminar los altares ya'),
      h('button', { class: 'btn-ghost', type: 'button', onclick: () => ui.onTestChallenges() }, 'Marcar desafíos superados')));
}

function rewardText(r: Reward, content: GameContent): string {
  switch (r.type) {
    case 'fragments': return `${fmt(r.amount)} fragm. ${content.characters[r.guardian]?.name ?? ''}`;
    case 'gold': return `${fmt(r.amount)} oro`;
    case 'diamonds': return `${fmt(r.amount)} ${r.amount === 1 ? 'diamante' : 'diamantes'}`;
    case 'essence': return `${r.amount} esencia ${FLAME_NAMES[r.flame]}`;
    case 'relic': return `Reliquia ${FLAME_NAMES[r.flame]}`;
    case 'cosmetic': return COSMETICS.find((c) => c.id === r.id)?.name ?? 'Cosmético';
  }
}

// ---------------- Apertura ----------------

/** Carta de recompensa (Tropas / Oro / Esencia / Reliquia / Cosmético) con su marco de rareza y la cantidad real. */
function rewardTile(r: Reward, content: GameContent, portraits: Portraits): { el: HTMLElement; amount: number; prefix: string } {
  let icon = '';
  let title = '';
  let amount = 1;
  let prefix = 'x';
  let rare = 'common';
  let note = '';
  switch (r.type) {
    case 'fragments': {
      const c = content.characters[r.guardian];
      icon = portraits[r.guardian];
      title = c.name;
      amount = r.amount;
      rare = 'epic';
      note = r.convertedGold ? `+${fmt(r.convertedGold)} oro (nivel máximo)` : 'Fragmentos';
      break;
    }
    case 'gold':
      icon = art('icono-oro');
      title = 'Oro';
      amount = r.amount;
      rare = 'gold';
      break;
    case 'diamonds':
      icon = DIAMOND_URL;
      title = r.amount === 1 ? 'Diamante' : 'Diamantes';
      amount = r.amount;
      rare = 'epic';
      break;
    case 'essence':
      icon = art(`icono-${ESSENCE_ICON[r.flame]}`);
      title = `Esencia ${FLAME_NAMES[r.flame]}`;
      amount = r.amount;
      rare = 'gold';
      break;
    case 'relic':
      icon = art('icono-reliquia');
      title = `Reliquia ${FLAME_NAMES[r.flame]}`;
      rare = 'mythic';
      break;
    case 'cosmetic': {
      const c = COSMETICS.find((x) => x.id === r.id);
      icon = art(c?.tier === 'exclusive' ? 'icono-cosmetico-exclusivo' : 'icono-cosmetico');
      title = c?.name ?? 'Cosmético';
      rare = 'mythic';
      note = r.duplicate ? (r.compensationPending ? 'Repetido · compensación pendiente' : `Repetido · +${fmt(r.compensationGold)} oro`) : 'Nuevo';
      break;
    }
  }
  const el = h('div', { class: `sn-reward r-${rare}` },
    h('div', { class: 'sn-reward-frame' }, h('img', { src: icon, alt: '' }), h('span', { class: 'sn-reward-title' }, title), h('span', { class: 'sn-reward-n' }, `${prefix}0`)),
    note ? h('span', { class: 'sn-reward-note' }, note) : null);
  return { el, amount, prefix };
}

/**
 * Pantalla de apertura: animación por fases sobre el escenario acercado al altar y, al final, las recompensas
 * reales (`rec.rewards`, ya guardadas). "Omitir animación" se recuerda; tocar la pantalla también salta al final.
 */
export function openingOverlay(rec: OpeningRecord, slot: number, content: GameContent, portraits: Portraits, onDone: () => void): HTMLElement {
  const kind = rec.kind;
  const t = THEMES[kind];
  const img = new Image();
  img.src = sceneUrl;
  // Apertura cinematográfica en 3D (modelos y luz reales); si el equipo no tiene WebGL, la versión 2D.
  let stage: OpeningView;
  try {
    stage = canUse3D() ? new OpeningScene3D(kind, img) : new OpeningStage(kind, Math.max(0, Math.min(2, slot)), img);
  } catch {
    stage = new OpeningStage(kind, Math.max(0, Math.min(2, slot)), img);
  }
  // Solo en desarrollo: acceso para las pruebas de fotogramas (tools y scripts de QA visual).
  if (import.meta.env.DEV) (window as unknown as { __op: OpeningView }).__op = stage;
  stage.canvas.className = 'sn-op-fx';
  stage.bg.className = 'sn-op-bg';
  const tiles = rec.rewards.map((r) => rewardTile(r, content, portraits));
  const rewards = h('div', { class: `sn-rewards n${tiles.length}` }, ...tiles.map((x) => x.el));
  const header = h('div', { class: 'sn-op-head' }, h('span', { class: 'sn-op-kicker' }, 'Ofrenda abierta'), h('strong', {}, 'Recompensas obtenidas'), h('span', { class: 'sn-tag' }, `${OFFERINGS[kind].name} · ${rarityLabel(kind)}`));
  const title = h('div', { class: 'sn-op-title' }, h('strong', {}, OFFERINGS[kind].name), h('span', {}, rarityLabel(kind)));
  const cont = h('button', { class: 'btn-primary sn-continue', type: 'button', 'data-fx': 'chest', onclick: () => finish() }, 'Continuar');
  const skipBox = h('input', { type: 'checkbox', id: 'sn-skip', checked: skipPref() }) as HTMLInputElement;
  skipBox.addEventListener('change', () => setSkipPref(skipBox.checked));
  const skipLabel = h('label', { class: 'sn-skip', for: 'sn-skip' }, skipBox, 'Omitir animación');
  const hint = h('p', { class: 'sn-op-hint' }, 'Toca para saltar');
  const closeHint = h('p', { class: 'sn-op-close' }, 'Toca en cualquier sitio para cerrar');
  const overlay = h('div', { class: `sn-op k-${kind} tier-${t.tier}`, role: 'dialog', tabindex: -1, 'aria-label': `Abriendo ${OFFERINGS[kind].name}` },
    stage.bg, stage.canvas, title, header, rewards, cont, skipLabel, hint, closeHint);

  let phase = '';
  let done = false;
  let raf = 0;
  const set = (p: string) => {
    if (phase.includes(p)) return;
    phase += ` ${p}`;
    overlay.classList.add(`ph-${p}`);
  };
  const countUp = () => {
    tiles.forEach((x, i) => {
      const n = x.el.querySelector('.sn-reward-n')!;
      const t0 = performance.now() + i * 90;
      const step = (now: number) => {
        const k = Math.max(0, Math.min(1, (now - t0) / 420));
        n.textContent = `${x.prefix}${fmt(Math.round(x.amount * (1 - (1 - k) ** 3)))}`;
        if (k < 1 && overlay.isConnected) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  };
  const showFinal = () => {
    if (!rewards.dataset.placed) {
      const dpr = stage.canvas.width / Math.max(1, stage.canvas.getBoundingClientRect().width);
      const ob = overlay.getBoundingClientRect();
      const fy = stage.focus[1] ? stage.focus[1] / dpr : ob.height * 0.45;
      rewards.style.top = `${Math.max(ob.height * 0.16, Math.min(ob.height * 0.62, fy - rewards.offsetHeight / 2))}px`;
      rewards.dataset.placed = '1';
    }
    for (const p of ['form', 'appear', 'reveal', 'values', 'confirm', 'end']) set(p);
    tiles.forEach((x) => (x.el.querySelector('.sn-reward-n')!.textContent = `${x.prefix}${fmt(x.amount)}`));
    window.setTimeout(() => cont.focus({ preventScroll: true }), 60);
  };
  const skip = () => {
    if (phase.includes('end')) return;
    stage.skip();
    showFinal();
  };
  const finish = () => {
    if (done) return;
    done = true;
    document.removeEventListener('click', onOutside, true);
    cancelAnimationFrame(raf);
    stage.stop();
    onDone();
  };
  // Línea de tiempo: la escena dibuja; aquí solo se encadenan las fases de las cartas.
  const K = (n: KeyName) => stage.key(n);
  const drive = () => {
    const c = stage.clock;
    if (c >= K('runes')) set('runes');
    if (c >= K('release')) set('release');
    if (c >= K('dissipate') && !rewards.dataset.placed) {
      // Las cartas se forman donde estaba el cristal, justo encima del altar (vídeo de referencia).
      const dpr = stage.canvas.width / Math.max(1, stage.canvas.getBoundingClientRect().width);
      const ob = overlay.getBoundingClientRect();
      const top = stage.focus[1] / dpr - rewards.offsetHeight / 2;
      rewards.style.top = `${Math.max(ob.height * 0.16, Math.min(ob.height * 0.62, top))}px`;
      rewards.dataset.placed = '1';
    }
    if (c >= K('form')) {
      if (!stage.targets.length) {
        const ob = overlay.getBoundingClientRect();
        const dpr = stage.canvas.width / Math.max(1, stage.canvas.getBoundingClientRect().width);
        stage.targets = tiles.map((x) => {
          const r = x.el.getBoundingClientRect();
          return [(r.left + r.width / 2 - ob.left) * dpr, (r.top + r.height / 2 - ob.top) * dpr];
        });
      }
      set('form');
    }
    if (c >= K('appear')) set('appear');
    if (c >= K('reveal')) set('reveal');
    if (c >= K('values') && !phase.includes('values')) {
      set('values');
      countUp();
    }
    if (c >= K('confirm')) set('confirm');
    if (c >= K('end')) {
      showFinal();
      return;
    }
    raf = requestAnimationFrame(drive);
  };
  // Toques FUERA del marco del juego (el fondo oscuro de la pantalla) también saltan y cierran.
  const onOutside = (ev: MouseEvent) => {
    if (!overlay.isConnected) return document.removeEventListener('click', onOutside, true);
    if (overlay.contains(ev.target as Node)) return;
    ev.stopPropagation();
    ev.preventDefault();
    if (phase.includes('end')) finish();
    else skip();
  };
  window.setTimeout(() => document.addEventListener('click', onOutside, true), 0);
  overlay.addEventListener('click', (ev) => {
    if (ev.target === cont || skipLabel.contains(ev.target as Node)) return;
    // Primer toque: salta la animación. Con las recompensas ya a la vista, tocar en cualquier sitio cierra.
    if (phase.includes('end')) finish();
    else skip();
  });
  overlay.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' || ev.key === ' ') {
      ev.preventDefault();
      if (phase.includes('end')) finish();
      else skip();
    }
  });
  // Arranca cuando el diálogo ya está en la página.
  requestAnimationFrame(() => {
    overlay.focus({ preventScroll: true });
    stage.start();
    if (skipPref() || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) skip();
    else raf = requestAnimationFrame(drive);
  });
  return overlay;
}
