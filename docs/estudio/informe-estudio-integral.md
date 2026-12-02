# VELARIA — Informe de la operación de desarrollo integral (diciembre 2026)

**Cómo se organizó (con honestidad):** no hubo 50 personas ni 50 agentes. Trabajaron **tres equipos de auditoría
reales en paralelo** (agentes que solo leían el código y ejecutaban scripts de comprobación):
- **Seguridad y economía:** departamentos D y G.
- **Arquitectura, rendimiento y compilación:** departamentos C y H.
- **Diseño, datos y progresión:** departamento B.

Además, la sesión principal hizo la dirección, la integración, la auditoría de interfaz en el navegador
(departamento E) y todas las implementaciones. Los 50 puestos se usaron como estructura de revisión. Cada afirmación
de este informe está comprobada con código, pruebas o scripts.

## A. Estado general

- **Madurez:** prototipo jugable avanzado (*vertical slice*).
  - El combate, los 5 mapas con sus eventos, la IA, el menú y el Santuario están completos y probados.
  - La progresión y la economía están montadas pero **no se pueden recorrer de principio a fin**: faltan los
    desafíos individuales y las fuentes de Ofrendas (ver F).
- **Arquitectura:**
  - `src/sim/` es una simulación determinista (20 pasos/s, sin DOM).
  - `src/data/` son los datos JSON, validados con zod.
  - `src/economy/` es la economía pura, sin interfaz.
  - `src/matchmaking/` contiene Glicko-2, el emparejamiento y Ranked como biblioteca, todavía sin uso.
  - `src/client/` es la parte visual: PixiJS v8 y menús HTML.
  - Todo es local: no hay servidor.

**Inventario de funcionalidades:**
- **A (implementada y funcional):**
  - Combate.
  - Eventos de los 5 mapas.
  - IA (3 niveles).
  - Colección con su ficha.
  - Santuario: almacén de 10, 3 altares, temporizadores, reclamación manual y aperturas animadas.
  - Ruta de Velaria.
  - Controles de PC y de móvil.
- **B (parcial):**
  - Mejora de Guardianes: funciona, pero la bloquea el desafío.
  - Nivel de cuenta: sube, pero no desbloquea nada.
- **C (diseñada, sin implementar):**
  - Emparejamiento público y Ranked: el código existe, falta el servidor.
- **D (necesitaba correcciones):** ver C (cambios implementados).
- **E (no existe):**
  - Desafíos diarios.
  - Rendimientos decrecientes.
  - Tienda, pase de batalla y trofeos.
  - Rarezas de tropa.
- **F (bloqueada):** desafíos individuales, fuentes de Ofrendas y Ofrendas por rareza de tropa. Dependen de
  decisiones del usuario.

**Problemas críticos encontrados:**
1. **Ningún jugador puede subir un Guardián.** Cada mejora exige un desafío individual y esos desafíos no existen:
   solo se superan con el botón de pruebas.
2. **Después de la Ruta no hay ninguna fuente de Ofrendas, oro ni fragmentos.** La progresión se detiene del todo.
3. Un solo dato mal formado en el guardado borraba **todo** el inventario. **Corregido.**
4. Fugas de memoria gráfica: unos 52 MB por cada partida en Nido. **Corregido.**

## B. Trabajo por departamentos

- **A. Dirección y producción:**
  - Priorizó lo que tiene más impacto y menos riesgo.
  - Integró sin conflictos los cambios que el usuario subió a `main` durante la operación (habilidades y agentes).
  - Mantuvo el registro en `docs/decisiones.md`.
- **B. Diseño y economía:**
  - Hizo el inventario completo y el cálculo de progresión con un script real (100.000 aperturas por tipo).
  - Detectó las discrepancias entre el GDD y los datos y el bloqueo de los desafíos.
  - Documentó el conflicto de las rarezas de tropa. **No cambió ninguna cifra económica.**
- **C. Cliente y jugabilidad:**
  - Corrigió las fugas de memoria y los bucles de animación.
  - Añadió los controles por plataforma y la disposición apaisada.
  - Unificó el código duplicado.
- **D. Backend y datos:**
  - Hizo la simulación idéntica en todos los navegadores.
  - Añadió el registro de partida (semilla + jugadas con su paso exacto) con su prueba de repetición.
  - Hizo la lista de operaciones que tendrá que validar el servidor.
- **E. Interfaz:**
  - Auditó cinco formatos de pantalla en el navegador.
  - Añadió la disposición apaisada para PC y móvil en horizontal.
  - Corrigió la tipografía del Santuario vacío.
- **F. Arte 3D, animación y efectos:**
  - Puso las Ofrendas oficiales en el Santuario, ampliadas con Real-ESRGAN.
  - Hizo las animaciones de apertura de 4 s y corrigió el rendimiento del humo de Ceniza.
- **G. QA:**
  - Hizo las auditorías de seguridad con 9 hallazgos reproducidos.
  - Midió los FPS de cada apertura.
  - Comprobó la doble reclamación, la reentrada, el salto de animación y las varias pestañas.
  - Añadió 7 pruebas nuevas.
- **H. Herramientas y documentación:**
  - Creó el módulo compartido `tools/_esrgan.py`, cuyo resultado es idéntico byte a byte.
  - Hizo la herramienta de entrenamiento de la IA, este informe y la nota de vigencia del GDD.

## C. Cambios implementados

| Cambio | Motivo | Archivos | Pruebas |
|---|---|---|---|
| Guardado robusto: repara campo a campo, hace copia de seguridad `velaria.economy.bak` si el guardado es ilegible, rechaza tipos de Ofrenda heredados, acota cantidades e inicio de las aperturas, hitos de Ruta continuos y quita solo la primera Ofrenda con el mismo identificador | Seguridad: hallazgos 1, 2, 3, 7 y 8 | `src/economy/economy.ts`, `src/client/meta/economy.ts` | `tests/security.test.ts` (6 pruebas) |
| Varias pestañas: el inventario se recarga si otra pestaña guarda | Seguridad: hallazgo 6 (pérdida de progreso) | `src/client/ui/MainMenu.ts` | navegador |
| Fotogramas del dragón compartidos por toda la sesión | Rendimiento: unos 52 MB de memoria gráfica por partida | `render/events/DragonEventView.ts` | navegador y prueba de humo |
| Texturas de los faros y de los mapas preparados liberadas | Fugas de memoria gráfica | `render/FaroView.ts`, `render/BattleRenderer.ts` | prueba de humo |
| Paquete más ligero: solo las imágenes usadas y sprites en WebP sin pérdida (−43 %); fuera una imagen huérfana | 12,7 MB de HTML | `ui/Route.ts`, `ui/sanctuary/Sanctuary.ts`, `render/units/visuals.ts`, `tools/cut-sprites.py`, `assets/sprites/*.webp` | compilación |
| 109 líneas de estilos sin uso eliminadas; `fmt` duplicado unificado (`ui/format.ts`); color de Ceniza coherente; historial validado | Código muerto y duplicado | `styles.css`, `ui/format.ts`, `ui/Collection.ts`, `ui/sanctuary/Sanctuary.ts` | comprobación de tipos y navegador |
| Ampliación Real-ESRGAN en un único módulo | Código copiado en tres herramientas | `tools/_esrgan.py` y `tools/cut-*.py` | salida idéntica byte a byte |
| Simulación idéntica en todos los navegadores (`vlen` con `Math.sqrt` en lugar de `Math.hypot`) | Preparación para el servidor | `src/sim/geometry.ts`, `systems/movement.ts`, `systems/mapEvents.ts` | 118 pruebas |
| Registro de partida (semilla + jugadas con su paso) | Repeticiones, depuración y servidor | `src/client/game/GameSession.ts` | `tests/replay.test.ts` |
| Controles por plataforma y disposición apaisada | Petición del usuario y auditoría de interfaz | `input/platform.ts`, `input/DeployInput.ts`, `styles.css`, `main.ts` | navegador en 5 formatos |
| IA Maestro entrenada por autojuego (18.576 partidas, 0 fallos encontrados) | Petición del usuario | `tools/train-ai.ts`, `src/sim/ai/*` | 51,7 % contra el Maestro anterior; Maestro contra Aprendiz 88 % → 94 % |

## D. Mejoras visuales

- **Santuario:**
  - Usa las Ofrendas oficiales de la Ruta, nítidas.
  - Las aperturas duran 4 s en las elementales, 5 s en la Primordial y 6 s en la Celestial, con las fases del
    vídeo de referencia.
  - La rotura se hace en trozos irregulares de la propia imagen.
  - En el móvil la densidad del lienzo está limitada para mantener la fluidez.
- **Combate:**
  - En PC y en móvil horizontal el campo ocupa toda la altura y la mano queda al lado, con cartas más grandes.
  - En PC la imagen es más nítida, porque se dibuja a la resolución real de pantalla.

## E. Mejoras técnicas

- **Refactorización:** se aplicaron las de C, sin reescribir sistemas que funcionan.
- **Rendimiento:**
  - Corregidas las fugas de memoria gráfica.
  - Paquete más ligero.
  - El bucle de los altares se detiene fuera de pantalla.
- **Seguridad:** guardado robusto y acotado. Lista de operaciones que el servidor deberá validar:
  - aperturas y reclamaciones con la hora del servidor;
  - semillas de las Ofrendas;
  - PX de la Ruta y de la cuenta, calculados con su propia simulación;
  - mejoras, reliquias y desafíos;
  - despliegues (equipo, carta, posición y paso de simulación);
  - resultado de la partida.
- **Riesgo aceptado:** `?pruebas` en la dirección muestra las herramientas de prueba en la versión publicada. Se
  mantiene porque el usuario las usa para probar. Hoy cualquiera puede editar el guardado del navegador de todos
  modos; deberá quitarse en cuanto exista el servidor.

## F. Trabajo pendiente

**Decisiones de diseño del usuario (bloquean trabajo):**
1. **Desafíos individuales:** qué son y cómo se completan. Hoy bloquean todas las mejoras de los Guardianes.
2. **Cómo se consiguen las Ofrendas:** por partida, misiones o temporada, y con qué rendimientos decrecientes.
3. **Rarezas de tropa en las Ofrendas** (tablas 61/25/12/2…):
   - Hace falta un campo de rareza en cada personaje y al menos un personaje legendario y uno mítico. Hoy hay 0 de
     cada uno, así que la Celestial no puede garantizar una legendaria.
   - Hay que decidir qué significa "recibir una tropa" (¿cuántos fragmentos?).
   - Hay que decidir qué pasa con el contenido actual: oro, esencias, reliquias y cosméticos.
4. Si el nivel del Guardián cambia el combate. Si no lo cambia, la normalización de Ranked no hace falta.
5. **Tiempo X de apertura:** provisional 3 h.
6. Catálogo de cosméticos y compensación de los repetidos.
7. Qué pasa al completar la Ruta: ¿hay temporadas?
8. Si las tropas que se están invocando reciben los eventos de arena.
9. Si se reescribe el GDD v0.1: tiene una nota de vigencia.

**Infraestructura y servicios externos:**
- Servidor autoritativo con la misma simulación.
- Cuentas y sincronización entre dispositivos.
- Emparejamiento en línea.
- Pagos (tienda y pase).

**Desarrollo adicional sin bloqueo:**
- Liberar más memoria en los efectos de combate (reutilizar sprites).
- Unificar todas las tablas de colores de Llama en un solo módulo.
- Cargar el dragón solo en Nido.

## G. Validación (resultados reales)

- `npx tsc --noEmit`: sin errores.
- `npx vitest run`: **118 pruebas superadas**, entre ellas 6 nuevas de seguridad y 1 de repetición.
- Prueba de humo en el navegador (menú, Duelo, Colección y partida): sin errores.
- Santuario de principio a fin en el navegador para los 6 tipos: colocar, terminar, reclamar, animación,
  recompensas reales, omitir, doble clic, reentrada y vistas.
- Formatos comprobados: móvil pequeño, móvil, móvil horizontal, tableta y PC. Sin desbordes, y el combate cabe en
  todos.
- **No se pudo probar:**
  - FPS en dispositivos reales: el entorno no tiene GPU; los valores medidos son con dibujo por software.
  - Sincronización real con un servidor: no existe.

## H. Las diez siguientes tareas para una versión comercial

1. **Decidir los desafíos individuales e implementarlos:** desbloquea toda la progresión.
2. **Decidir las fuentes de Ofrendas** (con rendimientos decrecientes) e implementarlas.
3. **Decidir el modelo de rarezas de tropa** y ampliar el catálogo de Guardianes.
4. **Servidor autoritativo** con la simulación actual, aprovechando el registro de partida que ya existe.
5. Cuentas y guardado en la nube (sustituir el almacenamiento del navegador).
6. Emparejamiento y Ranked en línea (la biblioteca ya está).
7. Investigar en un móvil real el fallo de arranque; las fugas de memoria corregidas podrían ser la causa.
8. Tienda y pase de batalla, sin ventajas en Ranked.
9. Rendimiento de los efectos de combate (reutilizar sprites).
10. Actualizar el GDD al diseño vigente.
