# Velaria

Juego de estrategia y combate en tiempo real (versión 0.1, porción vertical).
Diseño completo en [docs/GDD-v0.1.md](docs/GDD-v0.1.md). Dirección de arte en [docs/direccion-de-arte.md](docs/direccion-de-arte.md).

## Cómo ejecutarlo

```bash
npm install
npm run dev            # juego en http://localhost:5173 (móvil y ordenador)
npm test               # pruebas automáticas de las reglas
npm run balance        # simulador de balance → docs/balance-report.md
npm run validate-data  # valida los datos de personajes, reglas y arena
npm run build          # versión de producción en dist/
npm run build:artifact # versión de un solo archivo para compartir
```

## Estructura

```
src/
  sim/          Simulación determinista, sin gráficos. Puede ejecutarse en el navegador, en Node o en un servidor.
    core/       Paso fijo (20/s), generador aleatorio con semilla, eventos, creación de partida
    systems/    Lumbre, estados, objetivos, movimiento, colisiones, combate, zonas, muertes, reloj, despliegue
    abilities/  Efectos de habilidad reutilizables (un archivo por efecto) y su registro
    ai/         IA rival (misma API que el jugador)
  data/         Datos de diseño en JSON, validados al cargar: reglas, arena y un archivo por personaje
  client/       Renderizado (PixiJS, pixel art), interfaz (HTML/CSS), controles y sesión de juego
    ambient/    Física ambiental solo visual (viento, partículas, hierba, huellas, ondas, escombros) y los 4 mapas
tools/          Simulador de balance, validador de datos, empaquetado de una sola página
tests/          Pruebas de la simulación (Vitest)
docs/           Diseño, decisiones, informe de balance y referencias de arte
```

## Añadir un personaje

1. Crea `src/data/characters/<id>.json` (copia uno existente).
2. Añádelo a `src/data/characters/index.ts`.
3. Si su habilidad necesita un comportamiento nuevo, crea un efecto en `src/sim/abilities/effects/` y regístralo en `registry.ts`.
4. Opcional: dale arte en `src/client/render/characterArt.ts` (si no, se usa un círculo del color de su Llama).
5. `npm run validate-data && npm test && npm run balance`.

## Reglas de la simulación

- Nada de `Math.random()` ni del reloj del navegador dentro de `src/sim`: usa `world.rng`.
- El cliente solo lee el estado y los eventos; las jugadas entran como acciones (`deploy`).
- El orden de los sistemas en `core/step.ts` es parte de las reglas.
