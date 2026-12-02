import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Modo normal: build estándar en dist/. Modo "artifact": un único HTML autocontenido para compartir.
export default defineConfig(({ mode }) => ({
  plugins: mode === 'artifact' ? [viteSingleFile()] : [],
  build: {
    outDir: mode === 'artifact' ? 'dist-artifact' : 'dist',
    target: 'es2020',
    // Build normal: dos páginas (juego + portada 3D). El artefacto sigue siendo solo el juego.
    rollupOptions:
      mode === 'artifact'
        ? undefined
        : { input: { main: 'index.html', landing: 'landing.html' } },
  },
}));
