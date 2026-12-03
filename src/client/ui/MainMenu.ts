/**
 * Menú principal. La base es la maqueta aprobada (assets/ui/menu-base.webp, generada desde
 * docs/referencias/menu-inicio.webp con tools/clean-menu.py). Encima van, en sus coordenadas exactas,
 * las zonas pulsables y los datos reales del juego. Lo que aún no existe se marca como "Próximamente".
 */
import type { Difficulty, GameContent } from '../../sim';
import { GUARDIANS, STARTER_DECK } from '../../data/decks';
import { BIOMES, BIOME_ORDER, type BiomeId } from '../ambient/biomes';
import type { MapChoice } from '../App';
import { GAME_VERSION, levelInfo, nameChangeFree, renameProfile, type Profile } from '../meta/profile';
import { FLAME_NAMES } from '../render/characterArt';
import type { Portraits } from '../render/portraits';
import baseUrl from '../assets/ui/menu-base.webp';
import { h } from './dom';
import { collectionPanel, guardianSheet } from './Collection';
import { Sanctuary, openingOverlay, pushHistory } from './sanctuary/Sanctuary';
import { openingTime } from '../../economy/config';
import { claimScene, fxKind, rewardIcon, routeNodeSheet, routeScreen } from './Route';
import { OFFERING_ORDER } from '../../economy/config';
import { addRouteXp, buyDiamondPack, buyGold, buyOffering, finishSlotWithDiamonds, speedUpCost, spendDiamonds, claimMission, claimRoute, missionStatus, claimSlot, routeUnlocked, completeChallenge, grantOffering, startOpening, upgradeGuardian, useRelic, type OpeningRecord } from '../../economy/economy';
import { DIAMOND_PACKS, GOLD_PACKS, MISSIONS, NAME_CHANGE, OFFERINGS, OFFERING_DIAMOND_PRICE, ROUTE_REWARDS, routeXpFor, type OfferingKind } from '../../economy/config';
import { freshSeed, loadEconomy, resetEconomy, rosterOf, saveEconomy } from '../meta/economy';
import { trustedNow } from '../meta/clock';
import { fmt, fmtTime } from './format';
import { animateOut } from './kit';
import goldIconUrl from '../assets/offerings/icono-oro.webp';
import { DIAMOND_URL } from './diamond';
import { offeringUrl } from './sanctuary/offering';
import { buyConfirm, duelModal, missionsScreen, newsLetter, profileModal, progressionScreen, settingsModal, shopScreen, wingGuardian, wingStatus } from './screens';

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
type Modal = 'duelo' | 'ajustes' | 'novedades' | 'perfil' | 'compra' | null;

const NAV: { id: Tab; x0: number; x1: number; ready: boolean }[] = [
  { id: 'inicio', x0: 14, x1: 216, ready: true },
  { id: 'coleccion', x0: 222, x1: 429, ready: true },
  { id: 'progresion', x0: 435, x1: 646, ready: true },
  { id: 'misiones', x0: 652, x1: 866, ready: true },
  { id: 'tienda', x0: 872, x1: 1076, ready: true },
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
  /** Perfil: editando el nombre. Tienda: compra pendiente de confirmar. */
  let renaming = false;
  let buying: { pack: string } | { offering: OfferingKind } | { gold: string } | { speedup: number } | null = null;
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
  // Cada menú comprueba su PROPIO marco: el contenedor raíz sigue en la página aunque el menú se haya sustituido
  // (antes, cada vuelta de una partida dejaba vivos el temporizador y los oyentes del menú anterior).
  const onStorage = (ev: StorageEvent) => {
    if (!frame.isConnected) return window.removeEventListener('storage', onStorage);
    if (ev.key === 'velaria.economy' && !opening) {
      economy = loadEconomy();
      render();
    }
  };
  window.addEventListener('storage', onStorage);
  // Al cambiar el tamaño de la ventana se recolocan las alas laterales (PC).
  let resizeT = 0;
  const onResize = () => {
    if (!frame.isConnected) return window.removeEventListener('resize', onResize);
    window.clearTimeout(resizeT);
    resizeT = window.setTimeout(() => render(), 160);
  };
  window.addEventListener('resize', onResize);

  const frame = h('div', { class: 'menu-frame', style: `background-image:url(${baseUrl})` });
  const content = h('div', { class: 'm-content' });
  const fxLayer = h('div', { class: 'm-fx', 'aria-hidden': 'true' });
  frame.append(ambientLayer(), content, fxLayer);
  // Fondo del mundo (la arena elegida, desenfocada y en penumbra) y, en pantallas anchas, alas laterales.
  const backdrop = h('div', { class: 'vx-backdrop', 'aria-hidden': 'true' }, h('span', { class: 'vx-backdrop-art' }), h('span', { class: 'vx-backdrop-motes' }));
  const wingL = h('div', { class: 'vx-wing-slot left' });
  const wingR = h('div', { class: 'vx-wing-slot right' });
  // PC: las pestañas con "salón" se muestran a lo ancho de la pantalla, fuera del marco vertical de la maqueta.
  const wideLayer = h('div', { class: 'vx-wide-layer' });
  root.replaceChildren(h('main', { class: 'menu vx-shell' }, backdrop, wingL, frame, wingR, wideLayer));
  const WIDE_TABS: Tab[] = ['progresion', 'misiones', 'tienda'];
  const isWide = () => window.matchMedia('(min-width: 1100px) and (min-aspect-ratio: 5/4)').matches;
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
  /** Cifra real sobre una ficha pintada de la maqueta, con rótulo al pasar el ratón (o al mantener pulsado). */
  function chip(x0: number, x1: number, value: string, label: string, onClick?: () => void): HTMLElement {
    // La zona sensible cubre también el icono pintado (a la izquierda de la cifra).
    const el = h(onClick ? 'button' : 'div', { class: 'm-chip vx-tip-host', 'data-fx': 'coin', 'data-tip': label, style: box(x0 - 74, 20, x1, 86), 'aria-label': `${label}: ${value}`, tabindex: onClick ? undefined : '0', type: onClick ? 'button' : undefined, onclick: onClick },
      h('span', { class: 'm-chip-value' }, value));
    return el;
  }

  function hotspot(coords: string, label: string, onClick: () => void, cls = '', fx = 'spark'): HTMLButtonElement {
    // Pequeño retraso para que se vea la animación del clic antes de cambiar de pantalla.
    return h('button', { class: `m-hot ${cls}`, 'data-fx': fx, style: coords, type: 'button', 'aria-label': label, onclick: () => window.setTimeout(onClick, 140) });
  }

  function home(): HTMLElement[] {
    const map = BIOMES[currentMap()];
    const nodes: HTMLElement[] = [];

    // Banner: arena seleccionada, con su imagen real.
    const banner = h('button', { class: 'm-banner', 'data-fx': 'magic', style: box(127, 622, 956, 736), type: 'button', 'aria-label': `Arena: ${map.name}. Pulsa para cambiar.`,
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
      h('span', { class: 'm-pass-slot', style: 'left:27.3%;top:44%;right:4%;bottom:12%' },
      // Progreso real de la Ruta (independiente del nivel de cuenta).
      h('span', { class: 'm-pass-row' }, h('span', { class: 'm-gold' }, routeDone >= ROUTE_REWARDS.length ? 'Completada' : `Nv. ${routeDone + 1}`),
        h('span', { class: routeReady > routeDone ? 'm-pass-ready' : '' }, routeReady > routeDone ? '¡Lista!' : `${routeInto} / ${routeNeed} PX`)),
      h('span', { class: 'm-bar' }, h('span', { class: 'm-bar-fill', style: `width:${(routeDone / ROUTE_REWARDS.length) * 100}%` })),
    )));

    // Cofre de la maqueta = inventario de Ofrendas.
    const owned = economy.offerings.length;
    nodes.push(h('button', { class: 'm-card m-chest', 'data-fx': 'chest', type: 'button', 'aria-label': `Ofrendas: tienes ${owned}`, onclick: () => go('ofrendas'), style: box(578, 758, 994, 866) },
      h('span', { class: 'm-chest-row', style: 'left:63%;top:49%;width:28%;height:38%' }, h('span', {}, owned ? `${owned} / 10` : 'Ninguna')),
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
        onSpeedUp: (i) => { buying = { speedup: i }; modal = 'compra'; render(); },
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
    if (tab === 'progresion') return progressionScreen(profile, box(...PANEL));
    if (tab === 'misiones') {
      return missionsScreen(economy, DIFFICULTIES, box(...PANEL), (m) => {
        const r = claimMission(economy, m.id);
        if ('error' in r) { flash('Esa misión ya no se puede reclamar.'); return; }
        setEconomy(r.economy);
        flash(`¡Misión cumplida! +${fmt(r.gold)} de oro.`);
      });
    }
    if (tab === 'tienda') {
      return shopScreen({ economy, style: box(...PANEL), goldIcon: goldIconUrl,
        onGold: (id) => { buying = { gold: id }; modal = 'compra'; render(); },
        onPack: (id) => { buying = { pack: id }; modal = 'compra'; render(); },
        onOffering: (kind) => { buying = { offering: kind }; modal = 'compra'; render(); } });
    }
    return null;
  }

  const closeModal = () => animateOut(content.querySelector('.m-modal'), () => { modal = null; render(); });

  function modalContent(): HTMLElement | null {
    if (modal === 'duelo') {
      return duelModal({
        difficulties: DIFFICULTIES, difficulty, mapIndex,
        onDifficulty: (d) => { difficulty = d; savePrefs(); render(); },
        onMap: (i) => { mapIndex = i; savePrefs(); render(); },
        onStart: () => opts.onPlay(difficulty, currentMap()),
        onBack: closeModal,
      });
    }
    if (modal === 'ajustes') {
      return settingsModal({
        effectsOn: !opts.effectsReduced,
        onEffects: (on) => opts.onEffects(!on),
        onReset: () => { profile = opts.onReset(); economy = resetEconomy(); modal = null; render(); },
        onClose: closeModal,
        onProfile: () => { modal = 'perfil'; renaming = false; render(); },
      });
    }
    if (modal === 'perfil') {
      return profileModal({ profile, economy, content: opts.content, portraits: opts.portraits, deck: GUARDIANS, now: trustedNow(), editing: renaming,
        onEdit: (on) => { renaming = on; render(); },
        onRename: (name) => {
          const now = trustedNow();
          if (!nameChangeFree(profile, now)) {
            const paid = spendDiamonds(economy, NAME_CHANGE.diamonds);
            if (!paid) { flash(`Necesitas ${NAME_CHANGE.diamonds} diamantes para cambiar el nombre antes de 6 meses.`); return; }
            setEconomy(paid);
          }
          profile = renameProfile(profile, name, now);
          opts.onProfile(profile);
          renaming = false;
          flash(`Ahora te llamas ${profile.name}.`);
        },
        onClose: () => { renaming = false; closeModal(); } });
    }
    if (modal === 'compra' && buying) {
      const b = buying;
      const pack = 'pack' in b ? DIAMOND_PACKS.find((x) => x.id === b.pack) : undefined;
      const kind = 'offering' in b ? b.offering : undefined;
      const done = () => { buying = null; modal = null; render(); };
      if (pack) {
        return buyConfirm({ title: `${fmt(pack.diamonds)} diamantes`, detail: 'Pack de diamantes', test: true, img: DIAMOND_URL,
          price: pack.priceEur.toLocaleString('es-ES', { style: 'currency', currency: 'EUR' }), onCancel: done,
          onOk: () => { const next = buyDiamondPack(economy, pack.id); if (next) setEconomy(next); done(); flash(`+${fmt(pack.diamonds)} diamantes (compra de prueba).`); } });
      }
      if ('gold' in b) {
        const g = GOLD_PACKS.find((x) => x.id === b.gold);
        if (g) {
          return buyConfirm({ title: `${fmt(g.gold)} de oro`, detail: 'Se suma a tu oro', test: false, img: goldIconUrl,
            price: `${fmt(g.diamonds)} diamantes`, onCancel: done,
            onOk: () => {
              const r = buyGold(economy, g.id);
              if (r === 'no_diamonds' || !r) { done(); flash('No tienes diamantes suficientes.'); return; }
              setEconomy(r); done(); flash(`+${fmt(g.gold)} de oro.`);
            } });
        }
      }
      if ('speedup' in b) {
        const slot = b.speedup;
        const sl = economy.slots[slot];
        const left = sl ? Math.max(0, sl.endsAt - trustedNow()) : 0;
        if (sl && left > 0) {
          const cost = speedUpCost(left);
          return buyConfirm({ title: `Abrir ya: ${OFFERINGS[sl.item.kind].name}`, detail: `Altar ${slot + 1} · faltan ${fmtTime(left)} · 10 diamantes por hora`, test: false, img: offeringUrl(sl.item.kind),
            price: `${cost} ${cost === 1 ? 'diamante' : 'diamantes'}`, onCancel: done,
            onOk: () => {
              const r = finishSlotWithDiamonds(economy, slot, trustedNow());
              if (r === 'no_diamonds') { done(); flash('No tienes diamantes suficientes.'); return; }
              if (r === 'not_busy') { done(); return; }
              setEconomy(r); done(); flash('Altar terminado: ya puedes reclamar la Ofrenda.');
            } });
        }
      }
      if (kind) {
        return buyConfirm({ title: OFFERINGS[kind].name, detail: 'Se guarda en tu almacén de Ofrendas', test: false, img: offeringUrl(kind),
          price: `${OFFERING_DIAMOND_PRICE[kind]} diamantes`, onCancel: done,
          onOk: () => {
            const r = buyOffering(economy, kind, freshSeed());
            if (r === 'no_diamonds') { done(); flash('No tienes diamantes suficientes.'); return; }
            if (r === 'storage_full') { done(); flash('Tu almacén de Ofrendas está lleno (10). Abre alguna para hacer sitio.'); return; }
            setEconomy(r);
            done();
            flash(`${OFFERINGS[kind].name} guardada en tu almacén.`);
          } });
      }
    }
    if (modal === 'novedades') {
      return newsLetter(GAME_VERSION, [
        { title: 'Combate', ico: 'swords', items: [
          'Seis Guardianes: Kaelo y Pira (Ámbar), Nerea y Brontar (Cobalto), Ombú (Jade) y Vey (Ceniza).',
          'Duelo contra la IA en tres dificultades; el Maestro ha entrenado jugando miles de partidas.',
          'Brontar, al caer, congela a las tropas enemigas cercanas: se mueven y atacan un 50 % más lento durante 3,5 s.',
          'Pira: alcance de 4 casillas; su bola de fuego golpea de lleno al objetivo y quema con un 20 % al resto de su círculo.',
          'Los Retoños de Ombú pegan un 10 % más y Vey es un 10 % más rápida.',
          'Faros más resistentes: laterales 2.160 de vida y Gran Faro 3.640.'] },
        { title: 'Arenas y eventos', ico: 'map', items: [
          'Cinco arenas HD-2D con clima vivo, cada una con su evento: Terremoto (Ámbar), Raíces (Jade), Congelación (Cobalto), Niebla tóxica (Ceniza) y el Aliento del Dragón Ancestral en la nueva arena NIDO.'] },
        { title: 'Progresión', ico: 'tree', items: [
          'Oro en cada partida: de 20 a 40 al ganar y de 5 a 10 al perder, según lo bien que juegues.',
          'Cada victoria da una Ofrenda. Con el almacén lleno, eliges su oro o cambiarla por una de las tuyas.',
          'Misiones: usa tropas (100 a 500) y gana partidas en cada dificultad (5 a 25), con oro de premio.',
          'Desafíos de los Guardianes: úsalo 30 veces para el nivel 2 (400 de oro) y 60 para el nivel 3 (1.000 de oro).',
          'Ruta de Velaria: diez hitos con oro, fragmentos y Ofrendas.'] },
        { title: 'Tienda, diamantes y trofeos', ico: 'shop', items: [
          'Bazar de Velaria: packs de diamantes (120, 420 y 1.050) y Ofrendas a cambio de diamantes. En esta versión de prueba las compras no cobran nada.',
          'Las Ofrendas también pueden dar diamantes: las elementales a veces 1 o 2, la Primordial 3 o 4 y la Celestial 11 o 12.',
          'Trofeos: entre 20 y 30 por victoria y se pierden entre 15 y 25 por derrota, según lo bien que juegues.',
          'Nombre: un cambio gratis cada 6 meses; antes, cuesta 60 diamantes.'] },
        { title: 'Santuario de las Ofrendas', ico: 'gem', items: [
          'Tres altares para abrir Ofrendas a la vez, almacén de 10, historial y probabilidades.',
          'Aperturas animadas propias de cada Ofrenda: Ámbar, Cobalto, Jade, Ceniza, Primordial y Celestial.'] },
        { title: 'Interfaz', ico: 'palette', items: [
          'Nueva identidad visual: marcos de oro con filigrana, rótulos grabados, pergaminos y sellos de lacre.',
          'Perfil del Guardafaros con estadísticas, Misiones en un tablón de avisos y el Bazar de Velaria.',
          'En PC, el menú se rodea de la arena elegida y muestra a tu Guardián destacado y el resumen de tu Vigilia.'] },
        { title: 'Próximamente', ico: 'hourglass', items: ['Más desafíos de Guardianes, Arena clasificatoria en línea, cosméticos, pase de temporada y 14 Guardianes más.'] },
      ], closeModal);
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
      h('button', { class: 'm-profile', 'data-fx': 'magic', style: box(108, 14, 340, 92), type: 'button', 'aria-label': 'Perfil del Guardafaros', onclick: () => { modal = 'perfil'; render(); } },
        h('span', { class: 'm-name' }, profile.name),
        h('span', { class: 'm-level' }, h('span', { class: 'm-gold' }, `Nv. ${lvl.level}`),
          h('span', { class: 'm-bar' }, h('span', { class: 'm-bar-fill', style: `width:${(lvl.into / lvl.needed) * 100}%` })))),
      // Estadísticas reales en las fichas superiores.
      chip(508, 562, fmt(profile.trophies), 'Trofeos'),
      chip(708, 792, fmt(economy.diamonds), 'Diamantes', () => go('tienda')),
      chip(936, 1012, fmt(profile.wins), 'Victorias'),
      // Oro: ficha propia (la maqueta no la trae pintada), bajo las espadas y junto al engranaje.
      h('button', { class: 'm-gold-chip vx-tip-host', type: 'button', 'data-fx': 'coin', 'data-tip': 'Oro', style: box(800, 126, 972, 180),
        'aria-label': `Oro: ${fmt(economy.gold)}`, onclick: () => go('tienda') },
        h('img', { class: 'm-gold-ico', src: goldIconUrl, alt: '' }), h('span', { class: 'm-chip-value' }, fmt(economy.gold))),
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

    const wideNow = isWide() && WIDE_TABS.includes(tab);
    let wideContent: HTMLElement | null = null;
    if (tab === 'inicio') nodes.push(...home());
    else {
      if (tab !== 'ruta') nodes.push(h('div', { class: 'm-veil', style: box(NAV[0].x0, NAV_Y0, NAV[0].x1, NAV_Y1) }));
      const content = tabContent();
      if (content) {
        // La entrada animada solo al cambiar de pestaña: los redibujados (avisos, selecciones) no la repiten.
        if (tab === enteredTab) content.classList.add('no-enter');
        if (wideNow) wideContent = content;
        else nodes.push(content);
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
    if (tab !== 'inicio' && tab !== 'ruta' && !(tab === 'coleccion' && sheet) && !wideNow) {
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
    if (m) m.querySelector('.m-modal-box')?.append(closeButton('Cerrar', closeModal, 'm-close-modal'));
    // Los avisos no se dibujan encima de una apertura o de la escena de la Ruta (taparían sus botones).
    const noteEl = note && !opening && !routeReveal ? h('div', { class: 'm-note', role: 'status' }, note) : null;
    if (wideContent) {
      wideContent.removeAttribute('style');
      const strip = h('nav', { class: 'vx-wide-tabs', 'aria-label': 'Secciones' }, ...NAV.map((n) => {
        const label = { inicio: 'Inicio', coleccion: 'Colección', progresion: 'Progresión', misiones: 'Misiones', tienda: 'Tienda', ofrendas: 'Ofrendas', ruta: 'Ruta' }[n.id];
        return h('button', { class: 'vx-wide-tab' + (tab === n.id ? ' on' : ''), type: 'button', 'data-fx': 'tab', 'aria-current': tab === n.id ? 'page' : undefined, onclick: () => go(n.id) }, label);
      }));
      const box2 = h('div', { class: 'vx-wide' }, strip, wideContent, closeButton('Cerrar y volver a Inicio', () => go('inicio'), 'm-close-panel vx-wide-close'));
      if (m) box2.append(m);
      if (noteEl) box2.append(noteEl);
      wideLayer.replaceChildren(box2);
      // La rueda desplaza la ventana aunque el ratón esté sobre las pestañas de arriba o los márgenes.
      wideLayer.onwheel = (ev) => {
        const pn = wideContent;
        if (!pn || pn.contains(ev.target as Node) || (ev.target as Element).closest('.m-modal')) return;
        pn.scrollTop += ev.deltaY;
      };
      wideLayer.classList.add('on');
    } else {
      if (m) nodes.push(m);
      if (noteEl) nodes.push(noteEl);
      wideLayer.replaceChildren();
      wideLayer.classList.remove('on');
    }
    content.replaceChildren(...nodes);
    // Fondo del mundo con la arena elegida y, en pantallas anchas, alas con datos reales.
    backdrop.style.setProperty('--scene', `url(${BIOMES[currentMap()].image})`);
    if (window.matchMedia('(min-width: 1100px) and (min-aspect-ratio: 5/4)').matches) {
      wingL.replaceChildren(wingGuardian({ content: opts.content, portraits: opts.portraits, deck: GUARDIANS, economy,
        onOpen: (id) => { tab = 'coleccion'; sheet = id; modal = null; render(); } }));
      wingR.replaceChildren(wingStatus({ economy, now: trustedNow(), onGo: (t) => go(t) }));
    } else {
      wingL.replaceChildren();
      wingR.replaceChildren();
    }
  }

  // Temporizadores de las ranuras: se actualizan cada segundo; al terminar uno, se redibuja (aparece "Reclamar").
  const timer = window.setInterval(() => {
    if (!frame.isConnected) { window.clearInterval(timer); return; }
    if (tab !== 'ofrendas' || opening) return;
    const finished = sanct.tick(content, economy, trustedNow());
    if (finished) render();
  }, 1000);

  // Escape cierra lo que esté abierto (ventana, ficha o pestaña), mientras el menú siga en pantalla.
  const onKey = (ev: KeyboardEvent) => {
    if (!frame.isConnected) {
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
