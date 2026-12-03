# VELARIA — Auditoría de consolidación de la beta (diciembre 2026)

Informe sin cambios en el juego: solo se ejecutaron pruebas, simulaciones y revisiones. Las cifras proceden de comandos ejecutados en esta sesión; lo que no se ha podido comprobar se marca como **sospecha** o **pendiente**.

## 1. Estado general
- **Pruebas** (`npm test`): 18 archivos, **146 pruebas superadas**.
- **Tipos** (`npm run typecheck`): 0 errores.
- **Datos** (`npm run validate-data`): OK, 9 personajes: 6 Guardianes, Retoño, Hollín y Atalaya.
- **Navegador**, sin errores de consola:
  - Recorrido completo de todas las opciones en móvil, PC y móvil girado.
  - 880 pulsaciones al azar con 4 partidas seguidas.
- **Equilibrio** (`npm run meta`): 180 partidas IA contra IA.
- **Comandos existentes en `package.json`**: dev, build, build:artifact, typecheck, test, validate-data, balance, meta, matchmaking. `npm run test`, `build`, `meta` y `validate-data` existen y funcionan.
- **Valoración**: la base es estable y no hay fallos críticos que rompan partidas. Los riesgos reales están en tres frentes:
  - El equilibrio de dos Guardianes.
  - El ritmo de la economía con el límite de altares.
  - La persistencia local, manipulable.

## 2. Arquitectura y código
- **Lo que está bien:**
  - La separación es limpia: `src/sim` (determinista, sin DOM), `src/economy` (pura y con pruebas), `src/data` (validado con zod), `src/client` (dibujo e interfaz).
  - La simulación guarda semilla y registro de jugadas: sirve para repeticiones y para un futuro servidor.
- **Confirmado (problema de mantenimiento):**
  - `src/client/ui/MainMenu.ts` tiene ~650 líneas y mezcla navegación, compras, Santuario, Ruta y ventanas.
  - Las capas CSS se superponen: `styles.css` (antigua), `kit.css` y `screens.css`. Muchas reglas `!important` corrigen estilos anteriores. Funciona, pero cada cambio visual cuesta más.
- **Confirmado:** quedan dos sistemas de apertura de Ofrendas.
  - El 3D (`ui/sanctuary/three/`, three.js) ya no se usa por defecto; solo se activa con `?con3d`.
  - Sigue dentro del paquete publicado y pesa.
- **Sospecha:** el archivo publicado pesa ~10,9 MB porque mapas, sprites e imágenes van incrustados. Conviene medir el tiempo de carga en un móvil real.
- **No se han encontrado** dependencias circulares que rompan la compilación. No hay datos de reglas duplicados: los números de combate viven solo en `src/data` y los de economía solo en `src/economy/config.ts`.

## 3. Errores y problemas técnicos
| # | Problema | Archivo | Evidencia | Prioridad |
|---|---|---|---|---|
| T1 | El progreso (oro, diamantes, Ofrendas, niveles, trofeos) vive en el navegador y se puede editar a mano | `client/meta/economy.ts`, `profile.ts` | Se guarda en `localStorage`; `sanitize` solo evita valores imposibles, no trampas | Alta (crítica antes de pagos reales) |
| T2 | Cerrar el navegador en mitad de una partida evita la penalización por abandonar | `App.ts` | La penalización solo se aplica al pulsar "Abandonar" | Media |
| T3 | Trabajo sin terminar: nueva estética de Progresión (salón con columnas, estandartes, pendones) y vista a lo ancho en PC | `ui/screens.ts`, `screens.css`, `MainMenu.ts` | Hecho y probado en el navegador, pendiente de tu revisión | Media |
| T4 | El 3D de Ofrendas sigue en el paquete sin usarse | `ui/sanctuary/three/` | Solo con `?con3d` | Baja |
| T5 | El bando de abajo ganó 100 de 180 partidas IA contra IA | `docs/meta-report.md` | Puede ser azar (la prueba en espejo es simétrica, salvo Ombú por sus Retoños aleatorios) | Sospecha: hacen falta 1.000+ partidas |

## 4. Equilibrio de los seis Guardianes
Datos de `npm run meta`, todas las arenas. "% ganador" = porcentaje de veces que la carta jugada estaba en el bando que ganó.

| Guardián | Coste | Daño/Lumbre | Faros/carta | Vida media | % ganador | Diagnóstico |
|---|---|---|---|---|---|---|
| Ombú | 5 | 103 | 28 | ~26 s | **56 %** | Fuerte por aguante, no por daño |
| Nerea | 4 | **454** | **264** | ~25 s | 55 % | La más eficiente con diferencia |
| Pira | 4 | 255 | 101 | ~19 s | 52 % | Equilibrada |
| Vey | 3 | 336 | 39 | **~9 s** | 45 % | Muere demasiado pronto |
| Kaelo | 4 | 367 | 57 | ~16 s | 44 % | Recibe mucho daño (~1.660 por carta) |
| Brontar | 6 | **129** | **378** | ~30 s | **41 %** | Su Lumbre rinde poco |

1. **Brontar (41 %)**
   - **Causa probable:** cuesta 6, solo ataca estructuras y es lento. Cuando llega a los faros, la defensa ya le ha quitado mucha vida. Su congelación al morir suele activarse demasiado tarde.
   - **Opciones:**
     - (a) Coste 5: el efecto más directo.
     - (b) Que la onda al perder vida también ralentice.
     - (c) Velocidad "media".
   - **Consecuencia:** la (a) puede volverlo dominante en la Noche Cerrada, cuando la Lumbre se recarga al doble.
   - **Prueba antes de aplicar:** `npm run balance` y `npm run meta` con cada opción por separado.
2. **Ombú (56 %)**
   - **Causa:** los Retoños cada 6 s y los tres al morir distraen a las defensas. Su valor crece cuanto más tiempo vive.
   - **Opciones:** Retoños cada 7-8 s, o dos al morir en vez de tres.
   - **Consecuencia:** se vuelve más débil en defensa.
3. **Nerea (55 %)**
   - **Causa:** el alcance largo le permite hacer más daño por Lumbre que nadie (454), incluso tras el −10 % de alcance.
   - **Opción:** −5-8 % de daño o de vida. Mejor no tocar más el alcance, que es su identidad.
4. **Vey (45 %)**
   - **Causa:** 760 de vida. Tras su salto queda rodeada y vive ~9 s. El +10 % de velocidad no lo ha cambiado.
   - **Opción:** +10-15 % de vida, o un escudo breve tras el salto. La segunda es una mecánica nueva y necesita tu aprobación.
5. **Kaelo (44 %)**
   - **Causa:** es el que más daño recibe por carta.
   - **Opción:** +8-10 % de vida.
6. **Pira (52 %)**: sin cambios recomendados.

**No se ha modificado ninguna estadística.**

## 5. Eventos ambientales
- **Reglas comprobadas en el código** (`mapEvents.ts`):
  - Intervalo aleatorio de 10 a 40 s y máximo de 4 activaciones, iguales para todos los eventos.
  - El daño del Aliento se aplica una sola vez, a los dos bandos, en el instante del impacto (`DRAGON_IMPACT_AT`), sincronizado con la animación.
  - Hay pruebas específicas en `tests/dragon.test.ts`, `arenas.test.ts` y `sim.test.ts`.
- **Las tropas que están apareciendo** (su segundo de invocación) no reciben el efecto de los eventos. Sigue siendo provisional: **decisión pendiente**.
- **Impacto medido** (180 partidas):

| Evento | Muertes que causa | Daño que causa | Lectura |
|---|---|---|---|
| Niebla tóxica (Ceniza) | 9 % (257 de 2.790) | 10 % del total | Con diferencia el más decisivo. Las partidas en Ceniza duran más (206 s de media) y acaban más en Noche Cerrada (10 de 30) |
| Ámbar, Jade, Cobalto, Nido | 1–3 % | 2–6 % | Impacto pequeño |

  Lo que no se ha medido: cuántas tropas sobreviven con muy poca vida, ni el efecto de cada evento por afinidad. Hace falta un contador nuevo en el informe del meta.
- **Contradicción del Aliento del Dragón**:
  - El código y la documentación usan daño base **40 %** de la vida máxima. Lo pediste tú en diciembre ("dobla el daño del dragón"), en `docs/decisiones.md`.
  - Tu nueva indicación dice **20 %** (Ámbar 1 %, Ceniza 2 %, Cobalto 6 %, Jade 8 %).
  - **Necesito que confirmes cuál vale.** Hasta entonces no lo cambio.

## 6. Economía y progresión
- **Tablas comprobadas por pruebas:**
  - Costes de mejora (4.620 fragmentos por Guardián hasta el nivel 15).
  - Probabilidades de Ofrendas y de la Ofrenda por victoria (90/8/2), diamantes y Primordial con 3 cartas.
  - Conversión a oro de los fragmentos sobrantes en el nivel 15 (15 de oro por fragmento).
  - Reliquias, misiones, tienda y trofeos.
  - Sin duplicación: abrir dos veces la misma Ofrenda no da nada.
- **Simulación de ritmo.** Cálculo con las tablas reales: media por victoria ≈ 243 de oro y ≈ 51 fragmentos, repartidos entre 6 Guardianes. Días para llevar **los 6 Guardianes** a cada nivel:

| Perfil | Partidas/día | Nivel 3 | Nivel 5 | Nivel 8 | Nivel 15 |
|---|---|---|---|---|---|
| Ocasional (45 % de victorias) | 3 | 25 días | 136 días | 458 días | ~7 años |
| Activo (50 %) | 10 | 7 | 37 | 125 | ~2 años |
| Muy activo (55 %) | 25 | 2 | 13 | 46 | ~8 meses |
| Con suerte o compras (60 %) | 10 | 6 | 31 | 105 | ~1,6 años |

  En todos los perfiles el freno es el **oro**, no los fragmentos.
- **Problema confirmado: los altares limitan el ritmo real.** Hay 3 altares y una elemental tarda 3 h en abrirse (el "X" provisional). Así, como mucho se abren ~24 Ofrendas al día, y ~6-9 para quien no entra cada 3 h. El jugador muy activo llena el almacén y cobra 20-25 de oro en lugar de la Ofrenda: su progreso real es mucho más lento que en la tabla. Hay que decidir el tiempo X definitivo.
- **Decisión pendiente (pago):** los diamantes compran Ofrendas y "Abrir ya", y eso acelera los niveles. Hoy no da ventaja porque **el nivel aún no cambia el combate**. Si en el futuro lo cambia, la tienda daría ventaja por pagar. Hay que decidirlo antes de activar pagos.
- **Transparencia:** la vista Probabilidades del Santuario muestra los rangos y porcentajes reales de cada Ofrenda, incluidos los diamantes y las 3 cartas de la Primordial.

## 7. Preparación para el juego en línea
- **Ya preparado:**
  - Simulación determinista, con semilla y registro de jugadas. Un servidor puede repetir la partida y comprobar el resultado.
  - Economía en funciones puras, sin DOM. Se pueden llevar al servidor sin reescribirlas.
  - Las Ofrendas se abren con su semilla fija, así que el resultado se puede verificar.
- **Riesgo (manipulación):** oro, diamantes, fragmentos, Ofrendas, niveles y trofeos se editan desde el navegador. El reloj de confianza solo evita trucos de hora.
- **Propuesta, sin implementar en la beta:**
  1. Servidor autoritativo con la misma `src/economy` y `src/sim`.
  2. El cliente envía *acciones* ("abrir altar 1", "comprar pack"), nunca saldos.
  3. Las partidas en línea se validan reproduciendo el registro.
  4. Pagos solo con recibo verificado por el servidor.
  5. Conviene ya ahora identificar cada guardado con un id de cuenta y una versión, para poder migrarlo.

## 8. Interfaz y experiencia
- **Pantallas con buen acabado:**
  - Inicio (maqueta), Colección y ficha, Santuario, Ruta, Misiones y Tienda.
  - Victoria, Derrota y Pausa.
  - Progresión: nueva, en revisión.
- **Más débiles o alejadas de la referencia:**
  1. **Pantalla de carga**: no sigue tu nueva referencia (`docs/referencias/carga/pantalla-de-carga.webp`).
  2. **Iconos de Progresión**: los he dibujado yo. Quieres los de tu referencia, pero esa imagen llegó solo al chat y **no está como archivo en el proyecto**; para usarlos tal cual necesito que la adjuntes como archivo (PNG).
  3. **Ofrendas en alta calidad**: tus 6 imágenes nuevas tampoco llegaron como archivo.
  4. Ajustes y Duelo, aceptables.
  5. Con el móvil girado, el menú vertical se ve pequeño.
- **No medido:** rendimiento con GPU real (este entorno no tiene).

## 9. Inconsistencias documentales
- `CLAUDE.md` dice "apertura 3D… con respaldo 2D (`?sin3d`)". Ahora es al revés: 2D por defecto y 3D con `?con3d`.
- Aliento del Dragón: 40 % en código y documentos frente a 20 % en tu nueva indicación (ver punto 5).
- Los recuentos de pruebas de informes antiguos (118, 140, 142) son históricos. El real hoy es **146**.
- `docs/GDD-v0.1.md` no recoge diamantes, trofeos, misiones, abandonar ni la Ofrenda por victoria. Están solo en `docs/decisiones.md`.

## 10. Mejoras futuras (fuera de la beta)
- Códice de Guardianes.
- Repeticiones de partidas: el registro ya existe.
- Logros y estadísticas avanzadas.
- Mapa del mundo de Velaria.

## 11. Problemas por prioridad
| Prioridad | Problema | Solución recomendada | Dificultad |
|---|---|---|---|
| Crítica | Ninguno confirmado que rompa partidas o pierda datos | — | — |
| Alta | Equilibrio de Brontar (41 %) y Ombú (56 %) | Probar las opciones del punto 4 con balance y meta | Baja |
| Alta | Daño del Dragón contradictorio (40 % frente a 20 %) | Tu confirmación; luego, cambio de una línea y pruebas | Baja |
| Alta | Persistencia manipulable (antes de pagos reales) | Arquitectura del punto 7 | Alta (fase en línea) |
| Alta | El tiempo de apertura X (3 h, provisional) frena a los jugadores activos | Decidir X con la tabla del punto 6 | Baja |
| Media | Nerea muy eficiente; Vey y Kaelo débiles | Ajustes pequeños de vida o daño, con datos | Baja |
| Media | Pantalla de carga según la nueva referencia | Implementarla (encargo ya recibido) | Media |
| Media | Estética del salón en el resto de menús e iconos oficiales | Necesito tus imágenes como archivo | Media |
| Media | Penalización por abandonar al cerrar el navegador | Guardar "partida en curso" y cobrar al volver | Baja |
| Media | `MainMenu.ts` y capas de CSS acumuladas | Dividir por pantallas, sin cambiar el diseño | Media |
| Baja | Quitar el 3D sin uso del paquete | Carga bajo demanda o eliminarlo, con tu permiso | Baja |
| Baja | Documentación desfasada (punto 9) | Actualizar CLAUDE.md y GDD | Baja |

## 12. Plan de acción recomendado
1. **Fase 1 — Decisiones tuyas, sin código:**
   - Daño del Dragón (20 % o 40 %).
   - Tiempo X de apertura.
   - Opciones de equilibrio para Brontar y Ombú.
   - Si el nivel de Guardián cambiará el combate.
   - Si los eventos afectan a las tropas que están apareciendo.
2. **Fase 2 — Equilibrio:** aplicar los cambios aprobados de uno en uno, con `balance` y `meta` antes y después (1.000+ partidas para el sesgo de lado).
3. **Fase 3 — Estabilidad:** penalización al cerrar el navegador y documentación al día.
4. **Fase 4 — Presentación:** pantalla de carga de la referencia y estética del salón en todos los menús, con tus iconos oficiales.
5. **Fase 5 — Antes de pagos o juego en línea:** servidor autoritativo (punto 7).
