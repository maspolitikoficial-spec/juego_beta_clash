/**
 * Reloj de las aperturas de Ofrendas.
 *
 * Los temporizadores usan marcas de tiempo absolutas guardadas (inicio y fin), así que siguen corriendo con el juego
 * cerrado, tras reiniciar o volver horas después.
 *
 * Protección en el navegador (sin servidor no puede ser completa):
 *  - Atrasar el reloj del dispositivo no sirve: nunca se usa una hora anterior a la última vista.
 *  - Dentro de una sesión, la hora avanza con el cronómetro interno (no con el reloj del sistema), así que cambiar
 *    la hora mientras se juega no acelera nada.
 *  - Adelantar el reloj con el juego cerrado SÍ adelantaría las aperturas. Eso solo lo impide un servidor: cuando
 *    exista, `setServerOffset` recibe su hora y pasa a ser la autoridad (las recompensas también se calcularán allí).
 */
const KEY = 'velaria.clock';
let lastSeen = 0;
let anchorWall = 0;
let anchorPerf = 0;
let serverOffset: number | null = null;

try {
  lastSeen = Number(localStorage.getItem(KEY)) || 0;
} catch {
  /* sin almacenamiento */
}

function start(): void {
  anchorWall = Math.max(Date.now(), lastSeen);
  anchorPerf = performance.now();
}
start();

/** Hora de confianza (ms). */
export function trustedNow(): number {
  const t = serverOffset !== null ? Date.now() + serverOffset : anchorWall + (performance.now() - anchorPerf);
  if (t > lastSeen) {
    lastSeen = t;
    try {
      localStorage.setItem(KEY, String(Math.floor(t)));
    } catch {
      /* sin almacenamiento */
    }
  }
  return Math.max(t, lastSeen);
}

/** Para cuando haya servidor: diferencia entre su hora y la del dispositivo. */
export function setServerOffset(offsetMs: number): void {
  serverOffset = offsetMs;
}
