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
import { Sanctuary, openingOverlay, pushHistory } from './sanctuary/Sanctuary';
import { openingTime } from '../../economy/config';
import { claimScene, fxKind, rewardIcon, routeNodeSheet, routeScreen } from './Route';
import { OFFERING_ORDER } from '../../economy/config';
import { addRouteXp, claimMission, claimRoute, missionProgress, missionStatus, claimSlot, routeUnlocked, completeChallenge, grantOffering, startOpening, upgradeGuardian, useRelic, type OpeningRecord } from '../../economy/economy';
import { MISSIONS, OFFERINGS, ROUTE_REWARDS, routeXpFor, type Mission } from '../../economy/config';
import { freshSeed, loadEconomy, resetEconomy, rosterOf, saveEconomy } from '../meta/economy';
import { trustedNow } from '../meta/clock';
import { fmtTime } from './format';

/** Tamaño de la maqueta en píxeles: todas las coordenadas de este archivo están en ese espacio. */
const IW = 1086;
const IH = 1448;
const box = (x0: number, y0: number, x1: number, y1: number): string =>
  `left:${(x0 / IW) * 100}%;top:${(y0 / IH) * 100}%;width:${((x1 - x0) / IW) * 100}%;height:${((y1 - y0) / IH) * 100}%`;

const DIFFICULTIES: { id: Difficulty; name: string; hint: string }[] = [
  { id: 'aprendiz', name: 'Aprendiz', hint: 'Reacciona despacio y coloca sin mucho criterio.' },
  { id: 'guardian', name: 'Guardián', hint: 'Responde a tus ataques con la carta adecuada.' },
  { id: 'maestro', name: 'Maestro', hint: 'Construye empujes con tanque y apoyo.' },
];

type Tab = 'inicio' | 'coleccion' | 'progresion' | 'misiones' | 'tienda' | 'ofrendas' | 'ruta';
type Modal = 'duelo' | 'ajustes' | 'novedades' | null;

const NAV: { id: Tab; x0: number; x1: number; ready: boolean }[] = [
  { id: 'inicio', x0: 14, x1: 216, ready: true },
  { id: 'coleccion', x0: 222, x1: 429, ready: true },
  { id: 'progresion', x0: 435, x1: 646, ready: true },
  { id: 'misiones', x0: 652, x1: 866, ready: true },
  { id: 'tienda', x0: 872, x1: 1076, ready: false },
];
/** Fila de la barra de navegación. */
const NAV_Y0 = 1270;
const NAV_Y1 = 1416;
/** Zona de las pestañas (paneles). */
const PANEL = [16, 200, 1070, 1258] as const;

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
  /** Apertura en curso (ya aplicada y guardada). */
  let opening: OpeningRecord | null = null;
  /** Altar (ranura) de la apertura en curso, para que la cámara se acerque a él. */
  let openingSlot = 0;
  /** Santuario de las Ofrendas: conserva vista, selección y animación entre redibujados. */
  const sanct = new Sanctuary();
  /** Hito de la Ruta abierto en su ficha y texto tras reclamarlo. */
  let routeView: number | null = null;
  let routeNote: string | undefined;
  /** Escena de recompensa de la Ruta (ya reclamada y guardada). */
  let routeReveal: HTMLElement | null = null;
  const setEconomy = (e: typeof economy) => {
    economy = e;
    saveEconomy(e);
  };
  // Otra pestaña del juego guardó el inventario: se recarga para no pisar su progreso al guardar desde aquí.
  const onStorage = (ev: StorageEvent) => {
    if (!root.isConnected) return window.removeEventListener('storage', onStorage);
    if (ev.key === 'velaria.economy' && !opening) {
      economy = loadEconomy();
      render();
    }
  };
  window.addEventListener('storage', onStorage);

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
    note = null;
    sheet = null;
    routeView = null;
    routeReveal = null;
    modal = null;
    render();
  };

  /** Cifra real sobre una ficha pintada de la maqueta (el icono ya está pintado). */
  function chip(x0: number, x1: number, value: string, label: string): HTMLElement {
    return h('div', { class: 'm-chip', 'data-fx': 'coin', style: box(x0, 28, x1, 78), title: label, 'aria-label': `${label}: ${value}` },
      h('span', { class: 'm-chip-value' }, value));
  }

  function hotspot(coords: string, label: string, onClick: () => void, cls = '', fx = 'spark'): HTMLButtonElement {
    // Pequeño retraso para que se vea la animación del clic antes de cambiar de pantalla.
    return h('button', { class: `m-hot ${cls}`, 'data-fx': fx, style: coords, type: 'button', 'aria-label': label, onclick: () => window.setTimeout(onClick, 140) });
  }

  function home(): HTMLElement[] {
    const map = BIOMES[currentMap()];
    const nodes: HTMLElement[] = [];

    // Banner: arena seleccionada, con su imagen real.
    const banner = h('button', { class: 'm-banner', 'data-fx': 'magic', style: box(124, 620, 960, 736), type: 'button', 'aria-label': `Arena: ${map.name}. Pulsa para cambiar.`,
      onclick: () => { mapIndex = (mapIndex + 1) % BIOME_ORDER.length; savePrefs(); render(); } },
      h('span', { class: 'm-banner-art', style: `background-image:url(${map.image})` }),
      h('span', { class: 'm-banner-kicker' }, map.flame ? `Arena · Llama ${FLAME_NAMES[map.flame]}` : `Arena · ${map.kicker ?? ''}`),
      h('span', { class: 'm-banner-title' }, map.name),
      h('span', { class: 'm-dots' }, ...BIOME_ORDER.map((id, i) => h('span', { class: 'm-dot' + (i === mapIndex ? ' on' : ''), 'data-id': id }))),
    );
    nodes.push(banner);

    // Ruta del Guardafaros (progresión real, gratuita).
    const routeDone = economy.routeClaimed.length;
    const routeReady = routeUnlocked(economy);
    const routeFrom = routeDone ? routeXpFor(routeDone) : 0;
    const routeNeed = routeXpFor(routeDone + 1) - routeFrom;
    const routeInto = Math.min(routeNeed, Math.max(0, economy.routeXp - routeFrom));
    nodes.push(h('button', { class: 'm-card m-pass', 'data-fx': 'leaf', style: box(94, 758, 526, 866), type: 'button', 'aria-label': 'Ruta de Velaria', onclick: () => go('ruta') },
      // Progreso real de la Ruta (independiente del nivel de cuenta).
      h('span', { class: 'm-pass-row' }, h('span', { class: 'm-gold' }, routeDone >= ROUTE_REWARDS.length ? 'Completada' : `Nv. ${routeDone + 1}`),
        h('span', {}, routeReady > routeDone ? '¡Recompensa lista!' : `${routeInto} / ${routeNeed} PX`)),
      h('span', { class: 'm-bar' }, h('span', { class: 'm-bar-fill', style: `width:${(routeDone / ROUTE_REWARDS.length) * 100}%` })),
    ));

    // Cofre de la maqueta = inventario de Ofrendas.
    const owned = economy.offerings.length;
    nodes.push(h('button', { class: 'm-card m-chest', 'data-fx': 'chest', type: 'button', 'aria-label': `Ofrendas: tienes ${owned}`, onclick: () => go('ofrendas'), style: box(578, 758, 994, 866) },
      h('span', { class: 'm-chest-row' }, h('span', {}, owned ? `${owned} por abrir` : 'Ninguna')),
    ));

    // Jugar, Duelo y Arena (botones pintados).
    nodes.push(hotspot(box(332, 898, 754, 1078), `Jugar contra la IA (${DIFFICULTIES.find((d) => d.id === difficulty)!.name}, ${map.name})`, () => opts.onPlay(difficulty, currentMap()), 'm-play', 'gold'));
    nodes.push(hotspot(box(214, 1082, 512, 1196), 'Duelo 1 contra 1: elegir rival y arena', () => { modal = 'duelo'; render(); }, 'm-duel', 'clash'));
    nodes.push(h('button', { class: 'm-locked', 'data-fx': 'locked', style: box(574, 1082, 868, 1196), type: 'button', 'aria-label': 'Arena clasificatoria: próximamente',
      onclick: () => flash('La Arena clasificatoria llegará con las partidas en línea.') }));
    return nodes;
  }

  function closeButton(label: string, onClose: () => void, cls: string, style?: string): HTMLElement {
    const b = h('button', { class: `m-close ${cls}`, type: 'button', 'aria-label': label, title: label, 'data-fx': 'spark', style, onclick: onClose });
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path stroke="currentColor" stroke-width="3.2" stroke-linecap="round" d="M6 6l12 12M18 6 6 18"/></svg>';
    return b;
  }

  function panel(title: string, ...children: (Node | string)[]): HTMLElement {
    return h('section', { class: 'm-panel', style: box(...PANEL), 'aria-label': title },
      h('h2', { class: 'm-panel-title' }, title), ...children);
  }

  /** Reclama un hito de la Ruta: se guarda primero y luego se muestra la escena de recompensa. */
  function claimLevel(lv: number): void {
    const r = claimRoute(economy, lv, roster);
    if ('error' in r) {
      if (r.error === 'storage_full') flash('Tu almacén de Ofrendas está lleno (10). Abre alguna para hacer sitio.');
      return;
    }
    setEconomy(r.economy);
    const rw = ROUTE_REWARDS[lv - 1];
    const w = r.reward;
    const info = w.type === 'fragments'
      ? { title: `Fragmentos de ${opts.content.characters[w.guardian].name}`, amount: w.amount, icon: opts.portraits[w.guardian], note: w.convertedGold ? `Nivel máximo: convertidos en ${w.convertedGold} de oro` : 'Para mejorar a este Guardián' }
      : w.type === 'offering' ? { title: OFFERINGS[w.kind].name, amount: 1, icon: rewardIcon(rw, true), note: 'Guardada en tu inventario de Ofrendas' }
        : { title: 'Oro', amount: w.type === 'gold' ? w.amount : 0, icon: rewardIcon(rw, true), note: 'Añadido a tu inventario' };
    routeView = null;
    routeReveal = claimScene(lv, { ...info, kind: fxKind(rw) }, () => { routeReveal = null; render(); });
    render();
  }

  /** Misiones: cuatro cadenas de cinco (usa tropas; gana en Aprendiz, Guardián y Maestro). Se ve la misión en curso. */
  function missionsPanel(): HTMLElement {
    const chains: { title: string; hint: string; list: Mission[] }[] = [
      { title: 'Usa tropas', hint: 'Despliega Guardianes en cualquier partida (las invocaciones no cuentan).', list: MISSIONS.filter((m) => m.type === 'deploy') },
      ...DIFFICULTIES.map((d) => ({ title: `Gana partidas · ${d.name}`, hint: `Victorias contra la IA en dificultad ${d.name}.`, list: MISSIONS.filter((m) => m.type === 'win' && m.difficulty === d.id) })),
    ];
    const ready = MISSIONS.filter((m) => missionStatus(economy, m) === 'ready').length;
    const goldIcon = rewardIcon({ type: 'gold', amount: 0 } as Parameters<typeof rewardIcon>[0]);
    const cards = chains.map((c, ci) => {
      const cur = c.list.find((m) => missionStatus(economy, m) !== 'claimed') ?? null;
      const done = c.list.filter((m) => missionStatus(economy, m) === 'claimed').length;
      const pips = h('span', { class: 'ms-pips', 'aria-label': `${done} de ${c.list.length} completadas` },
        ...c.list.map((m) => h('span', { class: `ms-pip ${missionStatus(economy, m)}${m === cur ? ' cur' : ''}` })));
      if (!cur) {
        return h('article', { class: 'ms-card done', style: `animation-delay:${ci * 60}ms` },
          h('header', {}, h('h3', {}, c.title), pips),
          h('p', { class: 'ms-goal' }, '¡Cadena completada!'));
      }
      const prog = missionProgress(economy, cur);
      const st = missionStatus(economy, cur);
      const goal = cur.type === 'deploy' ? `Usa ${cur.target} tropas` : `Gana ${cur.target} partidas`;
      return h('article', { class: `ms-card ${st}`, style: `animation-delay:${ci * 60}ms`, 'data-mission': cur.id },
        h('header', {}, h('h3', {}, c.title), pips),
        h('p', { class: 'ms-goal' }, goal, h('small', {}, ` · misión ${c.list.indexOf(cur) + 1} de ${c.list.length}`)),
        h('div', { class: 'ms-row' },
          h('div', { class: 'ms-prog' },
            h('div', { class: 'pg-bar' }, h('span', { style: `width:${(prog / cur.target) * 100}%` })),
            h('span', { class: 'pg-xp' }, `${prog} / ${cur.target}`)),
          h('span', { class: 'ms-reward' }, h('img', { src: goldIcon, alt: '' }), h('b', {}, cur.gold.toLocaleString('es-ES'))),
          st === 'ready'
            ? h('button', { class: 'btn-primary ms-claim', type: 'button', 'data-fx': 'gold', onclick: () => {
              const r = claimMission(economy, cur.id);
              if ('error' in r) { flash('Esa misión ya no se puede reclamar.'); render(); return; }
              setEconomy(r.economy);
              flash(`¡Misión cumplida! +${r.gold.toLocaleString('es-ES')} de oro.`);
              render();
            } }, 'Reclamar')
            : null),
        h('p', { class: 'm-muted small' }, c.hint));
    });
    return panel('Misiones',
      h('p', { class: 'm-muted' }, ready ? `Tienes ${ready} ${ready === 1 ? 'misión lista' : 'misiones listas'} para reclamar.` : 'Cumple misiones para ganar oro. Al reclamar una, aparece la siguiente de su cadena.'),
      h('div', { class: 'ms-list' }, ...cards));
  }

  function tabContent(): HTMLElement | null {
    if (tab === 'ruta') {
      return routeScreen({
        economy,
        onNav: (id) => {
          if (id === 'tienda') { flash('Próximamente.'); return; }
          go(id);
        },
        onSelect: (lv) => { routeView = lv; routeNote = undefined; render(); },
        onClaim: (lv) => claimLevel(lv),
        onTestXp: () => { setEconomy(addRouteXp(economy, Math.max(0, routeXpFor(routeUnlocked(economy) + 1) - economy.routeXp))); render(); },
      }, box(0, 214, IW, IH));
    }
    if (tab === 'ofrendas') {
      return sanct.render({
        content: opts.content, portraits: opts.portraits, economy,
        now: trustedNow,
        refresh: () => render(),
        onPlace: (kind, slot) => {
          const item = economy.offerings.find((o) => o.kind === kind);
          if (!item || slot < 0) return;
          const next = startOpening(economy, item.uid, slot, trustedNow());
          if (typeof next === 'string') { flash('Ese altar no está libre.'); return; }
          setEconomy(next);
          flash(`${OFFERINGS[kind].name} consagrada en el altar ${slot + 1}: se abrirá en ${fmtTime(next.slots[slot]!.endsAt - next.slots[slot]!.startedAt)}.`);
        },
        onClaim: (i) => {
          // Se calcula y guarda antes de la animación; reclamar otra vez la misma ranura ya no da nada.
          if (opening) return;
          const r = claimSlot(economy, i, trustedNow(), roster);
          if ('error' in r) { flash('Aún no ha terminado.'); return; }
          setEconomy(r.economy);
          pushHistory(r.opening, Date.now());
          opening = r.opening;
          openingSlot = i;
          sanct.selected = -1;
          render();
        },
        onTestGrant: () => {
          let e = economy;
          for (const k of OFFERING_ORDER) e = grantOffering(e, k, freshSeed());
          const got = e.offerings.length - economy.offerings.length;
          setEconomy(e);
          flash(got < OFFERING_ORDER.length ? `Almacén lleno: solo cabían ${got}.` : 'Has recibido una Ofrenda de cada tipo (pruebas).');
        },
        onTestFinish: () => {
          const now = trustedNow();
          setEconomy({ ...economy, slots: economy.slots.map((sl) => (sl ? { ...sl, startedAt: now - openingTime(sl.item.kind), endsAt: now } : sl)) });
          flash('Altares terminados (pruebas).');
        },
        onTestChallenges: () => {
          let e = economy;
          for (const g of roster) for (let lv = 2; lv <= 15; lv++) e = completeChallenge(e, g.id, lv);
          setEconomy(e);
          flash('Desafíos marcados como superados (pruebas).');
        },
      }, box(...PANEL));
    }
    if (tab === 'coleccion') {
      return collectionPanel(opts.content, opts.portraits, STARTER_DECK, box(...PANEL), (id) => { sheet = id; render(); });
    }
    if (tab === 'progresion') {
      const lvl = levelInfo(profile.xp);
      const pct = Math.round((lvl.into / lvl.needed) * 100);
      // Cabecera con el blasón del nivel y su barra; debajo, el camino de los próximos niveles.
      const hero = h('div', { class: 'pg-hero' },
        h('div', { class: 'pg-crest', 'aria-hidden': 'true' }, h('span', {}, String(lvl.level))),
        h('div', { class: 'pg-hero-text' },
          h('span', { class: 'pg-kicker' }, 'Guardafaros'),
          h('strong', {}, `Nivel ${lvl.level}`),
          h('div', { class: 'pg-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(lvl.needed), 'aria-valuenow': String(lvl.into) }, h('span', { style: `width:${pct}%` })),
          h('span', { class: 'pg-xp' }, `${lvl.into} / ${lvl.needed} PX · faltan ${lvl.needed - lvl.into}`)));
      const path = h('ol', { class: 'pg-path' }, ...Array.from({ length: 4 }, (_, i) => lvl.level + 1 + i).map((n, i) =>
        h('li', { style: `--i:${i}` }, h('span', { class: 'pg-node' }, String(n)), h('span', { class: 'pg-need' }, `${xpForLevel(n - 1)} PX`))));
      return panel('Progresión de Guardafaros',
        hero,
        h('p', { class: 'm-muted' }, 'Ganas experiencia en cada Vigilia: 50 por victoria, 30 por empate, 20 por derrota y 10 por cada faro que apagues. Cada nivel cuesta el doble que el anterior.'),
        path,
        h('dl', { class: 'm-stats' },
          h('div', {}, h('dt', {}, 'Partidas'), h('dd', {}, String(profile.matches))),
          h('div', {}, h('dt', {}, 'Victorias'), h('dd', {}, String(profile.wins))),
          h('div', {}, h('dt', {}, 'Derrotas'), h('dd', {}, String(profile.losses))),
          h('div', {}, h('dt', {}, 'Faros apagados'), h('dd', {}, String(profile.faros))),
        ),
        h('p', { class: 'm-muted' }, 'Las recompensas por nivel (aspectos, títulos y marcos) llegarán con el Pase de Velaria. Nunca darán ventaja en combate.'),
      );
    }
    if (tab === 'misiones') return missionsPanel();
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
          h('div', { class: 'm-news' },
            h('h3', { class: 'm-news-h' }, 'Combate'),
            h('ul', {}, h('li', {}, 'Seis Guardianes: Kaelo y Pira (Ámbar), Nerea y Brontar (Cobalto), Ombú (Jade) y Vey (Ceniza).'), h('li', {}, 'Duelo contra la IA en tres dificultades; el Maestro ha entrenado jugando miles de partidas.'), h('li', {}, 'Pira: alcance de 4 casillas; su bola de fuego golpea de lleno al objetivo y quema con un 20 % al resto de su círculo.'), h('li', {}, 'Faros más resistentes: laterales 2.160 de vida y Gran Faro 3.640.')),
            h('h3', { class: 'm-news-h' }, 'Arenas y eventos'),
            h('ul', {}, h('li', {}, 'Cinco arenas HD-2D con clima vivo, cada una con su evento: Terremoto (Ámbar), Raíces (Jade), Congelación (Cobalto), Niebla tóxica (Ceniza) y el Aliento del Dragón Ancestral en la nueva arena NIDO.')),
            h('h3', { class: 'm-news-h' }, 'Progresión'),
            h('ul', {}, h('li', {}, 'Oro en cada partida: de 20 a 40 al ganar y de 5 a 10 al perder, según lo bien que juegues (daño recibido, rapidez y daño hecho).'), h('li', {}, 'Primeros desafíos de los Guardianes: úsalo 30 veces para subir al nivel 2 (400 de oro) y 60 veces para el nivel 3 (1.000 de oro).'), h('li', {}, 'Nivel de Guardafaros: la mitad de experiencia por partida y cada nivel cuesta el doble que el anterior.'), h('li', {}, 'Ruta de Velaria: diez hitos con oro, fragmentos y Ofrendas.'), h('li', {}, 'Misiones: usa tropas (100 a 500) y gana partidas en cada dificultad (5 a 25), con oro de premio.'), h('li', {}, 'Cada victoria da una Ofrenda. Con el almacén lleno, eliges su oro o cambiarla por una de las tuyas.')),
            h('h3', { class: 'm-news-h' }, 'Santuario de las Ofrendas'),
            h('ul', {}, h('li', {}, 'Tres altares para abrir Ofrendas a la vez, almacén de 10, historial y probabilidades.'), h('li', {}, 'Aperturas animadas propias de cada Ofrenda: Ámbar, Cobalto, Jade, Ceniza, Primordial y Celestial.')),
            h('h3', { class: 'm-news-h' }, 'Interfaz'),
            h('ul', {}, h('li', {}, 'Nuevo aspecto unificado en menús, combate y resultados.'), h('li', {}, 'Controles adaptados: en móvil la tropa cae por encima del dedo y vibra; en PC, teclas 1–4 o Q, W, E, R, rueda del ratón y clic derecho para cancelar.'), h('li', {}, 'En pantallas apaisadas (PC o móvil girado) la mano de cartas pasa al lado del campo.')),
            h('h3', { class: 'm-news-h' }, 'Próximamente'),
            h('ul', {}, h('li', {}, 'Más desafíos de Guardianes, misiones, Arena clasificatoria en línea, pase cosmético y 14 Guardianes más.')),
          ),
          h('div', { class: 'm-actions' }, h('button', { class: 'btn-primary', type: 'button', onclick: () => { modal = null; render(); } }, 'Entendido')),
        ));
    }
    return null;
  }

  /** Última pestaña ya mostrada (para animar la entrada solo al cambiar). */
  let enteredTab: Tab | null = null;
  function render(): void {
    const lvl = levelInfo(profile.xp);
    const unseen = profile.seenVersion !== GAME_VERSION;
    const nodes: HTMLElement[] = [
      // Perfil.
      h('button', { class: 'm-profile', 'data-fx': 'magic', style: box(108, 14, 340, 92), type: 'button', 'aria-label': 'Ajustes del perfil', onclick: () => { modal = 'ajustes'; render(); } },
        h('span', { class: 'm-name' }, profile.name),
        h('span', { class: 'm-level' }, h('span', { class: 'm-gold' }, `Nv. ${lvl.level}`),
          h('span', { class: 'm-bar' }, h('span', { class: 'm-bar-fill', style: `width:${(lvl.into / lvl.needed) * 100}%` })))),
      // Estadísticas reales en las fichas superiores.
      chip(508, 562, String(profile.wins), 'Victorias'),
      chip(708, 792, String(profile.faros), 'Faros apagados'),
      chip(936, 1012, String(profile.matches), 'Partidas jugadas'),
      // Buzón (novedades) y ajustes.
      hotspot(box(20, 118, 96, 186), 'Novedades de la versión', () => {
        modal = 'novedades';
        profile = { ...profile, seenVersion: GAME_VERSION };
        opts.onProfile(profile);
        render();
      }, 'm-mail', 'letter'),
      hotspot(box(990, 114, 1066, 182), 'Ajustes', () => { modal = 'ajustes'; render(); }, 'm-gear', 'gear'),
    ];
    if (unseen) nodes.push(h('span', { class: 'm-badge', style: box(70, 108, 102, 140), 'aria-hidden': 'true' }, '!'));

    if (tab === 'inicio') nodes.push(...home());
    else {
      if (tab !== 'ruta') nodes.push(h('div', { class: 'm-veil', style: box(NAV[0].x0, NAV_Y0, NAV[0].x1, NAV_Y1) }));
      const content = tabContent();
      if (content) {
        // La entrada animada solo al cambiar de pestaña: los redibujados (avisos, selecciones) no la repiten.
        if (tab === enteredTab) content.classList.add('no-enter');
        nodes.push(content);
      }
    }
    enteredTab = tab;

    // La Ruta trae su propia barra lateral de seis apartados.
    for (const n of tab === 'ruta' ? [] : NAV) {
      const label = { inicio: 'Inicio', coleccion: 'Colección', progresion: 'Progresión', misiones: 'Misiones', tienda: 'Tienda', ofrendas: 'Ofrendas', ruta: 'Ruta de Velaria' }[n.id];
      const btn = h('button', { class: 'm-tab' + (tab === n.id && n.id !== 'inicio' ? ' on' : ''), 'data-fx': n.ready ? 'tab' : 'locked', style: box(n.x0, NAV_Y0, n.x1, NAV_Y1), type: 'button',
        'aria-label': n.ready ? label : `${label} (próximamente)`, 'aria-current': tab === n.id ? 'page' : undefined, onclick: () => go(n.id) });
      if (!n.ready) btn.append(h('span', { class: 'm-tag' }, 'Pronto'));
      const readyMissions = n.id === 'misiones' ? MISSIONS.filter((m) => missionStatus(economy, m) === 'ready').length : 0;
      if (readyMissions) btn.append(h('span', { class: 'm-count', 'aria-label': `${readyMissions} para reclamar` }, String(readyMissions)));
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
    if (tab !== 'inicio' && tab !== 'ruta' && !(tab === 'coleccion' && sheet)) {
      nodes.push(closeButton('Cerrar y volver a Inicio', () => go('inicio'), 'm-close-panel', box(PANEL[2] - 80, PANEL[1] + 14, PANEL[2] - 14, PANEL[1] + 80)));
    }
    if (tab === 'ruta' && routeView !== null) {
      const lv = routeView;
      nodes.push(routeNodeSheet(lv, economy, () => claimLevel(lv), () => { routeView = null; render(); }, routeNote));
    }
    if (tab === 'ruta' && routeReveal) nodes.push(routeReveal);
    if (opening) {
      nodes.push(openingOverlay(opening, openingSlot, opts.content, opts.portraits, () => {
        opening = null;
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

  // Temporizadores de las ranuras: se actualizan cada segundo; al terminar uno, se redibuja (aparece "Reclamar").
  const timer = window.setInterval(() => {
    if (!root.isConnected) { window.clearInterval(timer); return; }
    if (tab !== 'ofrendas' || opening) return;
    const finished = sanct.tick(content, economy, trustedNow());
    if (finished) render();
  }, 1000);

  // Escape cierra lo que esté abierto (ventana, ficha o pestaña), mientras el menú siga en pantalla.
  const onKey = (ev: KeyboardEvent) => {
    if (!root.isConnected) {
      document.removeEventListener('keydown', onKey);
      return;
    }
    if (ev.key !== 'Escape') return;
    if (opening || routeReveal) return;
    if (modal) modal = null;
    else if (routeView !== null) routeView = null;
    else if (tab === 'ofrendas' && sanct.picking !== null) sanct.picking = null;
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
    h('span', { class: 'm-torch', style: box(55, 860, 190, 1010) }),
    h('span', { class: 'm-torch', style: box(895, 860, 1030, 1010) }),
    h('span', { class: 'm-twinkle', style: box(505, 70, 585, 150) }),
    h('span', { class: 'm-portal', style: box(455, 225, 630, 345) }),
    h('span', { class: 'm-shine', style: box(336, 904, 750, 1072) }),
    h('span', { class: 'm-gem', style: box(512, 1024, 572, 1084) }),
    h('span', { class: 'm-chest-glow', style: box(605, 745, 765, 870) }),
    h('span', { class: 'm-waterfall', style: box(285, 340, 370, 540) }),
    h('span', { class: 'm-waterfall', style: box(440, 410, 515, 545) }),
    h('span', { class: 'm-waterfall', style: box(615, 410, 650, 520) }),
    h('span', { class: 'm-pond', style: box(270, 540, 720, 600) }),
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
