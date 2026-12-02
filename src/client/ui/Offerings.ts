/**
 * Utilidades de formato de las Ofrendas. La interfaz está en ui/sanctuary/ (Santuario de las Ofrendas).
 */

/** Números con punto de millar desde 1.000 (como en las láminas). */
export const fmt = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Duración legible: 3 h, 9 h 30 min, 45 min, 20 s. */
export function fmtTime(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return m ? `${h} h ${m} min` : `${h} h`;
  if (m > 0) return `${m} min ${String(s % 60).padStart(2, '0')} s`;
  return `${s} s`;
}
