# Velaria — instrucciones para Claude

Juego de estrategia y combate en tiempo real (base jugable tipo "batalla de cartas en arena", con identidad propia).
Idioma del proyecto y de la comunicación con el usuario: **español**. El usuario no es programador: explicar en lenguaje claro.

## Estado actual (versión 0.2)
- Jugable contra la IA (3 dificultades) con un **mazo de 8**: los **6 Guardianes principales** —Kaelo y Pira (Ámbar), Nerea y Brontar (Cobalto), Ombú (Jade), Vey (Ceniza)— más el hechizo **Eclipse** (Ceniza) y la defensa **Torreta de Cristal** (Cobalto, no caduca). `GUARDIANS` (6) para avatares, niveles y Ofrendas; `STARTER_DECK` (8) para jugar.
- 5 arenas HD-2D (la quinta, **NIDO**, volcánica, sin Llama; su evento es el Aliento del Dragón Ancestral), menú principal según maqueta, perfil y progresión local (navegador), 157 pruebas automáticas.
- Versión jugable publicada como artefacto: https://claude.ai/artifact/6V8wgCkZDmGXZKc34y6Pa4 (se actualiza publicando `dist-artifact/velaria.html` en esa misma URL).
- Historial completo de decisiones: `docs/decisiones.md`. Diseño: `docs/GDD-v0.1.md`. Arte: **`docs/arte/art-bible.md` (guía visual obligatoria: tokens en `styles.css`, bloque ART BIBLE)** y `docs/direccion-de-arte.md` (mapas).

## Decisiones del usuario que hay que respetar
- **Mapas = las imágenes de referencia tal cual** (`src/client/assets/maps/`). No redibujarlos por código. La lógica es simétrica y `src/client/maps/projection.ts` la proyecta sobre cada imagen.
- Estilo **pixel art HD-2D** (tipo remakes HD-2D): desenfoque de cámara, resplandor, luces, sombras suaves, física ambiental (solo visual).
- **Menú principal = la maqueta v2** (`docs/referencias/menu-inicio-v2.webp`, limpiada con `tools/clean-menu.py`), con datos reales encima. No mostrar cifras inventadas: lo que no existe se marca "Próximamente".
- Personajes con los **sprites del usuario** (`src/client/assets/sprites/`, preparados con `tools/cut-sprites.py`). Brontar es el gigante de escarcha con martillo (Cobalto).
- **Santuario de las Ofrendas** (`src/client/ui/sanctuary/`, referencias en `docs/referencias/santuario/`): tres altares = tres ranuras; Ofrendas oficiales de la Ruta en el menú; **apertura 2D** sobre la imagen oficial (`ui/sanctuary/stage.ts`, 4 s en elementales; decisión del usuario); el 3D (`ui/sanctuary/three/`) solo con `?con3d`; la animación solo muestra las recompensas ya guardadas.
- **Ofrendas** (diseño económico aprobado, `src/economy/`; arte de `docs/referencias/ofrendas/` recortado con `tools/cut-offerings.py`) y **Ruta de Velaria (Beta)** (`src/client/ui/Route.ts`, escenario de `docs/referencias/ruta-de-velaria.webp` con `tools/cut-route.py`). No cambiar cantidades ni probabilidades sin el usuario.
- **Colección = plantilla oficial** (`docs/referencias/coleccion.webp`, código en `src/client/ui/Collection.ts`): cartas con Lumbre, Vida y DPS; ficha ampliada al pulsar. Cifras siempre calculadas de los datos reales: todo ajuste de vida, daño o alcance debe verse igual en la carta y la ficha (el DPS se recalcula solo); comprobarlo en el navegador tras cada ajuste.
- **Eventos de arena (diseño oficial, no cambiar reglas ni tiempos sin el usuario)**: Cobalto Congelación, Ámbar Terremoto, Ceniza Niebla tóxica, Jade Raíces, Nido Aliento del Dragón Ancestral (daño = vida máx. × 0,20 × Llama: Ámbar 0,05 · Ceniza 0,10 · Cobalto 0,30 · Jade 0,40 → 1/2/6/8 %; sprites del Draco con `tools/cut-dragon.py`). Lógica en `src/sim/systems/mapEvents.ts`, efectos en `src/client/render/events/`, pruebas en `tests/*.test.ts`, demostraciones en `docs/demos/`.
- Efectos de ataque según `docs/referencias/efectos-ataque.webp` (Corte Solar, Bomba de Brasa, Flecha Glacial, Impacto Rúnico, Liana Viviente, Daga Umbría).
- Animación por malla deformable (`src/client/render/units/UnitView.ts`); invocación distinta por Llama; todo con movimiento y clics animados.
- Tienda (decisión del usuario): se venden diamantes (120/420/1.050 a 5/15/35 €) que compran Ofrendas y cambios de nombre; no es "solo cosméticos" (no decirlo en el juego). Pagos reales aún no implementados: la compra de diamantes es de prueba y no cobra. El nivel de los Guardianes todavía no cambia el combate (decisión pendiente).
- No copiar nombres, personajes ni arte de juegos existentes.

## Encargos de animación (instrucción del usuario)
- Cuando el usuario pida algo de **animación** (aperturas, efectos, cinemáticas, modelos animados), trabajar como un
  departamento profesional de animación y 3D: auditar los recursos y la tecnología primero; dirigir modelado,
  materiales, luz, animación (curvas de aceleración, continuidad), partículas, cámara y composición; integrar sin tocar
  la lógica ni la economía; y revisar fotograma a fotograma (saltos, deformaciones, nitidez, rendimiento) antes de
  entregar. No afirmar recursos o agentes que no existan. Referencia: el encargo "AAA Animation & 3D Art Department"
  de la apertura de Ofrendas (`docs/decisiones.md`).

## Cómo trabajar
```bash
npm install
npm run dev            # http://localhost:5173
npm test               # pruebas de la simulación (deben pasar siempre)
npm run typecheck
npm run balance        # simulador de equilibrio → docs/balance-report.md
npm run meta           # partidas IA contra IA por arena y estadísticas por Guardián → docs/meta-report.md
npm run build:artifact # genera dist-artifact/velaria.html para publicar
node tools/smoke-test.cjs [url]   # prueba en navegador: menú, duelo, colección y partida
```
- Tras cada cambio: `npm test`, `npm run typecheck`, prueba en navegador, publicar el artefacto en la misma URL y **subir a GitHub** (rama `main`).
- Antes de cambiar números o mecánicas de combate: pasar `npm run balance` y anotar el porqué en `docs/decisiones.md`.
- Las decisiones nuevas se apuntan en `docs/decisiones.md`.

## Habilidades y agentes del proyecto
- Guardados en el repositorio para que estén en cada sesión: habilidades en `.claude/skills/` (las de `npx skills` son enlaces a `.agents/skills/`, registradas en `skills-lock.json`) y agentes en `.claude/agents/`.
- three.js (`threejs-*`, `three-best-practices`, `shader-techniques`), animación web (`gsap-*`, `motion-design`), diseño (`design-dna`), juego (`game-developer`) y 3D (`3d-modeling`, `modeling`, `blender`, `texturing`, `rigging`, `animation`, `asset-optimization`, `unity`, `vroid`, `omniverse`, `r3f-best-practices`); agentes del equipo 3D (`3d-modeler`, `3d-texturer`, `3d-rigger`, `3d-animator`, `3d-asset-optimizer`, `3d-3d-analyst`, `3d-vtuber-specialist`).
- Son de terceros: el juego usa PixiJS (2D); las de Unity, Blender, VRoid o React solo aplican si se trabaja con esas herramientas.

## Arquitectura (resumen)
- `src/sim/`: simulación determinista a 20 pasos/s, sin DOM. Nada de `Math.random()` ni del reloj del navegador dentro: usar `world.rng`. El orden de los sistemas en `core/step.ts` es parte de las reglas.
- `src/sim/abilities/effects/`: efectos de habilidad reutilizables, registrados en `registry.ts`.
- `src/data/`: reglas, arena y un JSON por personaje (validados con zod al cargar). Mazo principal en `decks.ts`.
- `src/client/`: renderizado PixiJS v8 (`render/`), física ambiental y mapas (`ambient/`, `maps/`), menú e interfaz HTML (`ui/`), perfil local (`meta/`).
- Añadir un personaje: JSON en `src/data/characters/` + import en `index.ts` + sprite en `assets/sprites/` + entrada en `render/units/visuals.ts` + ilustración de carta en `assets/cards/<id>.webp` + id en `data/decks.ts`.

## Pendiente (por orden sugerido)
- **Arte de las cartas nuevas**: pedir al usuario las láminas (cartas rediseñadas y "Torreta de Cristal / Eclipse — diseño y animación") como ARCHIVO y sustituir el arte provisional de `tools/gen-new-cards.py` (cartas, retratos, figura y fotogramas de la Torreta; fotogramas del Eclipse).
- Cada victoria da una Ofrenda (90 % elementales a partes iguales, 8 % Primordial, 2 % Celestial); con el almacén lleno se elige oro (20–25 / 600–800 / 1654–1736) o cambiarla por una del almacén. No cambiar sin el usuario.
- **Diamantes y trofeos**: Ofrendas dan diamantes (elementales 30 % 1 / 20 % 2; Primordial 3-4; Celestial 11-12). Precios: Elemental 30, Primordial 400, Celestial 800. Trofeos +20…30 / −15…25 según actuación (empate 0). Nombre: gratis cada 6 meses o 60 diamantes. Fichas superiores: Trofeos · Diamantes · Victorias.
- **Misiones** (`MISSIONS`, pestaña Misiones): usa tropas 100–500 (oro 400 ×1,25 cada una) y gana 5–25 partidas por dificultad (oro 200 +100 cada una). No cambiar sin el usuario.
- Abrir ya: 10 diamantes por hora restante (pago único). Oro por diamantes: 5.000/240 · 15.000/650 · 25.000/1.000. Equilibrio aplicado tras la auditoría (`docs/estudio/auditoria-consolidacion.md`, tabla en decisiones): Brontar 5, Ombú 7,5 s, Nerea 196, Vey 900, Kaelo 1.900. Pantalla "Buscando partida" en `ui/matchLoading.*`. Tienda con oferta visual −25 %. Abandonar (o cerrar la página): gratis antes de 30 s, luego −5…−20 trofeos. Primordial: 3 Guardianes, 150–300 fragmentos.
- Desafíos individuales definidos solo para los niveles 2 (30 usos) y 3 (60 usos); oro por partida 20–40 / 5–10 según actuación.
- Decisiones pendientes del usuario: desafíos de los niveles 4–15, si el empate da oro de victoria o de derrota, si la experiencia de la Ruta también se reduce, compensación de cosméticos repetidos, catálogo de cosméticos, PX por hito de la Ruta (provisional 450), si el nivel del Guardián cambia el combate. Quitar los botones "Pruebas (temporal)" cuando existan esos sistemas.
0. **Preguntar al usuario**: ¿a las tropas que se están invocando (su segundo de aparición) les afectan los eventos de arena? Hoy, provisionalmente, no.
1. **Fallo reportado: en el móvil del usuario la partida no arrancaba.** No se pudo reproducir en emulación; se añadieron pantalla de carga, respaldos y avisos de error visibles. Confirmar con el usuario (dispositivo, navegador, texto del error).
2. Decidir con el usuario si las mecánicas sugeridas en la hoja de efectos se vuelven habilidades reales (pinchos de hielo en área de Nerea, enraizar de Ombú, efecto de sombra de Vey). Hoy solo son visuales.
3. Etapa 2 del GDD: Resonancia de Llamas y Ascuas (objetivo neutral en el cristal central); 14 Guardianes restantes.
4. Arte: hojas de animación por fotogramas (sustituirían a la malla). Los faros ya tiemblan, se agrietan, arden y se derrumban recortados del propio mapa (`render/FaroView.ts`); si el usuario entrega faros como sprites y mapas sin faros pintados, se pueden usar en su lugar.
5. Más adelante: partidas en línea (servidor autoritativo con la misma simulación), Arena clasificatoria, más misiones, pase cosmético y tienda.
