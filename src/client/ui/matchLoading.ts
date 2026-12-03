/**
 * Pantalla "Buscando partida" (referencia del usuario: docs/referencias/carga/pantalla-de-carga.webp).
 *
 * Composición: logotipo, cinta "Buscando partida", dos perfiles enfrentados con VS, tres cartas bajo cada perfil, la
 * arena real de la partida en el centro, barra de carga de 0 a 100 % y un consejo. La disposición cambia con el
 * espacio disponible (matchLoading.css): PC/portátil (referencia tal cual), tablet y móvil vertical.
 *
 * Carga: la barra dura unos 5 s y está atada a la preparación REAL de la partida: no pasa del 95 % hasta que la
 * partida está lista y nunca deja entrar antes. Lo visual (el ritmo de 5 s) y lo real (`ready()`) van separados.
 */
import type { Flame, GameContent } from '../../sim';
import type { Biome } from '../ambient/biomes';
import { FLAME_NAMES } from '../render/characterArt';
import type { Portraits } from '../render/portraits';
import { artFor, FLAME_ICON } from './Collection';
import { h } from './dom';
import landscapeUrl from '../assets/ui/paisaje-hd.webp';
import colLUrl from '../assets/ui/columna-izq-hd.webp';
import colRUrl from '../assets/ui/columna-der-hd.webp';

/** Diez consejos sobre mecánicas que existen de verdad en el juego. */
export const LOADING_TIPS = [
  'La Lumbre se recarga sola; en el Crepúsculo, el último minuto, se recarga al doble de rápido.',
  'Si nadie gana al acabar el tiempo llega la Noche Cerrada: el primer faro que caiga decide la partida.',
  'Cuando te apagan un Farol recibes 2 de Lumbre de Rescoldo: aprovéchalos para contraatacar.',
  'Brontar solo golpea estructuras. Al caer, congela a las tropas enemigas cercanas durante 3,5 s.',
  'Vey es invisible hasta su primer golpe y salta sobre el tirador o apoyo enemigo más cercano.',
  'Ombú libera un Retoño cada 7,5 s y tres más al caer: los Retoños distraen a las defensas.',
  'Pira golpea de lleno a su objetivo y quema con un 20 % del daño a todo su círculo.',
  'Kaelo hace un 15 % más de daño en cada golpe seguido al mismo objetivo, hasta un 45 %.',
  'Cada territorio tiene su evento. La Congelación no afecta a Cobalto, la Niebla a Ceniza y las Raíces a Jade.',
  'En Nido, el Aliento del Dragón castiga más a Jade (8 % de la vida) y menos a Ámbar (1 %).',
] as const;

let lastTip = -1;
/** Consejo al azar, sin repetir el de la pantalla anterior. */
export function pickTip(): string {
  let i = Math.floor(Math.random() * LOADING_TIPS.length);
  if (i === lastTip) i = (i + 1) % LOADING_TIPS.length;
  lastTip = i;
  return LOADING_TIPS[i];
}

/** Nombres de rivales de la IA (propios del mundo de Velaria; nunca "Bot" ni "IA"). */
export const RIVAL_NAMES = [
  'Aldric', 'Sela', 'Torvin', 'Maelis', 'Corwen', 'Ilsa', 'Brenna', 'Dorian', 'Ysolde', 'Garrick', 'Liora', 'Bastian',
  'Odessa', 'Tamsin', 'Rhys', 'Elowen', 'Cassian', 'Mireya', 'Lucan', 'Wren',
] as const;

export interface LoadingSide {
  name: string;
  level: number;
  /** Progreso dentro del nivel (0–1), si se conoce. */
  frac?: number;
  /** Guardián cuyo retrato hace de avatar. */
  avatar: string;
  /** Exactamente tres Guardianes (ids). Si aún no se conocen, null (se rellenan con `setCards`). */
  cards: string[] | null;
}

export interface LoadingView {
  el: HTMLElement;
  setCards(side: 0 | 1, ids: string[]): void;
  /** La partida está preparada: la barra puede terminar. */
  ready(): void;
}

const flameBadge = (flame: Flame): HTMLElement => {
  const b = h('span', { class: `ld2-badge f-${flame}`, title: FLAME_NAMES[flame] });
  b.innerHTML = FLAME_ICON[flame];
  return b;
};

function profile(side: LoadingSide, content: GameContent, portraits: Portraits, right: boolean): HTMLElement {
  const flame = content.characters[side.avatar]?.flame ?? 'amber';
  return h('div', { class: `ld2-player ${right ? 'right' : 'left'} f-${flame}` },
    h('span', { class: 'ld2-avatar', style: `background-image:url(${artFor(side.avatar, portraits)})` }),
    h('div', { class: 'ld2-pinfo' },
      h('b', { class: 'ld2-name' }, side.name),
      h('span', { class: 'ld2-level' },
        h('span', { class: 'ld2-lvl-ico', 'aria-hidden': 'true' }), `Nv. ${side.level}`,
        side.frac !== undefined ? h('span', { class: 'ld2-xp' }, h('span', { style: `width:${Math.max(4, Math.min(100, side.frac * 100))}%` })) : null)),
    h('span', { class: 'ld2-pennant', 'aria-hidden': 'true' }));
}

function cardRow(ids: string[] | null, content: GameContent, portraits: Portraits): HTMLElement[] {
  return (ids ?? [null, null, null]).slice(0, 3).map((id) => {
    if (!id) return h('div', { class: 'ld2-card empty' });
    const c = content.characters[id];
    return h('div', { class: `ld2-card f-${c.flame}`, title: `${c.name} · ${FLAME_NAMES[c.flame]}` },
      h('span', { class: 'ld2-card-art', style: `background-image:url(${artFor(id, portraits)})` }),
      h('span', { class: 'ld2-card-name' }, c.name),
      flameBadge(c.flame));
  });
}

export function matchLoading(o: {
  content: GameContent; portraits: Portraits; map: Biome; me: LoadingSide; rival: LoadingSide;
  /** Duración visual (ms). */ duration?: number; onDone(): void;
}): LoadingView {
  const dur = o.duration ?? 5000;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const cardsL = h('div', { class: 'ld2-cards left' }, ...cardRow(o.me.cards, o.content, o.portraits));
  const cardsR = h('div', { class: 'ld2-cards right' }, ...cardRow(o.rival.cards, o.content, o.portraits));
  const fill = h('span', { class: 'ld2-fill' });
  const pct = h('b', { class: 'ld2-pct' }, '0 %');
  const bar = h('div', { class: 'ld2-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '0', 'aria-label': 'Cargando arena' }, fill);
  const mapFlame = o.map.flame;
  const el = h('div', { class: 'ld2', role: 'status', 'aria-live': 'polite' },
    h('span', { class: 'ld2-bg', style: `background-image:url(${landscapeUrl})`, 'aria-hidden': 'true' }),
    h('span', { class: 'ld2-portal', 'aria-hidden': 'true' }),
    h('span', { class: 'ld2-col l', style: `background-image:url(${colLUrl})`, 'aria-hidden': 'true' }),
    h('span', { class: 'ld2-col r', style: `background-image:url(${colRUrl})`, 'aria-hidden': 'true' }),
    h('span', { class: 'ld2-banner l', 'aria-hidden': 'true' }), h('span', { class: 'ld2-banner r', 'aria-hidden': 'true' }),
    h('span', { class: 'ld2-torch l', 'aria-hidden': 'true' }), h('span', { class: 'ld2-torch r', 'aria-hidden': 'true' }),
    h('div', { class: 'ld2-stage' },
      h('header', { class: 'ld2-head' },
        h('h1', { class: 'ld2-logo' }, h('span', { class: 'ld2-logo-star', 'aria-hidden': 'true' }), 'Velaria'),
        h('p', { class: 'ld2-ribbon' }, 'Buscando partida')),
      profile(o.me, o.content, o.portraits, false),
      h('div', { class: 'ld2-vs', 'aria-label': 'contra' }, 'VS'),
      profile(o.rival, o.content, o.portraits, true),
      cardsL,
      h('figure', { class: `ld2-map ${mapFlame ? `f-${mapFlame}` : 'f-none'}` },
        h('span', { class: 'ld2-map-art', style: `background-image:url(${o.map.image})` }),
        h('span', { class: 'ld2-map-gem', 'aria-hidden': 'true' }, mapFlame ? flameBadge(mapFlame) : h('span', { class: 'ld2-volcano' })),
        h('figcaption', {}, h('b', {}, o.map.name), h('small', {}, mapFlame ? `Territorio de ${FLAME_NAMES[mapFlame]}` : (o.map.kicker ?? '')))),
      cardsR,
      h('div', { class: 'ld2-load' },
        h('span', { class: 'ld2-castle', 'aria-hidden': 'true' }),
        h('span', { class: 'ld2-load-label' }, 'Cargando arena…'),
        h('div', { class: 'ld2-bar-row' }, bar, pct)),
      h('p', { class: 'ld2-tip' }, h('span', { class: 'ld2-bulb', 'aria-hidden': 'true' }), h('i', {}, 'Consejo: '), pickTip())));

  let isReady = false;
  let done = false;
  const t0 = performance.now();
  const step = (now: number) => {
    if (done) return;
    const visual = Math.min(1, (now - t0) / dur);
    // Curva suave (arranca, avanza constante y frena al final); sin la partida lista no pasa del 95 %.
    const eased = visual < 1 ? 1 - Math.pow(1 - visual, 1.6) : 1;
    const shown = isReady ? eased : Math.min(eased, 0.95);
    const n = Math.round(shown * 100);
    fill.style.width = `${shown * 100}%`;
    pct.textContent = `${n} %`;
    bar.setAttribute('aria-valuenow', String(n));
    if (visual >= 1 && isReady) {
      done = true;
      el.classList.add('out');
      window.setTimeout(() => { el.remove(); o.onDone(); }, reduced ? 0 : 380);
      return;
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);

  return {
    el,
    setCards(side, ids) {
      (side ? cardsR : cardsL).replaceChildren(...cardRow(ids, o.content, o.portraits));
    },
    ready() {
      isReady = true;
    },
  };
}
