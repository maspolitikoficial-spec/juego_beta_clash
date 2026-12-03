/**
 * Colección de Guardianes (plantilla oficial, referencia: docs/referencias/coleccion.webp).
 *
 * - Cada carta muestra siempre tres datos: coste de Lumbre, Vida y Daño por segundo.
 * - Al pulsar una carta se abre su ficha ampliada: ilustración grande, nombre, Llama y clase, habilidad,
 *   y todas sus características con número.
 *
 * Todas las cifras salen de los datos reales del juego (src/data/characters y rules.json): si cambia el
 * equilibrio, la Colección cambia sola. Para un Guardián nuevo basta con su JSON y su ilustración en
 * assets/cards/<id>.webp (si no la tiene, se usa su retrato).
 */
import { GUARDIANS } from '../../data/decks';
import type { CharacterDef, Flame, GameContent } from '../../sim';
import { FLAME_NAMES } from '../render/characterArt';
import type { Portraits } from '../render/portraits';
import { h } from './dom';
import { STAT_ICONS } from './statIcons';
import { fmt } from './format';
import { ROLE_NAMES } from './labels';
import { MAX_LEVEL } from '../../economy/config';
import { challengeProgress, checkUpgrade, levelOf, type Economy } from '../../economy/economy';

/** Progresión del Guardián en la ficha (nivel, fragmentos, mejora y reliquias). */
export interface SheetProgress {
  economy: Economy;
  onUpgrade(id: string): void;
  onRelic(id: string): void;
}


function progressBlock(c: CharacterDef, p: SheetProgress): HTMLElement {
  const e = p.economy;
  const chk = checkUpgrade(e, c.id, c.flame);
  const level = levelOf(e, c.id);
  const have = e.fragments[c.id] ?? 0;
  const relics = e.relics[c.flame];
  const need = (label: string, has: number, needs: number) =>
    h('div', { class: 'g-need' + (has >= needs ? ' ok' : '') }, h('span', {}, label), h('span', {}, `${fmt(has)} / ${fmt(needs)}`));
  const box = h('div', { class: 'g-progress' },
    h('div', { class: 'g-level' }, h('span', { class: 'g-level-num' }, `Nivel ${level}`), h('span', { class: 'm-muted' }, ` / ${MAX_LEVEL}`)));
  if (chk.maxed || !chk.cost) {
    box.append(h('p', { class: 'm-muted small' }, 'Nivel máximo. Los fragmentos nuevos de este Guardián se convierten en oro (15 por fragmento).'));
  } else {
    const cost = chk.cost;
    box.append(
      h('div', { class: 'g-bar' }, h('span', { style: `width:${Math.min(100, (have / cost.fragments) * 100)}%` })),
      need('Fragmentos', have, cost.fragments),
      need('Oro', e.gold, cost.gold),
    );
    if (cost.essence) box.append(need(`Esencia de ${FLAME_NAMES[c.flame]}`, e.essences[c.flame], cost.essence));
    // Desafío: usos del Guardián en partida (definidos por el usuario para los niveles 2 y 3).
    const ch = challengeProgress(e, c.id, level + 1);
    box.append(ch
      ? need(`Desafío: úsalo ${ch.need} veces en partida`, Math.min(ch.have, ch.need), ch.need)
      : h('div', { class: 'g-need' + (chk.missing.challenge ? '' : ' ok') }, h('span', {}, `Desafío del nivel ${level + 1}`), h('span', {}, chk.missing.challenge ? 'Aún no disponible' : 'Superado')));
    const actions = h('div', { class: 'g-progress-actions' },
      h('button', { class: 'btn-primary', type: 'button', disabled: !chk.ok, onclick: () => p.onUpgrade(c.id) }, `Mejorar a nivel ${level + 1}`));
    if (relics > 0) actions.append(h('button', { class: 'btn-ghost', type: 'button', onclick: () => p.onRelic(c.id) }, `Usar Reliquia de ${FLAME_NAMES[c.flame]} (${relics})`));
    box.append(actions);
    if (chk.missing.challenge && !ch) box.append(h('p', { class: 'm-muted small' }, 'El desafío de este nivel todavía no está diseñado.'));
  }
  box.append(h('p', { class: 'm-muted small' }, 'El nivel aún no cambia las estadísticas de combate.'));
  return box;
}

const CARD_ART = import.meta.glob<string>('../assets/cards/*.webp', { eager: true, import: 'default' });
export const artFor = (id: string, portraits: Portraits): string => CARD_ART[`../assets/cards/${id}.webp`] ?? portraits[id];

export const FLAME_ICON: Record<Flame, string> = {
  amber: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#ffb02e" stroke="#7a2400" stroke-width="1.4" d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9Z"/><path fill="#ffe7a3" d="M12 13c1 1.5 2.5 2.5 2.5 4.5a2.5 2.5 0 0 1-5 0c0-1.5 1.5-2.5 2.5-4.5Z"/></svg>',
  cobalt: '<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke="#e0f2fe" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M3.5 7l17 10M3.5 17l17-10"/><path d="M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5M3 10.5l3.4.8L5.3 14.6M21 13.5l-3.4-.8 1.1-3.3M3 13.5l3.4-.8-1.1-3.3M21 10.5l-3.4.8 1.1 3.3"/></g></svg>',
  jade: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#6ee26b" stroke="#14532d" stroke-width="1.4" d="M12 21c-5-3-7-8-4-13 2-3 5-5 8-6 1 4 2 9-1 13-1 2-2 4-3 6Z"/><path fill="none" stroke="#14532d" stroke-width="1.4" d="M12 21c0-5 1-9 3-13"/></svg>',
  ash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="#e9d5ff" stroke-width="2.2" stroke-linecap="round" d="M12 12a1.5 1.5 0 1 1 1.5 1.5A3.5 3.5 0 0 1 10 10a5 5 0 0 1 5-5 7 7 0 0 1 7 7 8.5 8.5 0 0 1-8.5 8.5A10 10 0 0 1 3.5 10.5"/></svg>',
};

const ICON = {
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#ef3b4f" stroke="#5c0a14" stroke-width="1.5" d="M12 21 3.5 12.5A5 5 0 0 1 12 6a5 5 0 0 1 8.5 6.5Z"/><path fill="#ff9aa5" d="M7 8.5a2 2 0 0 1 2.5-.5L8 10.5Z"/></svg>',
  sword: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#eee7d4" stroke="#2a1d0e" stroke-width="1.4" d="M21 2.5 21.5 3 11 15.5 8.5 13Z"/><path fill="#9aa3b5" d="M20 3.5 10 14l.8.8Z"/><path fill="#d49a2a" stroke="#2a1d0e" stroke-width="1.4" d="m5 12 7 7-1.8 1.8-2-2-3 3-2.5-2.5 3-3-2-2Z"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#f5c542" stroke="#5a3a0a" stroke-width="1.4" d="M13 2 4 14h6l-1 8 9-12h-6Z"/></svg>',
  range: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="#cbd5e1" stroke-width="2" d="M4 18a10 10 0 0 1 16 0"/><path stroke="#f5c542" stroke-width="2.2" stroke-linecap="round" d="M12 18 17 9"/><circle cx="12" cy="18" r="2" fill="#f5c542"/></svg>',
  target: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="#cbd5e1" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="#ef3b4f"/><path stroke="#cbd5e1" stroke-width="2" d="M12 1v5M12 18v5M1 12h5M18 12h5"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="#cbd5e1" stroke-width="2"/><path stroke="#f5c542" stroke-width="2.2" stroke-linecap="round" d="M12 7v5l3 2"/></svg>',
  boot: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#a87a4a" stroke="#3a2414" stroke-width="1.4" d="M8 3h6v8l6 3v5H4v-5l4-3Z"/><path stroke="#f5c542" stroke-width="1.6" d="M2 9h4M1 13h3"/></svg>',
  lumbre: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#f5b544" stroke="#6b3a06" stroke-width="1.4" d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9Z"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke="currentColor" stroke-width="3" stroke-linecap="round" d="M6 6l12 12M18 6 6 18"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15 3 6 12l9 9 2-2-7-7 7-7Z"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m9 3 9 9-9 9-2-2 7-7-7-7Z"/></svg>',
};

const svg = (markup: string, cls: string): HTMLElement => {
  const el = h('span', { class: cls });
  el.innerHTML = markup;
  return el;
};

const num = (n: number): string => n.toLocaleString('es-ES', { maximumFractionDigits: 2, useGrouping: n >= 10000 ? true : false });
/** Las cifras de 4 dígitos llevan punto de millar, como en la referencia (1.500). */
const big = (n: number): string => (n >= 1000 ? `${Math.floor(n / 1000)}.${String(n % 1000).padStart(3, '0')}` : String(n));

const SPEED_NAMES: Record<string, string> = { none: 'Inmóvil', slow: 'Lenta', medium: 'Media', fast: 'Rápida', veryfast: 'Muy rápida' };

/** Todas las cifras de un Guardián, calculadas a partir de sus datos reales. */
export function guardianNumbers(c: CharacterDef, content: GameContent) {
  const s = c.stats;
  const hp = s.hp * c.count;
  const dps = Math.round((s.damage / s.attackInterval) * c.count);
  const melee = s.range < 1;
  return {
    hp,
    damage: s.damage,
    dps,
    range: melee ? 'Cuerpo' : `${num(s.range)} casillas`,
    targets: s.onlyStructures ? 'Solo faros' : s.targetsAir ? 'Tierra y aire' : 'Tierra',
    interval: `${num(s.attackInterval)} s`,
    speed: `${SPEED_NAMES[s.moveSpeed]} · ${num(content.rules.moveSpeeds[s.moveSpeed] * s.moveSpeedMultiplier)} cas/s`,
    area: s.areaRadius > 0 ? `${num(s.areaRadius)} casillas` : null,
    cost: c.cost,
  };
}

/** Iconos de las líneas extra de las cartas (diseño del usuario de las cartas nuevas). */
const EXTRA_ICON = {
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8.5" fill="#1b1430" stroke="#f3ead2" stroke-width="2"/><path d="M10 2.5h4" stroke="#f3ead2" stroke-width="2.2" stroke-linecap="round"/><path stroke="#f3ead2" stroke-width="2.2" stroke-linecap="round" d="M12 8.5V13l3 2"/></svg>',
  heartDown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#ef3b4f" stroke="#5c0a14" stroke-width="1.4" d="M10 19 2.8 11.8A4.3 4.3 0 0 1 10 6.2a4.3 4.3 0 0 1 7.2 5.6Z"/><path fill="#ff9aa5" d="M5.5 8a1.6 1.6 0 0 1 2-.4L6.3 9.6Z"/><path fill="#ef3b4f" stroke="#5c0a14" stroke-width="1.2" d="M17 13h4v4.5h2.2L19 22l-4.2-4.5H17Z"/></svg>',
  noAttack: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#eee7d4" stroke="#2a1d0e" stroke-width="1.2" d="M20 3 21 4 11.5 14.5 9.5 12.5Z"/><path fill="#d49a2a" stroke="#2a1d0e" stroke-width="1.2" d="m5.5 11.5 7 7-1.6 1.6-1.8-1.8-2.7 2.7-2.2-2.2 2.7-2.7-1.8-1.8Z"/><path stroke="#ef3b4f" stroke-width="2.8" stroke-linecap="round" d="M4 4l16 16"/></svg>',
  noAir: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#f3ead2" stroke="#2a1d0e" stroke-width="1.1" d="M12 9c-2-3-6-4-9-3 2 1 3 2.5 3.5 4.5C4.5 11 3 12.5 2.5 14c2.5-.8 5-.6 7 .5L12 18l2.5-3.5c2-1.1 4.5-1.3 7-.5-.5-1.5-2-3-4-3.5.5-2 1.5-3.5 3.5-4.5-3-1-7 0-9 3Z"/><path stroke="#ef3b4f" stroke-width="2.8" stroke-linecap="round" d="M4 4l16 16"/></svg>',
  shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#3b82f6" stroke="#0b1f4a" stroke-width="1.4" d="M12 2.5 20 5.5v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6Z"/><path fill="#bfdbfe" d="M12 5v14c3.2-1.3 5.4-4 5.4-7.6V7.2Z" opacity=".55"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#f3ead2" stroke="#2a1d0e" stroke-width="1.3" d="M14 2 5 13.5h5.5L9 22l9.5-12H13Z"/><path stroke="#f3ead2" stroke-width="1.8" stroke-linecap="round" d="M2.5 9h3M2 13h2.5M3 17h3"/></svg>',
};

/**
 * Línea extra de la carta: lo que no cabe en Vida y DPS, sacado de los datos reales (si cambian los datos,
 * cambia la carta). Hechizos: inmovilización, vida que quita y tiempo sin atacar. Defensas que no caducan y que no
 * atacan al aire. Guardianes con resistencia o velocidad extra.
 */
export function cardExtras(c: CharacterDef): { ico: string; text: string; title: string }[] {
  const out: { ico: string; text: string; title: string }[] = [];
  const pct = (v: number): string => `${Math.round(v * 100)} %`;
  if (c.kind === 'spell' && c.spell) {
    out.push({ ico: EXTRA_ICON.clock, text: `${num(c.spell.immobile)} s`, title: `Inmóviles ${num(c.spell.immobile)} s` });
    out.push({ ico: EXTRA_ICON.heartDown, text: `−${pct(c.spell.currentHpFraction)}`, title: `Pierden un ${pct(c.spell.currentHpFraction)} de su vida actual` });
    out.push({ ico: EXTRA_ICON.noAttack, text: `${num(c.spell.disarm)} s`, title: `Sin atacar ${num(c.spell.disarm)} s` });
    return out;
  }
  if (c.kind === 'building') {
    if (c.stats.lifetime == null) out.push({ ico: EXTRA_ICON.clock, text: '∞', title: 'No caduca: aguanta hasta que la destruyan' });
    else out.push({ ico: EXTRA_ICON.clock, text: `${num(c.stats.lifetime)} s`, title: `Dura ${num(c.stats.lifetime)} s` });
    if (!c.stats.targetsAir) out.push({ ico: EXTRA_ICON.noAir, text: '', title: 'No ataca a unidades aéreas' });
  }
  if (c.stats.damageTakenMultiplier < 1) {
    out.push({ ico: EXTRA_ICON.shield, text: pct(1 - c.stats.damageTakenMultiplier), title: `Recibe un ${pct(1 - c.stats.damageTakenMultiplier)} menos de daño` });
  }
  if (c.kind === 'unit' && c.stats.moveSpeedMultiplier > 1) {
    out.push({ ico: EXTRA_ICON.bolt, text: `+${pct(c.stats.moveSpeedMultiplier - 1)}`, title: `Un ${pct(c.stats.moveSpeedMultiplier - 1)} más rápido` });
  }
  return out;
}

/** Carta de la Colección: coste de Lumbre, Vida y DPS siempre visibles (los hechizos, sus efectos). */
function card(c: CharacterDef, content: GameContent, portraits: Portraits, i: number, onOpen: (id: string) => void): HTMLElement {
  const n = guardianNumbers(c, content);
  const extras = cardExtras(c);
  const spell = c.kind === 'spell';
  // Todas las cartas de tropa o defensa llevan la franja extra (vacía si no tienen nada), para que midan lo mismo.
  const extraRow = spell ? null
    : h('span', { class: 'g-extra' + (extras.length ? '' : ' empty') }, ...extras.map((x) => h('span', { class: 'g-stat', title: x.title }, svg(x.ico, 'g-ico'), x.text)));
  const foot = spell
    ? h('span', { class: 'g-foot spell' }, ...extras.map((x) => h('span', { class: 'g-stat', title: x.title }, svg(x.ico, 'g-ico'), x.text)))
    : h('span', { class: 'g-foot' },
      h('span', { class: 'g-stat' }, svg(STAT_ICONS.heart, 'g-ico'), big(n.hp)),
      h('span', { class: 'g-stat' }, svg(STAT_ICONS.dps, 'g-ico'), String(n.dps)));
  return h('button', {
    class: `g-card flame-${c.flame}${extraRow ? ' has-extra' : ''}${spell ? ' is-spell' : ''}${c.name.length > 12 ? ' long-name' : ''}`, type: 'button', 'data-fx': 'magic', 'data-id': c.id, style: `animation-delay:${i * 0.06}s`,
    'aria-label': spell ? `${c.name}: hechizo, coste ${c.cost}. ${extras.map((x) => x.title).join('. ')}. Ver ficha` : `${c.name}: coste ${c.cost}, vida ${n.hp}, daño por segundo ${n.dps}. Ver ficha`,
    onclick: () => onOpen(c.id),
  },
  h('span', { class: 'g-art' }, h('img', { src: artFor(c.id, portraits), alt: '', loading: 'lazy' })),
  svg(FLAME_ICON[c.flame], 'g-emblem'),
  h('span', { class: 'g-cost' }, String(c.cost)),
  h('span', { class: 'g-name' }, c.name),
  foot,
  extraRow,
  );
}

/** Pantalla de la Colección: rejilla de cartas. */
export function collectionPanel(content: GameContent, portraits: Portraits, deck: string[], style: string, onOpen: (id: string) => void): HTMLElement {
  const owned = deck.filter((id) => content.characters[id]);
  return h('section', { class: 'm-panel g-coll', style, 'aria-label': 'Colección de Guardianes' },
    h('header', { class: 'g-head' },
      h('h2', { class: 'g-title' }, 'Colección de Guardianes'),
      h('span', { class: 'g-count' }, `${owned.length} / ${owned.length} cartas`)),
    h('div', { class: 'g-grid' }, ...owned.map((id, i) => card(content.characters[id], content, portraits, i, onOpen))),
    h('p', { class: 'g-hint' }, 'Pulsa una carta para ver su ficha. Vida y daño por segundo (DPS) son los del combate real.'),
  );
}

/** Ficha ampliada de un Guardián. `onGo(null)` la cierra; `onGo(id)` cambia de Guardián. */
export function guardianSheet(content: GameContent, portraits: Portraits, deck: string[], id: string, onGo: (id: string | null) => void, progress?: SheetProgress): HTMLElement {
  const c = content.characters[id];
  const n = guardianNumbers(c, content);
  const order = deck.filter((d) => content.characters[d]);
  const at = Math.max(0, order.indexOf(id));
  const go = (step: number) => onGo(order[(at + step + order.length) % order.length]);

  const row = (icon: string, label: string, value: string) =>
    h('div', { class: 'g-row' }, svg(icon, 'g-ico'), h('dt', {}, label), h('dd', {}, value));

  const sp = c.kind === 'spell' ? c.spell : undefined;
  const stats = sp ? h('dl', { class: 'g-stats' },
    row(STAT_ICONS.lumbre, 'Coste de Lumbre', String(n.cost)),
    row(STAT_ICONS.range, 'Radio de la zona', `${num(sp.radius)} casillas · cualquier punto de la arena`),
    row(EXTRA_ICON.heartDown, 'Vida que quita', `${Math.round(sp.currentHpFraction * 100)} % de la vida actual`),
    row(EXTRA_ICON.clock, 'Inmóviles', `${num(sp.immobile)} s`),
    row(EXTRA_ICON.noAttack, 'Sin poder atacar', `los primeros ${num(sp.disarm)} s`),
    row(STAT_ICONS.target, 'Afecta a', 'Tropas enemigas (no faros ni edificios)'),
  ) : h('dl', { class: 'g-stats' },
    row(STAT_ICONS.heart, 'Vida', big(n.hp)),
    row(STAT_ICONS.sword, 'Daño por golpe', String(n.damage) + (n.area ? ' en área' : '')),
    row(STAT_ICONS.dps, 'Daño por segundo', String(n.dps)),
    row(STAT_ICONS.range, 'Alcance', n.range),
    row(STAT_ICONS.target, 'Ataca a', n.targets),
    row(STAT_ICONS.lumbre, 'Coste de Lumbre', String(n.cost)),
    row(STAT_ICONS.clock, 'Cadencia', `1 golpe cada ${n.interval}`),
    row(STAT_ICONS.boot, 'Velocidad', n.speed),
  );
  if (!sp && n.area) stats.append(row(STAT_ICONS.target, 'Radio del área', n.area));
  if (!sp) for (const x of cardExtras(c)) stats.append(row(x.ico, 'Especial', x.title));

  const sheet = h('div', { class: `g-sheet flame-${c.flame}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'g-sheet-name', tabindex: -1 },
    h('button', { class: 'g-close', type: 'button', 'aria-label': 'Cerrar ficha', 'data-fx': 'spark', onclick: () => onGo(null) }, svg(ICON.close, 'g-ico')),
    h('div', { class: 'g-top' },
      h('div', { class: 'g-portrait' }, h('img', { src: artFor(c.id, portraits), alt: `Ilustración de ${c.name}` })),
      h('div', { class: 'g-id' },
        h('div', { class: 'g-id-row' },
          svg(FLAME_ICON[c.flame], 'g-emblem small'),
          h('div', {},
            h('h2', { id: 'g-sheet-name', class: 'g-sheet-name' }, c.name),
            h('p', { class: 'g-sheet-title' }, c.title))),
        h('p', { class: 'g-chips' },
          h('span', { class: 'g-chip flame' }, FLAME_NAMES[c.flame]),
          h('span', { class: 'g-chip' }, c.kind === 'spell' ? 'Hechizo' : c.kind === 'building' ? 'Defensa' : ROLE_NAMES[c.role])),
        h('p', { class: 'g-blurb' }, c.ui.blurb),
      ),
    ),
    h('div', { class: 'g-ability' },
      svg(FLAME_ICON[c.flame], 'g-ability-ico'),
      h('div', {}, h('h3', {}, c.ui.abilityName), h('p', {}, c.ui.abilityText))),
    stats,
    // Nivel y fragmentos: solo los Guardianes (las Ofrendas reparten fragmentos entre los seis).
    progress && GUARDIANS.includes(c.id) ? progressBlock(c, progress) : null,
    h('div', { class: 'g-nav' },
      h('button', { class: 'g-arrow', type: 'button', 'aria-label': 'Guardián anterior', 'data-fx': 'tab', onclick: () => go(-1) }, svg(ICON.prev, 'g-ico')),
      h('span', { class: 'g-dots' }, ...order.map((d, i) =>
        h('button', { class: 'g-dot' + (i === at ? ' on' : ''), type: 'button', 'aria-label': content.characters[d].name, onclick: () => onGo(d) }))),
      h('button', { class: 'g-arrow', type: 'button', 'aria-label': 'Guardián siguiente', 'data-fx': 'tab', onclick: () => go(1) }, svg(ICON.next, 'g-ico')),
    ),
  );
  sheet.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') onGo(null);
    else if (ev.key === 'ArrowLeft') go(-1);
    else if (ev.key === 'ArrowRight') go(1);
  });
  // Deslizar con el dedo para pasar de Guardián.
  // Solo gestos claramente horizontales: al bajar por la ficha con el dedo algo torcido no se cambia de Guardián.
  let sx = 0;
  let sy = 0;
  sheet.addEventListener('touchstart', (ev) => { sx = ev.touches[0].clientX; sy = ev.touches[0].clientY; }, { passive: true });
  sheet.addEventListener('touchend', (ev) => {
    const dx = ev.changedTouches[0].clientX - sx;
    const dy = ev.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) go(dx < 0 ? 1 : -1);
  });
  requestAnimationFrame(() => sheet.focus({ preventScroll: true }));
  const wrap = h('div', { class: 'm-modal g-sheet-wrap', onclick: (ev: Event) => { if (ev.target === wrap) onGo(null); } }, sheet);
  return wrap;
}
