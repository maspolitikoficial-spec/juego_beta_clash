/**
 * Iconos de estadísticas de la ficha de Guardián. Una sola familia: rejilla de 32, contorno de tinta de 1,4,
 * luz desde arriba a la izquierda (degradado + brillo), materiales del mundo (rubí, acero, oro, madera, cristal).
 * Cada uno lleva sus propios degradados (ids con prefijo) para poder repetirse en la página sin interferencias.
 */
const INK = '#1a0d06';

const svg = (id: string, body: string, defs: string): string =>
  `<svg viewBox="0 0 32 32" aria-hidden="true"><defs>${defs.replace(/§/g, id)}</defs>${body.replace(/§/g, id)}</svg>`;

const steel = `<linearGradient id="§s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#c9d3e2"/><stop offset="1" stop-color="#6d7a90"/></linearGradient>`;
const gold = `<linearGradient id="§g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1c4"/><stop offset=".5" stop-color="#e3a442"/><stop offset="1" stop-color="#8a4f12"/></linearGradient>`;
const wood = `<linearGradient id="§w" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d79a5c"/><stop offset="1" stop-color="#6b3b18"/></linearGradient>`;

export const STAT_ICONS = {
  /** Vida: corazón de rubí tallado. */
  heart: svg('si-hp', `
    <path d="M16 28.5C6.5 22.3 2.5 17 2.5 11.6A7.1 7.1 0 0 1 16 7.9a7.1 7.1 0 0 1 13.5 3.7c0 5.4-4 10.7-13.5 16.9z" fill="url(#§r)" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M16 26c-3.6-2.5-6.5-5.1-8.3-7.7L16 12.2l8.3 6.1C22.5 20.9 19.6 23.5 16 26z" fill="#000" opacity=".18"/>
    <path d="M16 12.2 7.7 18.3M16 12.2l8.3 6.1M16 12.2V7.9" stroke="#fff" stroke-opacity=".28" stroke-width=".9"/>
    <path d="M7.2 8.4c1.6-1 3.6-.8 4.9.4-1.8.1-3.6 1-4.7 2.6-.8-.8-.9-2.2-.2-3z" fill="#fff" opacity=".85"/>`,
    `<linearGradient id="§r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a95"/><stop offset=".45" stop-color="#e3243b"/><stop offset="1" stop-color="#7a0717"/></linearGradient>`),

  /** Daño por golpe: espada de acero con guarda de oro. */
  sword: svg('si-dmg', `
    <path d="M27.8 2.6 29.4 4.2 13.6 21.6 10.4 18.4z" fill="url(#§s)" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M28.6 3.4 12 20" stroke="#fff" stroke-opacity=".8" stroke-width=".8"/>
    <path d="M7.2 15.6l9.2 9.2-2.1 2.1-9.2-9.2z" fill="url(#§g)" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M9.6 22.4 4.8 27.2" stroke="url(#§w)" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M9.6 22.4 4.8 27.2" stroke="${INK}" stroke-width="3.4" stroke-linecap="round" stroke-opacity=".0"/>
    <circle cx="3.6" cy="28.4" r="2.1" fill="url(#§g)" stroke="${INK}" stroke-width="1.3"/>`, steel + gold + wood),

  /** Daño por segundo: espada lanzando tres tajos seguidos. */
  dps: svg('si-dps', `
    <path d="M24.5 4 26 5.5 12.6 20.3 9.7 17.4z" fill="url(#§s)" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M6.8 15.2l8 8-1.9 1.9-8-8z" fill="url(#§g)" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M8.6 21.4 4.4 25.6" stroke="url(#§w)" stroke-width="3" stroke-linecap="round"/>
    <path d="M18 26.5c4.6-1 8.1-4.5 9.4-9.1M21.2 28.8c4.2-1.4 7.2-4.6 8.2-8.6M15 23.8c3.9-.6 7-3.3 8.2-7" fill="none" stroke="#ffd27a" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M18 26.5c4.6-1 8.1-4.5 9.4-9.1" fill="none" stroke="#fff" stroke-width=".6" stroke-linecap="round" opacity=".9"/>`, steel + gold + wood),

  /** Alcance: arco tensado con flecha. */
  range: svg('si-rng', `
    <path d="M6 3.5c11 2.2 19.3 10.5 21.5 21.5" fill="none" stroke="${INK}" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M6 3.5c11 2.2 19.3 10.5 21.5 21.5" fill="none" stroke="url(#§w)" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M6 3.5 27.5 25" stroke="#e9e2cf" stroke-width=".9"/>
    <path d="M3.5 28.5 22 10" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <path d="M3.5 28.5 22 10" stroke="#c8a06a" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M25.6 6.4 19.4 8.2l4.4 4.4z" fill="url(#§s)" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M3 25.6l2.6.3.3 2.6M5.6 23l2.6.3.3 2.6" fill="none" stroke="#e3243b" stroke-width="1.6" stroke-linecap="round"/>`, steel + wood),

  /** Ataca a: diana con flecha clavada. */
  target: svg('si-tgt', `
    <circle cx="14" cy="18" r="11.5" fill="#f3e7cf" stroke="${INK}" stroke-width="1.4"/>
    <circle cx="14" cy="18" r="8.2" fill="#d23a3a"/>
    <circle cx="14" cy="18" r="5" fill="#f3e7cf"/>
    <circle cx="14" cy="18" r="2.2" fill="#d23a3a"/>
    <path d="M6 12.5a10 10 0 0 1 6-5" stroke="#fff" stroke-opacity=".8" stroke-width="1.2" fill="none" stroke-linecap="round"/>
    <path d="M14.4 17.6 27 5" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M14.4 17.6 27 5" stroke="#c8a06a" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M24.4 4.3 28.6 1.8 30 3.2l-2.5 4.2zM25.6 6.4l3.6-.7" fill="url(#§g)" stroke="${INK}" stroke-width="1"/>`, gold),

  /** Coste de Lumbre: gema de oro con la llama dentro. */
  lumbre: svg('si-lum', `
    <path d="M16 1.8 29.5 16 16 30.2 2.5 16z" fill="url(#§g)" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M16 5.6 25.8 16 16 26.4 6.2 16z" fill="url(#§f)"/>
    <path d="M16 9c.9 2.6 4.3 4.1 4.3 8.1a4.3 4.3 0 0 1-8.6 0c0-1.9 1-3.1 1.9-3.8.1 1.3.7 2.1 1.5 2.4-.5-2.4 0-4.6.9-6.7z" fill="#fff4cf"/>
    <path d="M16 15.2c.6 1 1.8 1.8 1.8 3.2a1.8 1.8 0 0 1-3.6 0c0-1.2.9-2.1 1.8-3.2z" fill="#ffb02e"/>
    <path d="M16 1.8 29.5 16H2.5z" fill="#fff" opacity=".16"/>`,
    gold + `<radialGradient id="§f" cx=".5" cy=".55" r=".6"><stop offset="0" stop-color="#ff9a2a"/><stop offset="1" stop-color="#7a2000"/></radialGradient>`),

  /** Cadencia: reloj de arena de oro con arena cayendo. */
  clock: svg('si-cad', `
    <path d="M6 2.5h20v3.2H6zM6 26.3h20v3.2H6z" fill="url(#§w)" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M8.5 5.7h15c0 5-3.4 7.8-5.6 10.3 2.2 2.5 5.6 5.3 5.6 10.3h-15c0-5 3.4-7.8 5.6-10.3-2.2-2.5-5.6-5.3-5.6-10.3z" fill="#cfe8ff" fill-opacity=".35" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M11.2 9.3h9.6c-.9 2-2.6 3.4-4.8 5.4-2.2-2-3.9-3.4-4.8-5.4z" fill="url(#§sand)"/>
    <path d="M10.2 24.6c.7-2.6 3-3.8 5.8-3.8s5.1 1.2 5.8 3.8z" fill="url(#§sand)"/>
    <path d="M16 15.2v5.4" stroke="#f2c25a" stroke-width="1.1" stroke-dasharray="1.2 1"/>
    <path d="M10.4 7.2c.3 1.6 1.1 3 2.3 4.2" stroke="#fff" stroke-opacity=".75" stroke-width=".9" fill="none" stroke-linecap="round"/>`,
    wood + `<linearGradient id="§sand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a6"/><stop offset="1" stop-color="#d0901e"/></linearGradient>`),

  /** Velocidad: bota alada. */
  boot: svg('si-spd', `
    <path d="M10 3.5h8.2v12.2l7.9 3.8c1.8.9 2.9 2.7 2.9 4.7v2.8H5.5v-4.6l4.5-3.5z" fill="url(#§b)" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M5.5 25.2H29V27H5.5z" fill="#3a2414"/>
    <path d="M10 8.2h8.2M10 11.2h8.2" stroke="url(#§g)" stroke-width="1.6"/>
    <path d="M11.4 5.2v8" stroke="#fff" stroke-opacity=".35" stroke-width="1.1"/>
    <path d="M10.4 6.5C6.6 5.4 3.4 6.4 1.6 9c2.3-.3 4.2.2 5.6 1.2-1.9-.1-3.6.5-4.7 1.9 2.4-.2 4.6.4 6.5 1.6" fill="#f3e7cf" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M20.5 19.5h4.5M22 22h5" stroke="#ffd27a" stroke-width="1.1" stroke-linecap="round" opacity=".9"/>`,
    gold + `<linearGradient id="§b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c58a54"/><stop offset="1" stop-color="#5a3016"/></linearGradient>`),
} as const;
