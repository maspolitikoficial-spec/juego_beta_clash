// Portada: este archivo NO importa three.js. Pinta un póster ligero al instante y,
// cuando el navegador está libre y la portada es visible, carga la escena 3D con `import()`.
import './landing.css';
import type { HeroHandle } from './heroScene';

const hero = document.querySelector<HTMLElement>('.hero')!;
const stage = hero.querySelector<HTMLElement>('.hero__stage')!;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let handle: HeroHandle | null = null;
let loading = false;
let visible = true;

// Progreso del scroll dentro de la portada (0 → 1). La portada mide más que la pantalla
// y el lienzo va "pegado" (sticky), así que la cámara avanza mientras se baja.
function scrollProgress(): number {
  const rect = hero.getBoundingClientRect();
  const travel = rect.height - window.innerHeight;
  return travel > 0 ? Math.min(1, Math.max(0, -rect.top / travel)) : 0;
}

let ticking = false;
function onScroll() {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    const p = scrollProgress();
    hero.style.setProperty('--progress', p.toFixed(4)); // texto y cartas siguen al scroll en CSS
    hero.classList.toggle('is-revealed', p > 0.88); // el botón solo se pulsa cuando ya se ve
    handle?.setProgress(p);
  });
}
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

async function loadScene() {
  if (loading || handle) return;
  loading = true;
  try {
    const { mountHero } = await import('./heroScene'); // trozo aparte: three.js
    handle = mountHero(stage, { reducedMotion });
    handle.setProgress(scrollProgress());
    handle.setActive(visible && !document.hidden);
    handle.onFirstFrame(() => hero.classList.add('is-3d-ready'));
  } catch (err) {
    // Sin WebGL o fallo de red: se queda el póster, la página sigue funcionando.
    console.warn('[portada] escena 3D no disponible:', err);
  }
}

// Carga perezosa: solo cuando la portada está cerca de la pantalla y tras la primera pintura.
const whenIdle = (cb: () => void) =>
  'requestIdleCallback' in window ? window.requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(cb, 200);

const io = new IntersectionObserver(
  ([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !handle) whenIdle(loadScene);
    handle?.setActive(visible && !document.hidden); // sin gastar GPU fuera de pantalla
  },
  { rootMargin: '200px 0px' },
);
io.observe(hero);

document.addEventListener('visibilitychange', () => handle?.setActive(visible && !document.hidden));

// Desmontaje: libera geometrías, materiales y el contexto WebGL.
export function unmountHero() {
  io.disconnect();
  window.removeEventListener('scroll', onScroll);
  handle?.unmount();
  handle = null;
}
window.addEventListener('pagehide', (e) => {
  if (!e.persisted) unmountHero(); // si va a la caché atrás/adelante, se conserva
});
if (import.meta.hot) import.meta.hot.dispose(unmountHero);
