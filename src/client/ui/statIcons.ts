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

  /** Partidas: espadas cruzadas de acero con empuñadura de oro. */
  swords: svg('si-swd', `
    <g stroke="${INK}" stroke-width="1.3" stroke-linejoin="round">
      <path d="M4 3.2 6 2.5 21.5 18 19.5 20z" fill="url(#§s)"/>
      <path d="M28 3.2 26 2.5 10.5 18 12.5 20z" fill="url(#§s)"/>
      <path d="M17.2 21.6 22.6 16.2 24.4 18 19 23.4zM14.8 21.6 9.4 16.2 7.6 18 13 23.4z" fill="url(#§g)"/>
    </g>
    <path d="M21.4 21.6 26.6 26.8M10.6 21.6 5.4 26.8" stroke="url(#§w)" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="27.6" cy="27.8" r="2" fill="url(#§g)" stroke="${INK}" stroke-width="1.1"/><circle cx="4.4" cy="27.8" r="2" fill="url(#§g)" stroke="${INK}" stroke-width="1.1"/>
    <path d="M5.4 3.6 19.8 18M26.6 3.6 12.2 18" stroke="#fff" stroke-opacity=".7" stroke-width=".7"/>`, steel + gold + wood),

  /** Victorias: copa de oro. */
  trophy: svg('si-trp', `
    <path d="M8.5 3.5h15v6.5a7.5 7.5 0 0 1-15 0z" fill="url(#§g)" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M8.6 5.5H4.2v2.2a5.4 5.4 0 0 0 5.2 5.4M23.4 5.5h4.4v2.2a5.4 5.4 0 0 1-5.2 5.4" fill="none" stroke="${INK}" stroke-width="3.6"/>
    <path d="M8.6 5.5H4.2v2.2a5.4 5.4 0 0 0 5.2 5.4M23.4 5.5h4.4v2.2a5.4 5.4 0 0 1-5.2 5.4" fill="none" stroke="url(#§g)" stroke-width="2"/>
    <path d="M14.2 17.2h3.6v4.4h-3.6z" fill="url(#§g)" stroke="${INK}" stroke-width="1.2"/>
    <path d="M10 21.6h12l1.4 4H8.6z" fill="url(#§g)" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M7 25.6h18v3H7z" fill="url(#§w)" stroke="${INK}" stroke-width="1.3"/>
    <path d="M11.4 5.6v4.6c0 2 1 3.6 2.4 4.6" stroke="#fff" stroke-opacity=".8" stroke-width="1.1" fill="none" stroke-linecap="round"/>
    <path d="M16 6.6l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z" fill="#fff4cf"/>`, gold + wood),

  /** Derrotas: calavera de hueso. */
  skull: svg('si-skl', `
    <path d="M16 3c6.6 0 11.2 4.4 11.2 10.4 0 3.4-1.5 5.7-3.6 7.2v4.3h-3V27h-2.8v-2.1h-3.6V27h-2.8v-2.1h-3v-4.3c-2.1-1.5-3.6-3.8-3.6-7.2C4.8 7.4 9.4 3 16 3z" fill="url(#§bone)" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M9.6 13.2a3.2 3.4 0 1 0 6.2.6c-.4-2.4-5.8-3.4-6.2-.6zM22.4 13.2a3.2 3.4 0 1 1-6.2.6c.4-2.4 5.8-3.4 6.2-.6z" fill="#2a1a12"/>
    <path d="M16 16.6l-1.6 3.2h3.2z" fill="#2a1a12"/>
    <path d="M9 6.6c1.6-1.6 4-2.4 6.4-2.4" stroke="#fff" stroke-opacity=".8" stroke-width="1.2" fill="none" stroke-linecap="round"/>`,
    `<linearGradient id="§bone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe9"/><stop offset=".6" stop-color="#e3d3ae"/><stop offset="1" stop-color="#a08a62"/></linearGradient>`),

  /** Faros apagados: faro de piedra con la luz de oro. */
  tower: svg('si-twr', `
    <path d="M11 29.5 12.6 12h6.8L21 29.5z" fill="url(#§st)" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M11.8 20.5h8.4M12.4 15.5h7.2M11.4 25.5h9.2" stroke="${INK}" stroke-width="1" opacity=".6"/>
    <path d="M10.4 12h11.2v-2H10.4z" fill="url(#§g)" stroke="${INK}" stroke-width="1.2"/>
    <path d="M12.4 10V5.6h7.2V10z" fill="#fff1a8" stroke="${INK}" stroke-width="1.2"/>
    <path d="M11.4 5.6 16 2l4.6 3.6z" fill="url(#§g)" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M12 7.8 2 5.5v5zM20 7.8l10-2.3v5z" fill="#ffe27a" opacity=".55"/>
    <path d="M7 30h18" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`,
    gold + `<linearGradient id="§st" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e9e0d0"/><stop offset="1" stop-color="#8e8070"/></linearGradient>`),

  /** Empate: escudo de oro y acero. */
  shield: svg('si-shd', `
    <path d="M16 2.5 27 6.5v8.2c0 6.6-4.6 11.6-11 14.6C9.6 26.3 5 21.3 5 14.7V6.5z" fill="url(#§g)" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M16 6 23.6 8.8v6c0 4.6-3.1 8.2-7.6 10.4z" fill="url(#§s)" stroke="${INK}" stroke-width="1"/>
    <path d="M16 6 8.4 8.8v6c0 4.6 3.1 8.2 7.6 10.4z" fill="#b3200f" stroke="${INK}" stroke-width="1"/>
    <path d="M8 6.8c2.6-1 5.2-1.8 8-2.6" stroke="#fff" stroke-opacity=".7" stroke-width="1" fill="none" stroke-linecap="round"/>`, steel + gold),
} as const;
