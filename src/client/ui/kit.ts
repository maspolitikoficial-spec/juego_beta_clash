/**
 * VELARIA UI Kit — piezas reutilizables del Design System (docs/arte/design-system.md).
 *
 * - `icon()`: iconografía propia, un único estilo (siluetas macizas en rejilla de 24, esquinas talladas,
 *   mismo grosor). Se colorean con `currentColor` y reciben relieve por CSS (.vx-ico).
 * - `plaque()`: rótulo grabado de las ventanas (título en capitales + filigrana y gema central).
 * - `vxClose()`: medallón de cierre.
 * - `seal()`: sello de lacre (misiones, novedades).
 * Los materiales (piedra, tinta, oro, pergamino) y los estados de los botones viven en kit.css.
 */
import { h } from './dom';
// Iconos ilustrados recortados de la referencia de Progresión (tools/cut-progression.py), decisión del usuario:
// en cualquier sitio que hable de derrotas va esa calavera y en cualquier sitio de faros, ese faro.
import refSkull from '../assets/ui/progresion/r-derrota.webp';
import refTower from '../assets/ui/progresion/r-faro.webp';

const ART_ICONS: Partial<Record<string, string>> = { skull: refSkull, tower: refTower };

const P: Record<string, string> = {
  // Recursos
  gold: '<ellipse cx="12" cy="17.5" rx="7.5" ry="3"/><path d="M4.5 13.6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v2.6c0 1.7-3.4 3-7.5 3s-7.5-1.3-7.5-3z" opacity=".75"/><ellipse cx="12" cy="10" rx="7.5" ry="3"/><path d="M4.5 6.1C4.5 7.8 7.9 9 12 9s7.5-1.2 7.5-2.9v2.6c0 1.7-3.4 3-7.5 3s-7.5-1.3-7.5-3z" opacity=".75"/><ellipse cx="12" cy="5" rx="7.5" ry="2.6"/>',
  gem: '<path d="M7 3h10l4 5.5L12 21 3 8.5z"/><path d="M7 3l2.5 5.5L12 3l2.5 5.5L17 3M3 8.5h18M9.5 8.5 12 21l2.5-12.5" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="1.1"/>',
  lumbre: '<path d="M12 2c1.5 3.6 6 5.8 6 11a6 6 0 0 1-12 0c0-2.6 1.3-4.3 2.6-5.4.2 1.8 1 3 2.2 3.4C10.3 8.2 10.8 5 12 2z"/>',
  fragment: '<path d="M6 3h8l4 4v14H6z" opacity=".55"/><path d="M9 6h7l3 3v12H9z"/><path d="M14 11l-3 5h2.5l-1 3.5 3.5-5H13l1-3.5z" fill="rgba(0,0,0,.45)"/>',
  essence: '<path d="M12 2.5 18 9c2.4 2.6 2.4 6.7 0 9.2a8.5 8.5 0 0 1-12 0C3.6 15.7 3.6 11.6 6 9z"/><circle cx="9.5" cy="12.5" r="2" fill="rgba(255,255,255,.45)"/>',
  // Navegación
  home: '<path d="M12 2.5 22 11h-3v10h-5v-6h-4v6H5V11H2z"/>',
  cards: '<rect x="3" y="5" width="11" height="15" rx="1.6" transform="rotate(-10 8.5 12.5)" opacity=".6"/><rect x="9" y="3.5" width="11" height="15" rx="1.6" transform="rotate(8 14.5 11)"/>',
  tree: '<path d="M12 2l2.2 4.3L19 7l-3.4 3.3.8 4.7L12 12.8 7.6 15l.8-4.7L5 7l4.8-.7z"/><path d="M11 13.5h2V22h-2z"/><path d="M6.5 22h11v-1.6h-11z"/>',
  quest: '<path d="M5 3h12a2 2 0 0 1 2 2v13a3 3 0 0 1-3 3H6a2 2 0 0 1-2-2V4a1 1 0 0 1 1-1z"/><path d="M7.5 7.5h8M7.5 10.5h8M7.5 13.5h5" stroke="rgba(0,0,0,.45)" stroke-width="1.4" stroke-linecap="round"/><circle cx="16.5" cy="17.5" r="3.2" fill="#b3262a"/>',
  shop: '<path d="M3 9 5 3h14l2 6c0 1.4-1.1 2.5-2.5 2.5S16 10.4 16 9c0 1.4-1.8 2.5-4 2.5S8 10.4 8 9c0 1.4-1.1 2.5-2.5 2.5S3 10.4 3 9z"/><path d="M5 13h14v8H5z" opacity=".8"/><path d="M9.5 15.5h5V21h-5z" fill="rgba(0,0,0,.4)"/>',
  mail: '<path d="M2.5 6h19v13h-19z"/><path d="m2.5 6 9.5 7 9.5-7" fill="none" stroke="rgba(0,0,0,.4)" stroke-width="1.5"/><circle cx="12" cy="13" r="2.6" fill="#b3262a"/>',
  gear: '<path fill-rule="evenodd" d="M10.4 2h3.2l.6 2.7 1.9.8 2.4-1.5 2.2 2.2-1.5 2.4.8 1.9 2.7.6v3.2l-2.7.6-.8 1.9 1.5 2.4-2.2 2.2-2.4-1.5-1.9.8-.6 2.7h-3.2l-.6-2.7-1.9-.8-2.4 1.5-2.2-2.2 1.5-2.4-.8-1.9L2 13.6v-3.2l2.7-.6.8-1.9L4 5.5l2.2-2.2 2.4 1.5 1.9-.8zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"/>',
  user: '<path d="M12 2c4 0 7 2.6 7 6.6V12l-2 1.2V9.5H7v3.7L5 12V8.6C5 4.6 8 2 12 2z"/><path d="M8.5 11h7v3.2c0 2-1.6 3.6-3.5 3.6s-3.5-1.6-3.5-3.6z" opacity=".8"/><path d="M4 22c.6-3 3.6-4.6 8-4.6s7.4 1.6 8 4.6z"/>',
  // Combate y estados
  swords: '<path d="M3 3h4l9.5 9.5-1.4 1.4L3 6.5z"/><path d="M21 3h-4l-9.5 9.5 1.4 1.4L21 6.5z" opacity=".8"/><path d="m5.5 14 4.5 4.5-1.6 1.6-1.4-1.4-2.6 2.6-1.6-1.6L5.4 17 4 15.6zM18.5 14 14 18.5l1.6 1.6 1.4-1.4 2.6 2.6 1.6-1.6-2.6-2.6L20 15.6z"/>',
  shield: '<path d="M12 2 20 5v6.5c0 5-3.4 8.8-8 10.5-4.6-1.7-8-5.5-8-10.5V5z"/><path d="M12 5.2v14" stroke="rgba(0,0,0,.3)" stroke-width="1.4"/>',
  trophy: '<path d="M7 3h10v6a5 5 0 0 1-10 0z"/><path d="M7 5H3.5v1.5A4 4 0 0 0 7.5 10.5M17 5h3.5v1.5a4 4 0 0 1-4 4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M11 13.5h2V17h3v2.5H8V17h3z"/><path d="M6.5 20h11v2h-11z"/>',
  crown: '<path d="M3 8l4.5 3.5L12 4l4.5 7.5L21 8l-2 10H5z"/><path d="M5 19.5h14V22H5z"/>',
  tower: '<path d="M10 2h4l1 3H9z"/><path d="M8.5 6h7l-.6 3h-5.8z" opacity=".75"/><path d="M9.3 10h5.4l1.8 10H7.5z"/><path d="M5.5 20h13v2h-13z"/><path d="M4 6.5 1.5 5M20 6.5 22.5 5M4 9l-2.5.5M20 9l2.5.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>',
  skull: '<path d="M12 2.5c4.7 0 8 3.2 8 7.6 0 2.5-1.1 4.1-2.5 5.2V19h-2v-2h-1.5v2h-4v-2H8.5v2h-2v-3.7C5.1 14.2 4 12.6 4 10.1 4 5.7 7.3 2.5 12 2.5z"/><circle cx="8.8" cy="10.5" r="2.1" fill="rgba(0,0,0,.6)"/><circle cx="15.2" cy="10.5" r="2.1" fill="rgba(0,0,0,.6)"/>',
  heart: '<path d="M12 21C5 16.5 2.5 12.8 2.5 9A5 5 0 0 1 12 6.6 5 5 0 0 1 21.5 9c0 3.8-2.5 7.5-9.5 12z"/>',
  hourglass: '<path d="M5 2h14v2h-1.5c0 3.3-2 5.6-4 8 2 2.4 4 4.7 4 8H19v2H5v-2h1.5c0-3.3 2-5.6 4-8-2-2.4-4-4.7-4-8H5z"/><path d="M9 19.5c.3-1.8 1.6-3 3-4.3 1.4 1.3 2.7 2.5 3 4.3z" fill="rgba(0,0,0,.35)"/>',
  map: '<path d="M2.5 5 8 3l8 2.5L21.5 3v16L16 21l-8-2.5L2.5 21z"/><path d="M8 3v15.5M16 5.5V21" stroke="rgba(0,0,0,.35)" stroke-width="1.3"/>',
  star: '<path d="M12 2l2.3 7.2L22 12l-7.7 2.8L12 22l-2.3-7.2L2 12l7.7-2.8z"/>',
  check: '<path d="M9.2 16.6 4.6 12l-2 2 6.6 6.6L21.4 8.4l-2-2z"/>',
  close: '<path d="m6 4 6 6 6-6 2 2-6 6 6 6-2 2-6-6-6 6-2-2 6-6-6-6z"/>',
  lock: '<path d="M7 10V7.5a5 5 0 0 1 10 0V10h-2.2V7.5a2.8 2.8 0 0 0-5.6 0V10z"/><path d="M4.5 10h15v12h-15z"/><path d="M11 14.5h2v4h-2z" fill="rgba(0,0,0,.45)"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M11 10.5h2V18h-2zM11 6h2v2.4h-2z" fill="rgba(0,0,0,.55)"/>',
  warning: '<path d="M12 2.5 22.5 21h-21z"/><path d="M11 9h2v6h-2zM11 16.6h2V19h-2z" fill="rgba(0,0,0,.55)"/>',
  pause: '<path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z"/>',
  play: '<path d="M7 3.5 20 12 7 20.5z"/>',
  back: '<path d="M11 4 3 12l8 8 1.6-1.6-5.3-5.3H21v-2.2H7.3l5.3-5.3z"/>',
  refresh: '<path d="M12 4a8 8 0 0 1 7.6 5.5H22L18.5 14 15 9.5h2.3A5.8 5.8 0 1 0 17 16l1.8 1.3A8 8 0 1 1 12 4z"/>',
  palette: '<path d="M12 2.5c5.3 0 9.5 3.7 9.5 8.3 0 3-2.4 4.7-5 4.7h-2a1.6 1.6 0 0 0-1.2 2.7c.9 1 .2 3.3-1.3 3.3-5.3 0-9.5-4.3-9.5-9.5S6.7 2.5 12 2.5z"/><circle cx="7.5" cy="11" r="1.6" fill="#ff7a6b"/><circle cx="10" cy="6.8" r="1.6" fill="#ffd98a"/><circle cx="14.8" cy="6.8" r="1.6" fill="#7ee05a"/><circle cx="17.5" cy="10.6" r="1.6" fill="#5fb4ff"/>',
  banner: '<path d="M5 2h2v20H5z"/><path d="M8 3h11l-2.6 4.5L19 12H8z"/>',
  sparkles: '<path d="M10 3l1.8 5.2L17 10l-5.2 1.8L10 17l-1.8-5.2L3 10l5.2-1.8z"/><path d="M18 13l.9 2.6 2.6.9-2.6.9L18 20l-.9-2.6-2.6-.9 2.6-.9z" opacity=".75"/>',
  eye: '<path d="M12 5c5 0 8.6 3.6 10 7-1.4 3.4-5 7-10 7S3.4 15.4 2 12c1.4-3.4 5-7 10-7z"/><circle cx="12" cy="12" r="3.4" fill="rgba(0,0,0,.55)"/>',
  sound: '<path d="M3 9h4l5-4.5v15L7 15H3z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  chevron: '<path d="m8.5 4 8 8-8 8-1.8-1.8 6.2-6.2-6.2-6.2z"/>',
  scroll: '<path d="M6 3h11a3 3 0 0 1 0 6h-1v10a3 3 0 0 1-3 3H5a3 3 0 0 1 0-6h1z"/><path d="M8.5 8h5M8.5 11h5M8.5 14h4" stroke="rgba(0,0,0,.4)" stroke-width="1.3" stroke-linecap="round"/>',
  rune: '<path fill-rule="evenodd" d="M12 1.5 22.5 12 12 22.5 1.5 12zM12 5.5 5.5 12l6.5 6.5 6.5-6.5z"/><path d="M11 7.5h2v9h-2zM8.6 9.6l1.4-1.4 5.4 5.4-1.4 1.4z"/>',
};

export type IconName = keyof typeof P;

/** Icono del sistema (SVG en línea). `cls` añade clases (tamaño o color). */
export function icon(name: IconName, cls = ''): HTMLSpanElement {
  const art = ART_ICONS[name];
  if (art) return h('span', { class: `vx-ico art ${cls}`.trim(), 'aria-hidden': 'true' }, h('img', { src: art, alt: '', draggable: 'false' }));
  const s = h('span', { class: `vx-ico ${cls}`.trim(), 'aria-hidden': 'true' });
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor">${P[name] ?? P.rune}</svg>`;
  return s;
}

/** Rótulo de las ventanas: placa ornamentada con gema y subtítulo en cinta (mismo estilo que el salón de Progresión). */
export function plaque(title: string, opts: { id?: string; sub?: string; tag?: 'h1' | 'h2' } = {}): HTMLElement {
  return h('header', { class: 'vx-plaque hall-title' },
    h('span', { class: 'hall-title-gem', 'aria-hidden': 'true' }),
    h(opts.tag ?? 'h2', { class: 'hall-title-plate vx-plaque-title', id: opts.id }, h('span', {}, title)),
    opts.sub ? h('p', { class: 'hall-title-sub' }, h('span', {}, opts.sub)) : null);
}

/** Medallón de cierre (bronce con aspa). */
export function vxClose(label: string, onClose: () => void, cls = ''): HTMLButtonElement {
  return h('button', { class: `vx-close ${cls}`.trim(), type: 'button', 'aria-label': label, title: label, 'data-fx': 'spark', onclick: onClose }, icon('close'));
}

/** Sello de lacre con un icono dentro. */
export function seal(name: IconName, tone: 'red' | 'gold' | 'jade' | 'cobalt' | 'ash' | 'amber' = 'red'): HTMLElement {
  return h('span', { class: `vx-seal ${tone}`, 'aria-hidden': 'true' }, icon(name));
}

/** Separador ornamental (línea de oro con rombo central). */
export const divider = (): HTMLElement => h('span', { class: 'vx-divider', 'aria-hidden': 'true' });

/** Cierre animado: la ventana sale (escala y fundido) y después se ejecuta `done`. */
export function animateOut(el: Element | null | undefined, done: () => void): void {
  if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return done();
  el.classList.add('vx-leaving');
  window.setTimeout(done, 170);
}
