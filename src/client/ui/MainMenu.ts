/**
 * Menú principal. La base es la maqueta aprobada (assets/ui/menu-base.webp, generada desde
 * docs/referencias/menu-inicio.webp con tools/clean-menu.py). Encima van, en sus coordenadas exactas,
 * las zonas pulsables y los datos reales del juego. Lo que aún no existe se marca como "Próximamente".
 */
import type { Difficulty, GameContent } from '../../sim';
import { STARTER_DECK } from '../../data/decks';
import { BIOMES, BIOME_ORDER, type BiomeId } from '../ambient/biomes';
import type { MapChoice } from '../App';
import { GAME_VERSION, levelInfo, xpForLevel, type Profile } from '../meta/profile';
import { FLAME_NAMES } from '../render/characterArt';
import type { Portraits } from '../render/portraits';
import baseUrl from '../assets/ui/menu-base.webp';
import { h } from './dom';
import { collectionPanel, guardianSheet } from './Collection';
import { offeringSheet, offeringsPanel, openingScene } from './Offerings';
import { OFFERING_ORDER, type OfferingKind } from '../../economy/config';
import { completeChallenge, grantOffering, openOffering, upgradeGuardian, useRelic, type OpeningRecord } from '../../economy/economy';
import { freshSeed, loadEconomy, resetEconomy, rosterOf, saveEconomy } from '../meta/economy';

/** Tamaño de la maqueta en píxeles: todas las coordenadas de este archivo están en ese espacio. */
const IW = 941;
const IH = 1672;
const box = (x0: number, y0: number, x1: number, y1: number): string =>
  `left:${(x0 / IW) * 100}%;top:${(y0 / IH) * 100}%;width:${((x1 - x0) / IW) * 100}%;height:${((y1 - y0) / IH) * 100}%`;

const DIFFICULTIES: { id: Difficulty; name: string; hint: string }[] = [
  { id: 'aprendiz', name: 'Aprendiz', hint: 'Reacciona despacio y coloca sin mucho criterio.' },
  { id: 'guardian', name: 'Guardián', hint: 'Responde a tus ataques con la carta adecuada.' },
  { id: 'maestro', name: 'Maestro', hint: 'Construye empujes con tanque y apoyo.' },
];

type Tab = 'inicio' | 'coleccion' | 'progresion' | 'misiones' | 'tienda' | 'ofrendas';
type Modal = 'duelo' | 'ajustes' | 'novedades' | null;

const NAV: { id: Tab; x0: number; x1: number; ready: boolean }[] = [
  { id: 'inicio', x0: 12, x1: 192, ready: true },
  { id: 'coleccion', x0: 197, x1: 377, ready: true },
  { id: 'progresion', x0: 382, x1: 562, ready: true },
  { id: 'misiones', x0: 567, x1: 747, ready: false },
  { id: 'tienda', x0: 752, x1: 932, ready: false },
];

const ICONS = {
  trophy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#f5c542" stroke="#5a3a0a" stroke-width="1.5" d="M7 3h10v4a5 5 0 0 1-10 0V3Z"/><path fill="none" stroke="#f5c542" stroke-width="2" d="M7 5H4v2a3 3 0 0 0 3 3m10-5h3v2a3 3 0 0 1-3 3"/><path fill="#d49a2a" stroke="#5a3a0a" stroke-width="1.5" d="M10 12h4v4h3v4H7v-4h3z"/></svg>',
  faro: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#c084fc" stroke="#3b0764" stroke-width="1.5" d="M12 2l4 7-4 4-4-4z"/><path fill="#9ca3af" stroke="#1f2937" stroke-width="1.5" d="M8 13h8l1 9H7z"/><path fill="#fde68a" d="M11 15h2v3h-2z"/></svg>',
  swords: '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke="#e5e7eb" stroke-width="2.4" d="M4 4l11 11M20 4L9 15"/><path stroke="#f5c542" stroke-width="2.6" d="M13 17l4 4M11 17l-4 4"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" fill="#f5c542" stroke="#5a3a0a" stroke-width="1.5"/><path fill="none" stroke="#f5c542" stroke-width="2.4" d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  crown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#f5c542" stroke="#5a3a0a" stroke-width="1.5" d="M3 8l5 4 4-7 4 7 5-4-2 11H5z"/></svg>',
};

export interface MenuOptions {
  content: GameContent;
  portraits: Portraits;
  profile: Profile;
  difficulty: Difficulty;
  map: MapChoice;
  effectsReduced: boolean;
  onPlay(difficulty: Difficulty, map: MapChoice): void;
  onPrefs(difficulty: Difficulty, map: MapChoice): void;
  onProfile(p: Profile): void;
  onEffects(reduced: boolean): void;
  onReset(): Profile;
}

export function mountMenu(root: HTMLElement, opts: MenuOptions): void {
  let tab: Tab = 'inicio';
  let modal: Modal = null;
  let profile = opts.profile;
  let difficulty = opts.difficulty;
  let mapIndex = Math.max(0, BIOME_ORDER.indexOf(opts.map as BiomeId));
  /** Guardián abierto en la ficha ampliada de la Colección. */
  let sheet: string | null = null;
  let note: string | null = null;
  let noteTimer = 0;
  /** Inventario (Ofrendas, oro, fragmentos, esencias, reliquias, niveles). */
  let economy = loadEconomy();
  const roster = rosterOf(opts.content);
  /** Ofrenda mostrada en su ficha, y apertura en curso (ya aplicada y guardada). */
  let offerView: OfferingKind | null = null;
  let opening: OpeningRecord | null = null;
  const setEconomy = (e: typeof economy) => {
    economy = e;
    saveEconomy(e);
  };

  const frame = h('div', { class: 'menu-frame', style: `background-image:url(${baseUrl})` });
  const content = h('div', { class: 'm-content' });
  const fxLayer = h('div', { class: 'm-fx', 'aria-hidden': 'true' });
  frame.append(ambientLayer(), content, fxLayer);
  root.replaceChildren(h('main', { class: 'menu' }, frame));
  frame.addEventListener('pointerdown', (ev) => clickFx(frame, fxLayer, ev));

  const currentMap = (): BiomeId => BIOME_ORDER[mapIndex];
  const savePrefs = () => opts.onPrefs(difficulty, currentMap());
  const flash = (text: string) => {
    note = text;
    window.clearTimeout(noteTimer);
    noteTimer = window.setTimeout(() => {
      note = null;
      render();
    }, 2200);
    render();
  };
  const go = (t: Tab) => {
    tab = t;
    sheet = null;
    offerView = null;
    modal = null;
    render();
  };

  function chip(x0: number, x1: number, icon: string, value: string, label: string): HTMLElement {
    return h('div', { class: 'm-chip', 'data-fx': 'coin', style: box(x0, 25, x1, 72), title: label, 'aria-label': `${label}: ${value}` },
      span(icon, 'm-chip-icon'), h('span', { class: 'm-chip-value' }, value));
  }

  function span(html: string, cls: string): HTMLElement {
    const s = h('span', { class: cls });
    s.innerHTML = html;
    return s;
  }

  function hotspot(coords: string, label: string, onClick: () => void, cls = '', fx = 'spark'): HTMLButtonElement {
    // Pequeño retraso para que se vea la animación del clic antes de cambiar de pantalla.
    return h('button', { class: `m-hot ${cls}`, 'data-fx': fx, style: coords, type: 'button', 'aria-label': label, onclick: () => window.setTimeout(onClick, 140) });
  }

  function home(): HTMLElement[] {
    const lvl = levelInfo(profile.xp);
    const map = BIOMES[currentMap()];
    const nodes: HTMLElement[] = [];

    // Banner: arena seleccionada, con su imagen real.
    const banner = h('button', { class: 'm-banner', 'data-fx': 'magic', style: box(84, 733, 858, 896), type: 'button', 'aria-label': `Arena: ${map.name}. Pulsa para cambiar.`,
      onclick: () => { mapIndex = (mapIndex + 1) % BIOME_ORDER.length; savePrefs(); render(); } },
      h('span', { class: 'm-banner-art', style: `background-image:url(${map.image})` }),
      h('span', { class: 'm-banner-kicker' }, `Arena · Llama ${FLAME_NAMES[map.flame]}`),
      h('span', { class: 'm-banner-title' }, map.name),
      h('span', { class: 'm-dots' }, ...BIOME_ORDER.map((id, i) => h('span', { class: 'm-dot' + (i === mapIndex ? ' on' : ''), 'data-id': id }))),
    );
    nodes.push(banner);

    // Ruta del Guardafaros (progresión real, gratuita).
    nodes.push(h('button', { class: 'm-card m-pass', 'data-fx': 'leaf', style: box(176, 928, 488, 1045), type: 'button', 'aria-label': 'Ver progresión', onclick: () => go('progresion') },
      h('span', { class: 'm-card-title' }, 'Ruta de Velaria'),
      h('span', { class: 'm-pass-row' }, h('span', { class: 'm-gold' }, `Nv. ${lvl.level}`), h('span', {}, `${lvl.into} / ${lvl.needed} PX`)),
      h('span', { class: 'm-bar' }, h('span', { class: 'm-bar-fill', style: `width:${(lvl.into / lvl.needed) * 100}%` })),
    ));

    // Cofre de la maqueta = inventario de Ofrendas.
    const owned = economy.offerings.length;
    nodes.push(h('button', { class: 'm-card m-chest', 'data-fx': 'chest', type: 'button', 'aria-label': `Ofrendas: tienes ${owned}`, onclick: () => go('ofrendas'), style: box(700, 932, 888, 1045) },
      h('span', { class: 'm-card-title small' }, 'Ofrendas'),
      h('span', { class: 'm-chest-row' }, span(ICONS.crown, 'm-ico'), h('span', {}, owned ? `${owned} por abrir` : 'Ninguna')),
    ));

    // Jugar, Duelo y Arena (botones pintados).
    nodes.push(hotspot(box(262, 1088, 682, 1278), `Jugar contra la IA (${DIFFICULTIES.find((d) => d.id === difficulty)!.name}, ${map.name})`, () => opts.onPlay(difficulty, currentMap()), 'm-play', 'gold'));
    nodes.push(hotspot(box(122, 1303, 437, 1447), 'Duelo 1 contra 1: elegir rival y arena', () => { modal = 'duelo'; render(); }, 'm-duel', 'clash'));
    nodes.push(h('button', { class: 'm-locked', 'data-fx': 'locked', style: box(503, 1303, 818, 1447), type: 'button', 'aria-label': 'Arena clasificatoria: próximamente',
      onclick: () => flash('La Arena clasificatoria llegará con las partidas en línea.') },
      span(ICONS.lock, 'm-lock'), h('span', { class: 'm-soon' }, 'Próximamente')));
    return nodes;
  }

  function closeButton(label: string, onClose: () => void, cls: string, style?: string): HTMLElement {
    const b = h('button', { class: `m-close ${cls}`, type: 'button', 'aria-label': label, title: label, 'data-fx': 'spark', style, onclick: onClose });
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke="currentColor" stroke-width="3.2" stroke-linecap="round" d="M6 6l12 12M18 6 6 18"/></svg>';
    return b;
  }

  function panel(title: string, ...children: (Node | string)[]): HTMLElement {
    return h('section', { class: 'm-panel', style: box(26, 214, 915, 1500), 'aria-label': title },
      h('h2', { class: 'm-panel-title' }, title), ...children);
  }

  function tabContent(): HTMLElement | null {
    if (tab === 'ofrendas') {
      return offeringsPanel({
        content: opts.content, portraits: opts.portraits, economy,
        onView: (k) => { offerView = k; render(); },
        onTestGrant: () => {
          let e = economy;
          for (const k of OFFERING_ORDER) e = grantOffering(e, k, freshSeed());
          setEconomy(e);
          flash('Has recibido una Ofrenda de cada tipo (pruebas).');
        },
        onTestChallenges: () => {
          let e = economy;
          for (const g of roster) for (let lv = 2; lv <= 15; lv++) e = completeChallenge(e, g.id, lv);
          setEconomy(e);
          flash('Desafíos marcados como superados (pruebas).');
        },
      }, box(26, 214, 915, 1500));
    }
    if (tab === 'coleccion') {
      return collectionPanel(opts.content, opts.portraits, STARTER_DECK, box(26, 214, 915, 1500), (id) => { sheet = id; render(); });
    }
    if (tab === 'progresion') {
      const lvl = levelInfo(profile.xp);
      const rows = Array.from({ length: 5 }, (_, i) => lvl.level + i).map((n) =>
        h('li', { class: n === lvl.level ? 'now' : '' }, h('span', { class: 'm-gold' }, `Nivel ${n}`), h('span', {}, n === lvl.level ? `${lvl.into} / ${lvl.needed} PX` : `${xpForLevel(n)} PX`)));
      return panel('Ruta de Velaria',
        h('p', { class: 'm-muted' }, 'Ganas experiencia en cada Vigilia: 100 por victoria, 60 por empate, 40 por derrota y 20 por cada faro que apagues.'),
        h('ul', { class: 'm-levels' }, ...rows),
        h('dl', { class: 'm-stats' },
          h('div', {}, h('dt', {}, 'Partidas'), h('dd', {}, String(profile.matches))),
          h('div', {}, h('dt', {}, 'Victorias'), h('dd', {}, String(profile.wins))),
          h('div', {}, h('dt', {}, 'Derrotas'), h('dd', {}, String(profile.losses))),
          h('div', {}, h('dt', {}, 'Faros apagados'), h('dd', {}, String(profile.faros))),
        ),
        h('p', { class: 'm-muted' }, 'Las recompensas por nivel (aspectos, títulos y marcos) llegarán con el Pase de Velaria. Nunca darán ventaja en combate.'),
      );
    }
    if (tab === 'misiones') {
      return panel('Misiones', h('p', { class: 'm-soon-text' }, 'Próximamente'),
        h('p', { class: 'm-muted' }, 'Tres misiones diarias y cinco semanales que premian jugar de formas distintas (usar cada Llama, apagar faros, defender sin perder ninguno), no pasar horas.'));
    }
    if (tab === 'tienda') {
      return panel('Tienda', h('p', { class: 'm-soon-text' }, 'Próximamente'),
        h('p', { class: 'm-muted' }, 'Solo cosméticos: aspectos de personajes y de faros, efectos de despliegue y emblemas. Sin cofres al azar y sin ventajas de pago: todos los Guardianes se consiguen jugando.'));
    }
    return null;
  }

  function modalContent(): HTMLElement | null {
    if (modal === 'duelo') {
      const seg = DIFFICULTIES.map((d) =>
        h('button', { class: 'seg' + (d.id === difficulty ? ' on' : ''), type: 'button', id: `diff-${d.id}`, 'aria-pressed': String(d.id === difficulty),
          onclick: () => { difficulty = d.id; savePrefs(); render(); } }, d.name));
      const maps = BIOME_ORDER.map((id, i) =>
        h('button', { class: 'm-map' + (i === mapIndex ? ' on' : ''), type: 'button', id: `map-${id}`, 'aria-pressed': String(i === mapIndex),
          onclick: () => { mapIndex = i; savePrefs(); render(); } },
          h('span', { class: 'm-map-art', style: `background-image:url(${BIOMES[id].image})` }),
          h('span', { class: 'm-map-name' }, BIOMES[id].name)));
      return h('div', { class: 'm-modal', role: 'dialog', 'aria-labelledby': 'duel-title' },
        h('div', { class: 'm-modal-box' },
          h('h2', { id: 'duel-title', class: 'm-panel-title' }, 'Duelo 1 vs 1'),
          h('p', { class: 'm-muted' }, 'Contra la IA. El duelo en línea llegará más adelante.'),
          h('div', { class: 'segmented', role: 'group', 'aria-label': 'Rival' }, ...seg),
          h('p', { class: 'm-muted small' }, DIFFICULTIES.find((d) => d.id === difficulty)!.hint),
          h('div', { class: 'm-maps' }, ...maps),
          h('div', { class: 'm-actions' },
            h('button', { class: 'btn-primary', id: 'start', type: 'button', onclick: () => opts.onPlay(difficulty, currentMap()) }, 'Comenzar duelo'),
            h('button', { class: 'btn-ghost', type: 'button', onclick: () => { modal = null; render(); } }, 'Volver')),
        ));
    }
    if (modal === 'ajustes') {
      const input = h('input', { id: 'player-name', type: 'text', maxlength: 16, value: profile.name, 'aria-label': 'Nombre de Guardafaros' });
      let confirmReset = false;
      const resetBtn = h('button', { class: 'btn-ghost danger', type: 'button' }, 'Borrar mi progreso');
      resetBtn.addEventListener('click', () => {
        if (!confirmReset) {
          confirmReset = true;
          resetBtn.textContent = 'Pulsa otra vez para borrar';
          return;
        }
        profile = opts.onReset();
        economy = resetEconomy();
        modal = null;
        render();
      });
      const effects = h('input', { id: 'effects', type: 'checkbox', checked: !opts.effectsReduced });
      effects.addEventListener('change', () => opts.onEffects(!effects.checked));
      return h('div', { class: 'm-modal', role: 'dialog', 'aria-labelledby': 'settings-title' },
        h('div', { class: 'm-modal-box' },
          h('h2', { id: 'settings-title', class: 'm-panel-title' }, 'Ajustes'),
          h('label', { class: 'm-field', for: 'player-name' }, 'Nombre de Guardafaros'), input,
          h('label', { class: 'm-check' }, effects, ' Efectos de luz y clima (desactívalo si el móvil va lento)'),
          h('div', { class: 'm-actions' },
            h('button', { class: 'btn-primary', type: 'button', onclick: () => {
              const name = input.value.trim().slice(0, 16) || 'Guardafaros';
              profile = { ...profile, name };
              opts.onProfile(profile);
              modal = null;
              render();
            } }, 'Guardar'),
            resetBtn,
            h('button', { class: 'btn-ghost', type: 'button', onclick: () => { modal = null; render(); } }, 'Cerrar')),
        ));
    }
    if (modal === 'novedades') {
      return h('div', { class: 'm-modal', role: 'dialog', 'aria-labelledby': 'news-title' },
        h('div', { class: 'm-modal-box' },
          h('h2', { id: 'news-title', class: 'm-panel-title' }, `Novedades · versión ${GAME_VERSION}`),
          h('ul', { class: 'm-news' },
            h('li', {}, 'Seis Guardianes principales: Kaelo, Pira, Nerea, Brontar, Ombú y Vey.'),
            h('li', {}, 'Cuatro arenas, una por Llama, con estilo HD-2D y clima con física.'),
            h('li', {}, 'Duelo contra la IA en tres dificultades.'),
            h('li', {}, 'Ruta del Guardafaros: subes de nivel en cada Vigilia.'),
            h('li', {}, 'Próximamente: Arena clasificatoria en línea, misiones, pase cosmético y 14 Guardianes más.'),
          ),
          h('div', { class: 'm-actions' }, h('button', { class: 'btn-primary', type: 'button', onclick: () => { modal = null; render(); } }, 'Entendido')),
        ));
    }
    return null;
  }

  function render(): void {
    const lvl = levelInfo(profile.xp);
    const unseen = profile.seenVersion !== GAME_VERSION;
    const nodes: HTMLElement[] = [
      // Perfil.
      h('button', { class: 'm-profile', 'data-fx': 'magic', style: box(126, 20, 350, 98), type: 'button', 'aria-label': 'Ajustes del perfil', onclick: () => { modal = 'ajustes'; render(); } },
        h('span', { class: 'm-name' }, profile.name),
        h('span', { class: 'm-level' }, h('span', { class: 'm-gold' }, `Nv. ${lvl.level}`),
          h('span', { class: 'm-bar' }, h('span', { class: 'm-bar-fill', style: `width:${(lvl.into / lvl.needed) * 100}%` })))),
      // Estadísticas reales en las fichas superiores.
      chip(377, 553, ICONS.trophy, String(profile.wins), 'Victorias'),
      chip(572, 738, ICONS.faro, String(profile.faros), 'Faros apagados'),
      chip(752, 925, ICONS.swords, String(profile.matches), 'Partidas jugadas'),
      // Buzón (novedades) y ajustes.
      hotspot(box(22, 125, 118, 205), 'Novedades de la versión', () => {
        modal = 'novedades';
        profile = { ...profile, seenVersion: GAME_VERSION };
        opts.onProfile(profile);
        render();
      }, 'm-mail', 'letter'),
      hotspot(box(846, 118, 924, 194), 'Ajustes', () => { modal = 'ajustes'; render(); }, 'm-gear', 'gear'),
    ];
    if (unseen) nodes.push(h('span', { class: 'm-badge', style: box(82, 126, 116, 160), 'aria-hidden': 'true' }, '!'));

    if (tab === 'inicio') nodes.push(...home());
    else {
      nodes.push(h('div', { class: 'm-veil', style: box(12, 1512, 192, 1654) }));
      const content = tabContent();
      if (content) nodes.push(content);
    }

    for (const n of NAV) {
      const label = { inicio: 'Inicio', coleccion: 'Colección', progresion: 'Progresión', misiones: 'Misiones', tienda: 'Tienda', ofrendas: 'Ofrendas' }[n.id];
      const btn = h('button', { class: 'm-tab' + (tab === n.id && n.id !== 'inicio' ? ' on' : ''), 'data-fx': n.ready ? 'tab' : 'locked', style: box(n.x0, 1512, n.x1, 1654), type: 'button',
        'aria-label': n.ready ? label : `${label} (próximamente)`, 'aria-current': tab === n.id ? 'page' : undefined, onclick: () => go(n.id) });
      if (!n.ready) btn.append(h('span', { class: 'm-tag' }, 'Pronto'));
      nodes.push(btn);
    }

    if (tab === 'coleccion' && sheet) {
      const flameOf = (id: string) => opts.content.characters[id].flame;
      nodes.push(guardianSheet(opts.content, opts.portraits, STARTER_DECK, sheet, (id) => { sheet = id; render(); }, {
        economy,
        onUpgrade: (id) => {
          const next = upgradeGuardian(economy, id, flameOf(id));
          if (next) { setEconomy(next); flash(`${opts.content.characters[id].name} sube al nivel ${next.levels[id]}.`); }
        },
        onRelic: (id) => {
          const next = useRelic(economy, id, flameOf(id), flameOf(id));
          if (typeof next !== 'string') { setEconomy(next); flash(`Reliquia usada: ${opts.content.characters[id].name} sube al nivel ${next.levels[id]}.`); }
        },
      }));
    }
    // Botón ✕ para cerrar cualquier pestaña abierta (vuelve a Inicio). Va fuera del panel para que no se
    // desplace con su contenido.
    if (tab !== 'inicio' && !(tab === 'coleccion' && sheet)) {
      nodes.push(closeButton('Cerrar y volver a Inicio', () => go('inicio'), 'm-close-panel', box(833, 228, 905, 300)));
    }
    if (tab === 'ofrendas' && offerView && !opening) {
      const kind = offerView;
      const items = economy.offerings.filter((o) => o.kind === kind);
      nodes.push(offeringSheet(kind, items.length, () => {
        const item = economy.offerings.find((o) => o.kind === kind);
        if (!item) return;
        // Se abre y se guarda ANTES de la animación: la animación solo muestra el resultado.
        const r = openOffering(economy, item.uid, roster);
        if ('error' in r) return;
        setEconomy(r.economy);
        opening = r.opening;
        render();
      }, () => { offerView = null; render(); }));
    }
    if (opening) {
      nodes.push(openingScene(opening, opts.content, opts.portraits, () => {
        opening = null;
        if (!economy.offerings.some((o) => o.kind === offerView)) offerView = null;
        render();
      }));
    }
    const m = modalContent();
    if (m) {
      m.querySelector('.m-modal-box')?.append(closeButton('Cerrar', () => { modal = null; render(); }, 'm-close-modal'));
      nodes.push(m);
    }
    if (note) nodes.push(h('div', { class: 'm-note', role: 'status' }, note));
    content.replaceChildren(...nodes);
  }

  // Escape cierra lo que esté abierto (ventana, ficha o pestaña), mientras el menú siga en pantalla.
  const onKey = (ev: KeyboardEvent) => {
    if (!root.isConnected) {
      document.removeEventListener('keydown', onKey);
      return;
    }
    if (ev.key !== 'Escape') return;
    if (opening) return;
    if (modal) modal = null;
    else if (offerView) offerView = null;
    else if (sheet) sheet = null;
    else if (tab !== 'inicio') tab = 'inicio';
    else return;
    render();
  };
  document.addEventListener('keydown', onKey);
  render();
}

// ---------- Movimiento ambiental y efectos de clic ----------

/** Capa decorativa permanente: luciérnagas, chispas de las antorchas, destellos del logo y brillos de los botones. */
function ambientLayer(): HTMLElement {
  const layer = h('div', { class: 'm-ambient', 'aria-hidden': 'true' });
  // Antorchas laterales y destello del logo.
  layer.append(
    h('span', { class: 'm-torch', style: box(-10, 1040, 120, 1230) }),
    h('span', { class: 'm-torch', style: box(821, 1040, 951, 1230) }),
    h('span', { class: 'm-twinkle', style: box(430, 60, 510, 140) }),
    h('span', { class: 'm-portal', style: box(400, 250, 540, 390) }),
    h('span', { class: 'm-shine', style: box(268, 1096, 676, 1272) }),
    h('span', { class: 'm-gem', style: box(440, 1240, 500, 1300) }),
    h('span', { class: 'm-chest-glow', style: box(548, 930, 700, 1050) }),
    h('span', { class: 'm-waterfall', style: box(200, 320, 262, 470) }),
  );
  // Luciérnagas y pétalos a la deriva.
  for (let i = 0; i < 22; i++) {
    const petal = i % 3 === 0;
    const x = (i * 37 + 11) % 100;
    const y = 18 + ((i * 53) % 70);
    layer.append(h('span', {
      class: petal ? 'm-petal' : 'm-firefly',
      style: `left:${x}%;top:${y}%;animation-delay:${-(i * 1.37) % 9}s,${-(i * 0.71) % 3}s;animation-duration:${8 + (i % 5) * 2.2}s,${2 + (i % 3)}s`,
    }));
  }
  return layer;
}

const FX_COLORS: Record<string, string[]> = {
  gold: ['#ffe08a', '#f5b544', '#fff6d6'],
  clash: ['#e0f2fe', '#93c5fd', '#ffffff'],
  magic: ['#e9d5ff', '#c084fc', '#7dd3fc'],
  coin: ['#ffe08a', '#f5b544'],
  leaf: ['#bef264', '#f5c542', '#86efac'],
  chest: ['#f0abfc', '#c084fc', '#ffe08a'],
  tab: ['#ffe08a', '#fde68a'],
  letter: ['#fff7ed', '#fca5a5'],
  gear: ['#e5e7eb', '#cbd5e1'],
  spark: ['#fde68a', '#ffffff'],
  locked: ['#fca5a5'],
};

/** Cada tipo de elemento reacciona a su manera: estallido dorado, choque de espadas, magia, monedas, hojas... */
function clickFx(frame: HTMLElement, layer: HTMLElement, ev: PointerEvent): void {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const target = (ev.target as HTMLElement).closest<HTMLElement>('[data-fx]');
  const kind = target?.dataset.fx ?? 'spark';
  const r = frame.getBoundingClientRect();
  const x = ((ev.clientX - r.left) / r.width) * 100;
  const y = ((ev.clientY - r.top) / r.height) * 100;
  const add = (cls: string, style: string, life = 900) => {
    const el = h('span', { class: cls, style });
    layer.append(el);
    window.setTimeout(() => el.remove(), life);
  };

  if (target) {
    target.classList.remove('m-press', 'm-shake');
    void target.offsetWidth; // reinicia la animación
    target.classList.add(kind === 'locked' ? 'm-shake' : 'm-press');
  }
  if (kind === 'locked') {
    add('m-ring red', `left:${x}%;top:${y}%`, 500);
    return;
  }
  const colors = FX_COLORS[kind] ?? FX_COLORS.spark;
  add('m-ring', `left:${x}%;top:${y}%;--c:${colors[0]}`, 600);
  if (kind === 'gold') add('m-ring big', `left:${x}%;top:${y}%;--c:${colors[1]}`, 800);

  const count = kind === 'gold' ? 22 : kind === 'clash' ? 12 : kind === 'tab' ? 7 : 10;
  for (let i = 0; i < count; i++) {
    let angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    // Choque de espadas: chispas en forma de X.
    if (kind === 'clash') angle = (Math.PI / 4) * (1 + 2 * (i % 4)) + (Math.random() - 0.5) * 0.25;
    const dist = (kind === 'gold' ? 90 : 55) * (0.5 + Math.random() * 0.7);
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - (kind === 'leaf' || kind === 'coin' ? 30 : 0);
    const shape = kind === 'leaf' ? 'leaf' : kind === 'coin' ? 'coin' : kind === 'magic' || kind === 'chest' ? 'star' : kind === 'letter' ? 'heart' : 'dot';
    const color = colors[i % colors.length];
    add(`m-particle ${shape}`, `left:${x}%;top:${y}%;--dx:${dx}px;--dy:${dy}px;--c:${color};--rot:${Math.round(Math.random() * 360)}deg`, 900);
  }
}
