import 'pixi.js/unsafe-eval';
import './styles.css';
import { Application, type Texture } from 'pixi.js';
import { loadGameContent } from '../data/loadContent';
import { BIOMES, BIOME_ORDER, MAP_SIZE, type BiomeId } from './ambient/biomes';
import { App } from './App';
import { loadImageTexture } from './render/hd2d';
import { getVisual } from './render/units/visuals';
import { renderPortraits } from './render/portraits';

async function boot(): Promise<void> {
  const root = document.getElementById('app')!;
  root.textContent = 'Encendiendo los faros…';
  try {
    const content = loadGameContent();
    const app = new Application();
    await app.init({
      // Lienzo lógico = imagen del mapa (1199 × 1312). Se dibuja a menor resolución en pantallas pequeñas.
      width: MAP_SIZE.width,
      height: MAP_SIZE.height,
      antialias: true,
      // Densidad limitada a 2×: más no se aprecia en un móvil y multiplica el trabajo de la GPU.
      resolution: Math.min(1, (Math.min(window.devicePixelRatio || 1, 2) * Math.min(window.innerWidth, 520)) / MAP_SIZE.width),
      autoDensity: true,
      background: 0x0b1222,
      preference: 'webgl',
    });
    const mapTextures = new Map<BiomeId, Texture>();
    await Promise.all(BIOME_ORDER.map(async (id) => mapTextures.set(id, await loadImageTexture(BIOMES[id].image))));
    // Sprites definitivos de los personajes (los que aún no tienen usan su figura provisional).
    const spriteTextures = new Map<string, Texture>();
    await Promise.all(
      Object.keys(content.characters).map(async (id) => {
        const url = getVisual(id).sprite;
        if (url) spriteTextures.set(id, await loadImageTexture(url));
      }),
    );
    // El tamaño en pantalla lo decide el CSS; el lienzo lógico es siempre 18 × 30 casillas.
    app.canvas.style.width = '100%';
    app.canvas.style.height = '100%';
    app.canvas.setAttribute('aria-label', 'Campo de batalla');
    const portraits = await renderPortraits(app, content);
    const game = new App(root, app, content, portraits, mapTextures, spriteTextures);
    // Si el móvil reinicia la parte gráfica (falta de memoria), se avisa en vez de quedarse en negro.
    app.canvas.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      game.showFatal('El dispositivo ha reiniciado los gráficos (suele ser falta de memoria). Prueba a desactivar los efectos HD-2D en Ajustes.');
    });
    // Cualquier error inesperado se muestra en un aviso discreto con su texto.
    const report = (msg: string) => {
      const t = document.createElement('div');
      t.className = 'error-toast';
      t.setAttribute('role', 'alert');
      t.textContent = `Error: ${msg}`;
      document.body.append(t);
      setTimeout(() => t.remove(), 9000);
    };
    window.addEventListener('error', (e) => report(e.message));
    window.addEventListener('unhandledrejection', (e) => report(String((e as PromiseRejectionEvent).reason)));
    game.showHome();
    // Acceso de depuración desde la consola.
    (window as unknown as { velaria: unknown }).velaria = { content, game };
  } catch (err) {
    console.error(err);
    root.textContent = `No se pudo iniciar Velaria: ${(err as Error).message}`;
  }
}

void boot();
