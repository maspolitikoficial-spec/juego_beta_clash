/**
 * Plataforma de juego: táctil (móvil, tableta) o ratón y teclado (PC). Se decide por el puntero principal y se
 * corrige con el último puntero usado (portátiles táctiles, tabletas con ratón). Marca <html> con
 * `is-touch` / `is-mouse` para que la interfaz se adapte (atajos visibles solo en PC, etc.).
 */
export type Platform = 'touch' | 'mouse';

let current: Platform = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
const listeners = new Set<(p: Platform) => void>();

function apply(p: Platform): void {
  current = p;
  const el = document.documentElement;
  el.classList.toggle('is-touch', p === 'touch');
  el.classList.toggle('is-mouse', p === 'mouse');
  for (const l of listeners) l(p);
}

export const platform = (): Platform => current;
export const onPlatform = (fn: (p: Platform) => void): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** Llamar una vez al arrancar. */
export function initPlatform(): void {
  apply(current);
  window.addEventListener('pointerdown', (ev) => {
    const p: Platform = ev.pointerType === 'touch' || ev.pointerType === 'pen' ? 'touch' : 'mouse';
    if (p !== current) apply(p);
  }, { capture: true, passive: true });
  // En móvil: sin menú de pulsación larga ni zoom por doble toque dentro del juego.
  window.addEventListener('contextmenu', (ev) => {
    if (current === 'touch' && (ev.target as HTMLElement)?.closest?.('.battle')) ev.preventDefault();
  });
}

/** Vibración breve (solo móviles que la permiten; en PC no hace nada). */
export function haptic(pattern: number | number[]): void {
  if (current !== 'touch') return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* sin vibración */
  }
}
