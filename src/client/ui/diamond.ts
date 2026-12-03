/** Icono del diamante (moneda de la tienda): gema tallada en SVG, nítida a cualquier tamaño. */
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs>
<linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6fbff"/><stop offset=".45" stop-color="#7fd6ff"/><stop offset="1" stop-color="#2a5fd8"/></linearGradient>
<linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bff0ff"/><stop offset="1" stop-color="#3f8af0"/></linearGradient>
<radialGradient id="g" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#9fe6ff" stop-opacity=".7"/><stop offset="1" stop-color="#9fe6ff" stop-opacity="0"/></radialGradient></defs>
<circle cx="32" cy="34" r="30" fill="url(#g)"/>
<path d="M18 10h28l12 14-26 32L6 24z" fill="#0a1a3a"/>
<path d="M19.5 13h25l9.5 11.2L32 51.6 10 24.2z" fill="url(#a)"/>
<path d="M10 24.2h44L32 51.6z" fill="url(#b)" opacity=".85"/>
<path d="M19.5 13 25 24.2 32 13l7 11.2L44.5 13M10 24.2h44M25 24.2 32 51.6 39 24.2" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.2"/>
<path d="M21 15h8l-4 7z" fill="#fff" opacity=".7"/>
<path d="M50 6l1.5 3.5L55 11l-3.5 1.5L50 16l-1.5-3.5L45 11l3.5-1.5z" fill="#fff"/></svg>`;
export const DIAMOND_URL = `data:image/svg+xml,${encodeURIComponent(SVG)}`;
