/**
 * Pantallas del menú construidas con el Design System (kit.ts + kit.css + screens.css). Cada una tiene su propia
 * ambientación (data-scene) dentro del lenguaje común: Progresión = cielo de constelaciones, Misiones = tablón de
 * avisos, Tienda = bazar, Novedades = carta lacrada, Ajustes = taller, Duelo = sala de armas, Perfil = salón del
 * Guardafaros. Solo presentan datos reales; la lógica sigue en MainMenu.ts y src/economy/.
 */
import type { Difficulty, GameContent } from '../../sim';
import { BIOMES, BIOME_ORDER } from '../ambient/biomes';
import { FLAME_NAMES } from '../render/characterArt';
import type { Portraits } from '../render/portraits';
import { DIAMOND_PACKS, GOLD_PACKS, MISSIONS, MAX_LEVEL, NAME_CHANGE, OFFERINGS, OFFERING_DIAMOND_PRICE, OFFERING_ORDER, OFFERING_STORAGE_CAP, ROUTE_REWARDS, upgradeCost, type Mission, type OfferingKind } from '../../economy/config';
import { levelOf, missionProgress, missionStatus, type Economy } from '../../economy/economy';
import { levelInfo, nameChangeFree, nextFreeNameChange, xpForLevel, type Profile } from '../meta/profile';
import { DIAMOND_URL } from './diamond';
import { offeringUrl } from './sanctuary/offering';
import { artFor } from './Collection';
import { h } from './dom';
import { divider, icon, plaque, seal, type IconName } from './kit';
import { fmt, fmtTime } from './format';
import landscapeUrl from '../assets/ui/paisaje-hd.webp';
import colLUrl from '../assets/ui/columna-izq-hd.webp';
import colRUrl from '../assets/ui/columna-der-hd.webp';
// Iconos recortados de la referencia oficial de Progresión (tools/cut-progression.py).
import crestUrl from '../assets/ui/progresion/escudo-nivel.webp';
import pgPartidas from '../assets/ui/progresion/partidas.webp';
import pgVictorias from '../assets/ui/progresion/victorias.webp';
import pgDerrotas from '../assets/ui/progresion/derrotas.webp';
import pgFaros from '../assets/ui/progresion/faros.webp';
import pgRVictoria from '../assets/ui/progresion/r-victoria.webp';
import pgREmpate from '../assets/ui/progresion/r-empate.webp';
import pgRDerrota from '../assets/ui/progresion/r-derrota.webp';
import pgRFaro from '../assets/ui/progresion/r-faro.webp';

type Child = Node | string | null | undefined;


/**
 * Marco común "salón del Guardafaros" (referencia de Progresión del usuario): paisaje de cascadas y ruinas al fondo,
 * columnas de piedra con hiedra a los lados, estandartes rojos con el árbol y rótulo en placa ornamentada.
 * Se desplaza en vertical en el móvil; en PC se muestra a lo ancho (MainMenu lo saca del marco de la maqueta).
 */
export function screenPanel(scene: string, style: string, title: string, sub: string | undefined, ...children: Child[]): HTMLElement {
  return h('section', { class: `m-panel vx-screen vx-hall scene-${scene}`, style, 'aria-label': title, 'data-scene': scene },
    h('div', { class: 'hall' },
      h('span', { class: 'hall-sky', 'aria-hidden': 'true', style: `background-image:url(${landscapeUrl})` }),
      h('span', { class: 'hall-col l', 'aria-hidden': 'true', style: `background-image:url(${colLUrl})` }),
      h('span', { class: 'hall-col r', 'aria-hidden': 'true', style: `background-image:url(${colRUrl})` }),
      h('span', { class: 'hall-banner l', 'aria-hidden': 'true' }),
      h('span', { class: 'hall-banner r', 'aria-hidden': 'true' }),
      hallTitle(title, sub),
      h('div', { class: 'hall-body' }, ...children)));
}

/** Rótulo en placa ornamentada con gema y laureles, y subtítulo en cinta. */
export function hallTitle(title: string, sub?: string, id?: string): HTMLElement {
  return h('header', { class: 'hall-title' },
    h('span', { class: 'hall-title-gem', 'aria-hidden': 'true' }),
    h('h2', { class: 'hall-title-plate', id }, h('span', {}, title)),
    sub ? h('p', { class: 'hall-title-sub' }, h('span', {}, sub)) : null);
}

/** Tarjeta de estadística: medallón ilustrado (de la referencia) y cifra grande. */
const card = (art: string, label: string, value: string, i: number): HTMLElement => {
  const m = h('img', { class: 'hc-medal art', src: art, alt: '', draggable: 'false' });
  return h('div', { class: 'hall-card', style: `--i:${i}` }, m, h('span', { class: 'hc-text' }, h('span', { class: 'hc-label' }, label), h('b', { class: 'hc-num' }, value)));
};
const ornIcon = (art: string): HTMLElement => h('img', { class: 'hx-ico art', src: art, alt: '', draggable: 'false' });

/** Sección con cinta de título (como "Experiencia por Vigilia" de la referencia). */
export function hallSection(title: string, ...children: Child[]): HTMLElement {
  return h('section', { class: 'hall-sec' },
    h('h3', { class: 'hall-sec-title' }, h('span', {}, title)),
    h('div', { class: 'hall-sec-body', style: `--sky:url(${landscapeUrl})` }, ...children));
}

const stat = (ico: IconName, label: string, value: string, i: number): HTMLElement =>
  h('div', { class: 'vx-stat vx-inset', style: `--i:${i}` }, icon(ico, 'lg'), h('span', { class: 'vx-label' }, label), h('b', { class: 'vx-num' }, value));

// ───────────── Progresión (referencia del usuario) ─────────────
export function progressionScreen(profile: Profile, style: string): HTMLElement {
  const lvl = levelInfo(profile.xp);
  const frac = lvl.into / lvl.needed;
  const crest = h('div', { class: 'pg3-crest art', style: `background-image:url(${crestUrl})`, role: 'img', 'aria-label': `Nivel ${lvl.level}` },
    h('span', { class: 'pg3-crest-l' }, 'Nivel'), h('b', { class: 'pg3-crest-n' }, String(lvl.level)));
  const hero = h('div', { class: 'pg3-hero' }, crest,
    h('div', { class: 'pg3-info' },
      h('span', { class: 'pg3-kicker' }, '✦ Guardafaros ✦'),
      h('strong', { class: 'pg3-name' }, profile.name),
      h('div', { class: 'pg3-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(lvl.needed), 'aria-valuenow': String(lvl.into) },
        h('span', { style: `width:${Math.max(2, frac * 100)}%` })),
      h('span', { class: 'pg3-xp' }, h('b', {}, `${fmt(lvl.into)} / ${fmt(lvl.needed)} PX`), ` · Faltan ${fmt(lvl.needed - lvl.into)}`)));
  const path = h('ol', { class: 'pg3-path vx-stagger', 'aria-label': 'Próximos niveles' },
    ...Array.from({ length: 4 }, (_, i) => lvl.level + 1 + i).map((n, i) =>
      h('li', { style: `--i:${i}` }, h('span', { class: 'pg3-node', 'aria-hidden': 'true' }),
        h('span', { class: 'pg3-pennant' }, h('b', {}, `Nv. ${n}`), h('small', {}, `${fmt(xpForLevel(n - 1))} PX`)))));
  const rate = profile.matches ? Math.round((profile.wins / profile.matches) * 100) : 0;
  const cards = h('div', { class: 'hall-cards vx-stagger' },
    card(pgPartidas, 'Partidas', fmt(profile.matches), 0), card(pgVictorias, 'Victorias', fmt(profile.wins), 1),
    card(pgDerrotas, 'Derrotas', fmt(profile.losses), 2), card(pgFaros, 'Faros apagados', fmt(profile.faros), 3));
  const rules = h('ul', { class: 'pg3-rules' },
    ...([[pgRVictoria, 'Victoria', '+50'], [pgREmpate, 'Empate', '+30'], [pgRDerrota, 'Derrota', '+20'], [pgRFaro, 'Cada faro apagado', '+10']] as [string, string, string][])
      .map(([ic, t, v]) => h('li', {}, ornIcon(ic), h('span', {}, t), h('b', {}, `${v} PX`))));
  return screenPanel('hall', style, 'Progresión', 'El camino del Guardafaros',
    hero, path, cards,
    h('p', { class: 'hall-note' }, `Porcentaje de victorias: `, h('b', {}, `${rate} %`), `. Cada nivel cuesta el doble de experiencia que el anterior.`),
    divider(),
    hallSection('Experiencia por Vigilia', rules,
      h('p', { class: 'hall-foot' }, 'Las recompensas por nivel (aspectos, títulos y marcos) llegarán con el Pase de Velaria. Nunca darán ventaja en combate.')));
}

// ───────────── Misiones: tablón de avisos con pergaminos lacrados ─────────────
export function missionsScreen(economy: Economy, difficulties: { id: Difficulty; name: string }[], style: string, onClaim: (m: Mission) => void): HTMLElement {
  const chains: { title: string; hint: string; ico: IconName; tone: 'amber' | 'jade' | 'cobalt' | 'ash'; list: Mission[] }[] = [
    { title: 'Usa tropas', hint: 'Despliega Guardianes en cualquier partida. Las invocaciones no cuentan.', ico: 'swords', tone: 'amber', list: MISSIONS.filter((m) => m.type === 'deploy') },
    ...difficulties.map((d, i) => ({ title: `Victorias · ${d.name}`, hint: `Gana contra la IA en dificultad ${d.name}.`, ico: (['shield', 'trophy', 'crown'] as IconName[])[i] ?? 'trophy',
      tone: (['jade', 'cobalt', 'ash'] as const)[i] ?? 'jade', list: MISSIONS.filter((m) => m.type === 'win' && m.difficulty === d.id) })),
  ];
  const ready = MISSIONS.filter((m) => missionStatus(economy, m) === 'ready').length;
  const done = MISSIONS.filter((m) => missionStatus(economy, m) === 'claimed').length;
  const notes = chains.map((c, ci) => {
    const cur = c.list.find((m) => missionStatus(economy, m) !== 'claimed') ?? null;
    const claimedN = c.list.filter((m) => missionStatus(economy, m) === 'claimed').length;
    const pips = h('span', { class: 'qn-pips', 'aria-label': `${claimedN} de ${c.list.length} cumplidas` },
      ...c.list.map((m) => h('span', { class: `qn-pip ${missionStatus(economy, m)}${m === cur ? ' cur' : ''}` })));
    if (!cur) {
      return h('article', { class: `qn done tone-${c.tone}`, style: `--i:${ci}` },
        h('span', { class: 'qn-pin', 'aria-hidden': 'true' }), seal(c.ico, c.tone),
        h('div', { class: 'qn-body' }, h('span', { class: 'qn-kicker' }, c.title), h('h3', { class: 'qn-goal' }, 'Cadena completada'), pips),
        h('span', { class: 'qn-stamp', 'aria-hidden': 'true' }, 'Cumplida'));
    }
    const prog = missionProgress(economy, cur);
    const st = missionStatus(economy, cur);
    const goal = cur.type === 'deploy' ? `Usa ${cur.target} tropas` : `Gana ${cur.target} partidas`;
    return h('article', { class: `qn ${st} tone-${c.tone}`, style: `--i:${ci}`, 'data-mission': cur.id },
      h('span', { class: 'qn-pin', 'aria-hidden': 'true' }), seal(c.ico, c.tone),
      h('div', { class: 'qn-body' },
        h('span', { class: 'qn-kicker' }, `${c.title} · ${c.list.indexOf(cur) + 1} de ${c.list.length}`),
        h('h3', { class: 'qn-goal' }, goal),
        h('div', { class: 'qn-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(cur.target), 'aria-valuenow': String(prog) }, h('span', { style: `width:${(prog / cur.target) * 100}%` })),
        h('span', { class: 'qn-meta' }, h('b', { class: 'vx-num' }, `${prog} / ${cur.target}`), pips),
        h('p', { class: 'qn-hint' }, c.hint)),
      h('div', { class: 'qn-reward' },
        h('span', { class: 'qn-coin' }, icon('gold'), h('b', { class: 'vx-num' }, fmt(cur.gold))),
        st === 'ready' ? h('button', { class: 'btn-primary reward ms-claim', type: 'button', 'data-fx': 'gold', onclick: () => onClaim(cur) }, 'Reclamar') : h('span', { class: 'qn-wait vx-label' }, 'En curso')));
  });
  return screenPanel('board', style, 'Misiones', ready ? `${ready} ${ready === 1 ? 'misión lista' : 'misiones listas'} para reclamar · ${done} de ${MISSIONS.length} cumplidas` : `Cumple encargos para ganar oro · ${done} de ${MISSIONS.length} cumplidas`,
    h('div', { class: 'qn-board vx-stagger' }, ...notes));
}

// ───────────── Tienda: bazar de diamantes y Ofrendas ─────────────
/** Oferta de la tienda (decisión del usuario): todo se muestra con −25 % y, tachado, el precio con un 25 % más.
 * Solo es presentación: los precios que se cobran son los de config.ts. */
const SHOP_WAS = 1.25;
const eur = (n: number): string => n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
export const diamondImg = (cls = ''): HTMLElement => h('img', { class: `vx-diamond ${cls}`.trim(), src: DIAMOND_URL, alt: '' });

export function shopScreen(o: { economy: Economy; style: string; goldIcon: string; onPack(id: string): void; onOffering(kind: OfferingKind): void; onGold(id: string): void }): HTMLElement {
  const e = o.economy;
  const base = DIAMOND_PACKS[0].diamonds / DIAMOND_PACKS[0].priceEur;
  const packs = DIAMOND_PACKS.map((p, i) => {
    const bonus = Math.round(((p.diamonds / p.priceEur) / base - 1) * 100);
    return h('article', { class: `sh-pack vx-card tier-${i}`, style: `--i:${i}` },
      bonus > 0 ? h('span', { class: 'sh-bonus' }, i === DIAMOND_PACKS.length - 1 ? `Mejor valor · +${bonus} %` : `+${bonus} %`) : null,
      h('span', { class: 'sh-pile', 'aria-hidden': 'true' }, ...Array.from({ length: i + 1 }, () => diamondImg())),
      h('b', { class: 'sh-amount vx-num' }, fmt(p.diamonds)), h('span', { class: 'vx-label' }, 'Diamantes'),
      h('span', { class: 'sh-was' }, eur(Math.round(p.priceEur * SHOP_WAS * 100) / 100)),
      h('button', { class: 'vx-btn buy', type: 'button', 'data-fx': 'gold', 'data-pack': p.id, onclick: () => o.onPack(p.id) }, eur(p.priceEur)),
      h('span', { class: 'sh-off' }, '−25 %'));
  });
  const offers = OFFERING_ORDER.map((k, i) => {
    const price = OFFERING_DIAMOND_PRICE[k];
    const missing = Math.max(0, price - e.diamonds);
    return h('article', { class: `sh-offer vx-card k-${k}`, style: `--i:${i}` },
      h('img', { class: 'sh-offer-img', src: offeringUrl(k), alt: '' }),
      h('b', { class: 'sh-offer-name' }, OFFERINGS[k].name.replace('Ofrenda ', '').replace(/^de /, '')),
      h('button', { class: 'vx-btn primary sh-offer-buy', type: 'button', 'data-offer': k, disabled: missing > 0, title: missing ? `Te faltan ${missing} diamantes` : undefined, onclick: () => o.onOffering(k) },
        diamondImg('sm'), h('span', { class: 'vx-num' }, fmt(price))));
  });
  const goldBase = GOLD_PACKS[0].gold / GOLD_PACKS[0].diamonds;
  const golds = GOLD_PACKS.map((p, i) => {
    const bonus = Math.round(((p.gold / p.diamonds) / goldBase - 1) * 100);
    return h('article', { class: `sh-pack sh-goldpack vx-card tier-${i}`, style: `--i:${i}` },
      bonus > 0 ? h('span', { class: 'sh-bonus' }, i === GOLD_PACKS.length - 1 ? `Mejor valor · +${bonus} %` : `+${bonus} %`) : null,
      h('span', { class: 'sh-pile', 'aria-hidden': 'true' }, ...Array.from({ length: i + 1 }, () => h('img', { class: 'sh-coin', src: o.goldIcon, alt: '' }))),
      h('b', { class: 'sh-amount gold vx-num' }, fmt(p.gold)), h('span', { class: 'vx-label' }, 'Oro'),
      h('span', { class: 'sh-was' }, diamondImg('sm'), fmt(Math.round(p.diamonds * SHOP_WAS))),
      h('button', { class: 'vx-btn primary', type: 'button', 'data-fx': 'gold', 'data-gold': p.id, disabled: e.diamonds < p.diamonds, title: e.diamonds < p.diamonds ? `Te faltan ${p.diamonds - e.diamonds} diamantes` : undefined, onclick: () => o.onGold(p.id) },
        diamondImg('sm'), h('span', { class: 'vx-num' }, fmt(p.diamonds))),
      h('span', { class: 'sh-off' }, '−25 %'));
  });
  const cats: [IconName, string][] = [['palette', 'Aspectos'], ['tower', 'Faros'], ['sparkles', 'Efectos'], ['banner', 'Emblemas']];
  return screenPanel('market', o.style, 'Bazar de Velaria', 'Diamantes y Ofrendas',
    h('div', { class: 'sh-awning', 'aria-hidden': 'true' }),
    h('div', { class: 'sh-wallet vx-inset' }, diamondImg('md'), h('b', { class: 'vx-num' }, fmt(e.diamonds)), h('span', { class: 'vx-label' }, 'diamantes'),
      h('img', { class: 'sh-coin wallet', src: o.goldIcon, alt: '' }), h('b', { class: 'vx-num' }, fmt(e.gold)), h('span', { class: 'vx-label' }, 'oro')),
    h('h3', { class: 'sh-sec' }, 'Diamantes'),
    h('div', { class: 'sh-packs vx-stagger' }, ...packs),
    h('h3', { class: 'sh-sec' }, 'Oro'),
    h('div', { class: 'sh-packs vx-stagger' }, ...golds),
    h('h3', { class: 'sh-sec' }, 'Ofrendas'),
    h('div', { class: 'sh-offers vx-stagger' }, ...offers),
    h('p', { class: 'vx-body small center' }, `Las Ofrendas compradas van a tu almacén (${e.offerings.length}/${OFFERING_STORAGE_CAP}). También se ganan jugando: cada victoria da una.`),
    h('h3', { class: 'sh-sec' }, 'Cosméticos'),
    h('div', { class: 'sh-cats' }, ...cats.map(([ic, t]) => h('span', { class: 'sh-cat vx-inset' }, icon(ic), h('b', {}, t), h('small', {}, 'Próximamente')))));
}

/** Confirmación de compra. Los pagos reales aún no existen: la compra de diamantes es de prueba y no cobra nada. */
export function buyConfirm(o: { title: string; detail: string; price: string; test: boolean; img: string; onOk(): void; onCancel(): void }): HTMLElement {
  return h('div', { class: 'm-modal', role: 'dialog', 'aria-labelledby': 'buy-title' },
    h('div', { class: 'm-modal-box vx-buy' },
      plaque('Comprar', { id: 'buy-title' }),
      h('div', { class: 'by-item vx-inset' }, h('img', { src: o.img, alt: '' }), h('span', {}, h('b', {}, o.title), h('small', {}, o.detail)), h('strong', { class: 'vx-num' }, o.price)),
      o.test ? h('p', { class: 'by-test' }, icon('info'), h('span', {}, h('b', {}, 'Versión de prueba: '), 'los pagos reales aún no están activados. No se te cobrará nada y los diamantes se añaden para probar la tienda.')) : null,
      h('div', { class: 'm-actions st-actions' },
        h('button', { class: 'btn-ghost', type: 'button', onclick: o.onCancel }, 'Cancelar'),
        h('button', { class: o.test ? 'vx-btn buy' : 'btn-primary', id: 'buy-ok', type: 'button', 'data-fx': 'gold', onclick: o.onOk }, o.test ? 'Confirmar (prueba)' : 'Comprar'))));
}

// ───────────── Novedades: carta lacrada ─────────────
export function newsLetter(version: string, sections: { title: string; ico: IconName; items: string[] }[], onClose: () => void): HTMLElement {
  return h('div', { class: 'm-modal', role: 'dialog', 'aria-labelledby': 'news-title' },
    h('div', { class: 'm-modal-box vx-letter' },
      h('header', { class: 'lt-head' }, seal('mail', 'red'),
        h('div', {}, h('span', { class: 'lt-kicker' }, 'Crónica de Velaria'), h('h2', { id: 'news-title', class: 'lt-title' }, `Novedades · versión ${version}`))),
      h('div', { class: 'lt-body' }, ...sections.map((s) => h('section', { class: 'lt-sec' },
        h('h3', { class: 'lt-h' }, icon(s.ico, 'ink'), s.title),
        h('ul', {}, ...s.items.map((t) => h('li', {}, t)))))),
      h('div', { class: 'm-actions' }, h('button', { class: 'btn-primary', type: 'button', onclick: onClose }, 'Entendido'))));
}

// ───────────── Duelo: sala de armas ─────────────
export function duelModal(o: {
  difficulties: { id: Difficulty; name: string; hint: string }[]; difficulty: Difficulty; mapIndex: number;
  onDifficulty(d: Difficulty): void; onMap(i: number): void; onStart(): void; onBack(): void;
}): HTMLElement {
  const icons: IconName[] = ['shield', 'swords', 'crown'];
  const rivals = h('div', { class: 'du-rivals', role: 'group', 'aria-label': 'Rival' }, ...o.difficulties.map((d, i) =>
    h('button', { class: `du-rival seg${d.id === o.difficulty ? ' on' : ''}`, type: 'button', id: `diff-${d.id}`, 'aria-pressed': String(d.id === o.difficulty), onclick: () => o.onDifficulty(d.id) },
      icon(icons[i] ?? 'swords', 'lg'), h('b', {}, d.name), h('small', {}, d.hint))));
  const maps = BIOME_ORDER.map((id, i) => {
    const b = BIOMES[id];
    return h('button', { class: 'm-map du-map' + (i === o.mapIndex ? ' on' : ''), type: 'button', id: `map-${id}`, 'aria-pressed': String(i === o.mapIndex), onclick: () => o.onMap(i) },
      h('span', { class: 'm-map-art', style: `background-image:url(${b.image})` }),
      h('span', { class: `du-flame ${b.flame ?? 'none'}` }, b.flame ? FLAME_NAMES[b.flame] : (b.kicker ?? 'Neutral')),
      h('span', { class: 'm-map-name' }, b.name));
  });
  return h('div', { class: 'm-modal', role: 'dialog', 'aria-labelledby': 'duel-title' },
    h('div', { class: 'm-modal-box vx-duel' },
      plaque('Duelo 1 vs 1', { id: 'duel-title', sub: 'Contra la IA. El duelo en línea llegará más adelante.' }),
      h('span', { class: 'vx-label du-step' }, '1 · Elige rival'), rivals,
      h('span', { class: 'vx-label du-step' }, '2 · Elige arena'), h('div', { class: 'm-maps' }, ...maps),
      h('div', { class: 'm-actions du-actions' },
        h('button', { class: 'btn-ghost', type: 'button', onclick: o.onBack }, 'Volver'),
        h('button', { class: 'btn-primary', id: 'start', type: 'button', onclick: o.onStart }, icon('swords'), 'Comenzar duelo'))));
}

// ───────────── Ajustes: taller del Guardafaros ─────────────
export function settingsModal(o: { effectsOn: boolean; onEffects(on: boolean): void; onReset(): void; onClose(): void; onProfile(): void }): HTMLElement {
  const effects = h('input', { id: 'effects', class: 'vx-switch', type: 'checkbox', checked: o.effectsOn, role: 'switch', 'aria-label': 'Efectos de luz y clima' });
  effects.addEventListener('change', () => o.onEffects(effects.checked));
  let confirm = false;
  const reset = h('button', { class: 'btn-ghost danger', type: 'button' }, icon('warning'), 'Borrar mi progreso');
  reset.addEventListener('click', () => {
    if (!confirm) { confirm = true; reset.replaceChildren(icon('warning'), 'Pulsa otra vez para borrar'); reset.classList.add('armed'); return; }
    o.onReset();
  });
  const group = (ico: IconName, title: string, ...children: Child[]) =>
    h('section', { class: 'st-group vx-inset' }, h('h3', { class: 'st-h' }, icon(ico), title), ...children);
  return h('div', { class: 'm-modal', role: 'dialog', 'aria-labelledby': 'settings-title' },
    h('div', { class: 'm-modal-box vx-settings' },
      plaque('Ajustes', { id: 'settings-title' }),
      group('user', 'Perfil', h('p', { class: 'vx-body small' }, 'El nombre se cambia desde tu perfil (pulsa tu nombre arriba a la izquierda).'),
        h('button', { class: 'btn-ghost', type: 'button', onclick: o.onProfile }, icon('user'), 'Abrir mi perfil')),
      group('eye', 'Gráficos', h('label', { class: 'st-row' }, h('span', {}, h('b', {}, 'Efectos de luz y clima'), h('small', {}, 'Desactívalos si tu dispositivo va lento.')), effects)),
      group('sound', 'Sonido', h('p', { class: 'vx-body small' }, 'El juego aún no tiene música ni efectos de sonido. Llegarán más adelante.')),
      group('scroll', 'Datos', h('p', { class: 'vx-body small' }, 'Tu progreso se guarda en este navegador.'), reset),
      h('div', { class: 'm-actions' }, h('button', { class: 'btn-primary', type: 'button', onclick: o.onClose }, 'Hecho'))));
}

// ───────────── Perfil del Guardafaros ─────────────
const fmtPlay = (sec: number): string => {
  const h_ = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h_ ? `${h_} h ${m} min` : `${m} min`;
};
export function profileModal(o: {
  profile: Profile; economy: Economy; content: GameContent; portraits: Portraits; deck: string[]; now: number; editing: boolean;
  onEdit(on: boolean): void; onRename(name: string): void; onClose(): void;
}): HTMLElement {
  const p = o.profile;
  const lvl = levelInfo(p.xp);
  const rate = p.matches ? Math.round((p.wins / p.matches) * 100) : 0;
  const best = [...o.deck].sort((a, b) => levelOf(o.economy, b) - levelOf(o.economy, a))[0];
  const free = nameChangeFree(p, o.now);
  const canPay = o.economy.diamonds >= NAME_CHANGE.diamonds;
  let nameBlock: HTMLElement;
  if (o.editing) {
    const input = h('input', { id: 'player-name', class: 'vx-input', type: 'text', maxlength: 16, value: p.name, 'aria-label': 'Nuevo nombre', autocomplete: 'off' });
    const nextFree = new Date(nextFreeNameChange(p)).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
    nameBlock = h('div', { class: 'pf-rename vx-inset' },
      h('label', { class: 'vx-label', for: 'player-name' }, 'Nuevo nombre'), input,
      h('p', { class: 'vx-body small' }, free ? 'Tienes un cambio gratis. El siguiente gratis será dentro de 6 meses.' : `Próximo cambio gratis: ${nextFree}. Ahora cuesta ${NAME_CHANGE.diamonds} diamantes (tienes ${fmt(o.economy.diamonds)}).`),
      h('div', { class: 'm-actions st-actions' },
        h('button', { class: 'btn-ghost', type: 'button', onclick: () => o.onEdit(false) }, 'Cancelar'),
        h('button', { class: free ? 'btn-primary' : 'vx-btn primary', id: 'rename-ok', type: 'button', disabled: !free && !canPay,
          onclick: () => { const v = (input as HTMLInputElement).value.trim(); if (v && v !== p.name) o.onRename(v); else o.onEdit(false); } },
          ...(free ? ['Cambiar gratis'] : [diamondImg('sm'), `Cambiar por ${NAME_CHANGE.diamonds}`]))));
  } else {
    nameBlock = h('button', { class: 'pf-name-btn', type: 'button', title: 'Cambiar nombre', onclick: () => o.onEdit(true) },
      h('h2', { id: 'profile-title', class: 'pf-name' }, p.name), icon('scroll'), h('small', {}, free ? 'Cambio gratis disponible' : `Cambiar: ${NAME_CHANGE.diamonds} diamantes`));
  }
  return h('div', { class: 'm-modal', role: 'dialog', 'aria-labelledby': 'profile-title' },
    h('div', { class: 'm-modal-box vx-profile' },
      h('div', { class: 'pf-banner' },
        h('span', { class: 'pf-portrait', style: `background-image:url(${artFor(best, o.portraits)})` }),
        h('div', { class: 'pf-id' },
          h('span', { class: 'vx-label', id: o.editing ? 'profile-title' : undefined }, 'Guardafaros'),
          o.editing ? h('strong', { class: 'pf-name' }, p.name) : nameBlock,
          h('span', { class: 'pf-level' }, icon('shield'), h('b', { class: 'vx-num' }, `Nivel ${lvl.level}`), icon('trophy'), h('b', { class: 'vx-num' }, `${fmt(p.trophies)} trofeos`)),
          h('div', { class: 'vx-bar' }, h('span', { style: `width:${(lvl.into / lvl.needed) * 100}%` })))),
      o.editing ? nameBlock : null,
      h('h3', { class: 'sh-sec' }, 'Estadísticas'),
      h('div', { class: 'vx-stats pf-stats vx-stagger' },
        stat('hourglass', 'Tiempo en partida', fmtPlay(p.playSeconds), 0), stat('trophy', 'Victorias', fmt(p.wins), 1),
        stat('skull', 'Derrotas', fmt(p.losses), 2), stat('star', '% victorias', `${rate} %`, 3),
        stat('crown', 'Derrotas en Ranked', `${fmt(p.rankedLosses)}`, 4), stat('tower', 'Faros derribados', fmt(p.faros), 5),
        stat('swords', 'Enemigos eliminados', fmt(p.kills), 6), stat('heart', 'Tropas perdidas', fmt(p.unitsLost), 7),
        stat('shield', 'Partidas', fmt(p.matches), 8)),
      h('p', { class: 'vx-body small center' }, 'El tiempo cuenta solo dentro de las partidas. La Arena clasificatoria (Ranked) llegará con el juego en línea; sus resultados irán aparte de los trofeos.'),
      h('div', { class: 'm-actions' }, h('button', { class: 'btn-primary', type: 'button', onclick: o.onClose }, 'Cerrar'))));
}

// ───────────── Alas laterales (solo PC / pantallas anchas) ─────────────
/** Guardián destacado: el más cercano a su siguiente mejora. */
export function wingGuardian(o: { content: GameContent; portraits: Portraits; deck: string[]; economy: Economy; onOpen(id: string): void }): HTMLElement {
  const score = (id: string) => {
    const c = upgradeCost(levelOf(o.economy, id));
    return c ? Math.min(1, (o.economy.fragments[id] ?? 0) / c.fragments) + (o.economy.uses[id] ?? 0) / 1000 : -1;
  };
  const id = [...o.deck].sort((a, b) => score(b) - score(a))[0];
  const c = o.content.characters[id];
  const lv = levelOf(o.economy, id);
  const cost = upgradeCost(lv);
  const have = o.economy.fragments[id] ?? 0;
  return h('aside', { class: `vx-wing left flame-${c.flame}`, 'aria-label': 'Guardián destacado' },
    h('div', { class: 'vx-panel wg-card' },
      h('span', { class: 'vx-label' }, 'Guardián destacado'),
      h('span', { class: 'wg-art', style: `background-image:url(${artFor(id, o.portraits)})` }),
      h('h3', { class: 'wg-name' }, c.name), h('p', { class: 'wg-title' }, c.title),
      h('span', { class: 'wg-tags' }, h('span', { class: 'wg-flame' }, FLAME_NAMES[c.flame]), h('span', { class: 'vx-num' }, `Nivel ${lv}${lv >= MAX_LEVEL ? ' · máximo' : ''}`)),
      cost ? h('div', { class: 'wg-frag' }, h('span', { class: 'vx-label' }, 'Fragmentos para mejorar'),
        h('div', { class: 'vx-bar' }, h('span', { style: `width:${Math.min(100, (have / cost.fragments) * 100)}%` })),
        h('b', { class: 'vx-num' }, `${have} / ${cost.fragments}`)) : null,
      h('button', { class: 'btn-ghost', type: 'button', onclick: () => o.onOpen(id) }, icon('cards'), 'Ver ficha')));
}

/** Resumen de la Vigilia: oro, Ofrendas y altares, misiones y Ruta (todo real). */
export function wingStatus(o: { economy: Economy; now: number; onGo(t: 'ofrendas' | 'misiones' | 'ruta'): void }): HTMLElement {
  const e = o.economy;
  const ready = MISSIONS.filter((m) => missionStatus(e, m) === 'ready').length;
  const altars = e.slots.map((s, i) => {
    const left = s ? Math.max(0, s.endsAt - o.now) : 0;
    return h('li', { class: s ? (left ? 'busy' : 'ready') : 'free' }, h('span', { class: 'vx-num' }, `Altar ${i + 1}`),
      h('small', {}, s ? (left ? fmtTime(left) : '¡Lista!') : 'Libre'));
  });
  const row = (ico: IconName, title: string, value: string, t: 'ofrendas' | 'misiones' | 'ruta', hot = false) =>
    h('button', { class: `ws-row vx-inset${hot ? ' hot' : ''}`, type: 'button', onclick: () => o.onGo(t) }, icon(ico, 'lg'), h('span', {}, h('b', {}, title), h('small', {}, value)), icon('chevron'));
  return h('aside', { class: 'vx-wing right', 'aria-label': 'Resumen de tu Vigilia' },
    h('div', { class: 'vx-panel ws-card' },
      h('span', { class: 'vx-label' }, 'Tu Vigilia'),
      h('div', { class: 'ws-gold' }, icon('gold', 'xl'), h('b', { class: 'vx-num' }, fmt(e.gold)), h('small', {}, 'de oro')),
      row('gem', 'Ofrendas', `${e.offerings.length} / ${OFFERING_STORAGE_CAP} en el almacén`, 'ofrendas'),
      h('ul', { class: 'ws-altars' }, ...altars),
      row('quest', 'Misiones', ready ? `${ready} para reclamar` : 'Sigue jugando para avanzar', 'misiones', ready > 0),
      row('map', 'Ruta de Velaria', `Hito ${Math.min(e.routeClaimed.length + 1, ROUTE_REWARDS.length)} de ${ROUTE_REWARDS.length}`, 'ruta')));
}
