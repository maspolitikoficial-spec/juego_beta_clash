/** Pequeño ayudante para crear elementos del DOM sin un framework. */
type Attrs = Record<string, string | number | boolean | EventListener | undefined>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: (Node | string | null | undefined)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c != null) el.append(c);
  return el;
}

/**
 * Herramientas de prueba (regalar Ofrendas, desbloquear hitos...): solo en desarrollo o con `?pruebas` en la
 * dirección. En la versión publicada no se ven, para que no alteren la progresión real del jugador.
 */
export const TEST_TOOLS: boolean = import.meta.env.DEV || (typeof location !== 'undefined' && /[?&]pruebas\b/.test(location.search));
