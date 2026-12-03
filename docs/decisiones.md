# Registro de decisiones

## Etapa 1 — porción vertical (6 personajes)

| Decisión | Motivo |
|---|---|
| Tecnología: TypeScript + PixiJS + Vite, simulación separada del dibujo | Funciona en móvil y ordenador; la misma simulación servirá para el servidor en línea, las repeticiones y el simulador de balance |
| La simulación usa casillas de borde a borde: "cuerpo a cuerpo" = alcance 0,4-0,7 | En el GDD el cuerpo a cuerpo figuraba como alcance 1 (de centro a centro) |
| **Faros más débiles:** Gran Faro 3800 → 2800 de vida y 105 → 80 de daño; Faroles 2200 → 1500 y 90 → 60 | Con los valores del GDD, el 81 % de las partidas de IA llegaban a la prórroga y caían 0,33 faros por partida. Con los nuevos: 36 % de prórrogas y 2,07 faros por partida (Maestro contra Maestro) |
| **Caldera de Brontar:** 120 → 80 de daño | Los Hermanos Hollín, diseñados como respuesta a Brontar, perdían claramente sus duelos. Sigue habiendo ventaja de Brontar en duelos de presupuesto igual (+0,24); pendiente de validar con personas |
| Mazo de prueba de 6 cartas (4 en mano + 2 visibles) | Solo hay 6 personajes; con 8 el ciclo será más lento |
| Ascuas y Resonancia, para la Etapa 2 | Según la hoja de ruta: primero que el combate base se sienta bien |
| Arena 01 "Santuario de la Ascua" basada en la referencia aportada | Ver docs/arte-arena-01.md |

Advertencia: las IAs con el mismo mazo son más defensivas que las personas. Las cifras de partidas completas son un indicador, no la verdad. El siguiente paso de balance son pruebas con jugadores.

## Mapas HD-2D y plantel principal

| Decisión | Motivo |
|---|---|
| Los 4 mapas son las imágenes de referencia, sin modificar | Petición explícita: deben ser exactamente esas imágenes |
| Proyección por tramos entre la simulación (simétrica) y cada imagen | En las imágenes, los faros de abajo están más cerca del río que los de arriba. Mover la lógica para calcarlo daría ventaja a un jugador |
| Tratamiento HD-2D horneado: resplandor + desenfoque de cámara + viñeta + luces aditivas | Estilo pedido (HD-2D tipo remake) sin coste por fotograma en móvil |
| Los faros están pintados en la imagen; al caer, su luz se apaga y quedan humo y escombros encima | No se puede borrar una parte de la imagen. Con sprites de faro separados (intacto/dañado/ruina) se resolvería del todo |
| Plantel principal: Kaelo, Pira, Nerea, Brontar, Ombú, Vey | Ilustración de referencia del plantel. Hermanos Hollín y Atalaya se quedan en los datos, fuera del mazo |
| **Brontar pasa a la Llama Cobalto** (gólem de piedra y hielo) | Así aparece en la ilustración. Su habilidad se llama ahora "Corazón de escarcha" (mismos números) |
| Ombú y Vey implementados: Retoños periódicos y al morir; invisibilidad hasta el primer golpe y salto al tirador más cercano | Diseño del GDD |
| Se elimina la hierba dibujada por código | Los mapas ya la traen pintada |

## Menú principal (maqueta aprobada)

| Decisión | Motivo |
|---|---|
| El menú usa la maqueta como imagen base (`assets/ui/menu-base.webp`) con las zonas pulsables encima, en sus coordenadas exactas | Petición: el menú debe ser exactamente la maqueta |
| `tools/clean-menu.py` borra de la maqueta los textos de ejemplo (nombre, monedas, pase, cofre, avisos) | Para mostrar encima los datos reales del juego |
| Adaptaciones a lo que existe: monedas → victorias, faros apagados y partidas; Pase → **Ruta de Velaria** (niveles reales por experiencia); Cofre → **Hito de faros**; Evento → **arena seleccionada** (carrusel de los 4 mapas); Buzón → novedades de la versión | No hay economía todavía; no se muestran cifras inventadas |
| Arena clasificatoria, Misiones y Tienda marcadas como "Próximamente" | Dependen del juego en línea y de la economía |
| Retratos de los 6 Guardianes recortados de la ilustración del menú | Arte real en cartas y Colección; las figuras del combate siguen siendo provisionales hasta tener sprites con fondo transparente |
| Movimiento: luciérnagas, pétalos, antorchas, destellos, brillo en Jugar; cada tipo de botón tiene su efecto de clic | Petición: que los clics se animen con cosas distintas y que todo tenga movimiento. Se desactiva con "reducir movimiento" del sistema |
| Perfil local (nombre, nivel, estadísticas) en el navegador | Sin servidor todavía; `meta/profile.ts` será el punto de sincronización |

## Sprites definitivos y animación

| Decisión | Motivo |
|---|---|
| Sprites de Pira, Kaelo, Nerea, Ombú y del gigante de escarcha (nuevo **Brontar**) en `assets/sprites/`, preparados con `tools/cut-sprites.py` | Arte entregado. Las imágenes ya traían transparencia y se conserva |
| Animación procedimental sobre un único sprite: reposo (respiración), andar (rebote, inclinación, polvo en cada paso), anticipación mientras recarga, golpe o disparo con estilo propio (tajo, golpe al suelo, arco, lanzamiento, puñalada) y sacudida al recibir daño | No hay hojas de animación por fotogramas. Si llegan, sustituyen a esto sin tocar el resto |
| Proyectiles con altura y arco (las bolas de fuego más bombeadas, las flechas más tensas), girando con su trayectoria, con estela y con lanzamiento e impacto propios | Petición: animar los disparos al lanzarse, en vuelo y al impactar |
| Muerte con física: el sprite se parte en 24 trozos que salen despedidos, rebotan, ruedan y se desvanecen, más el rastro de su Llama (ascuas, esquirlas de hielo, hojas o humo de sombra) | Petición: física en las muertes |
| Sprite de Vey integrado (puñalada doble y muerte en humo de sombra) | Llegó como archivo en una segunda entrega |
| **Animación por malla deformable** (rejilla de 7 × 11 vértices por figura) en lugar de mover el sprite entero | Petición: movimiento más profesional. Las piernas alternan zancada y elevación, la cadera baja al apoyar, el torso contrarrota, el pelo y la capa se arrastran con muelles (con rebote al frenar y tras cada golpe), el pecho respira y la parte alta ondea con el viento. Los ataques doblan la figura en vez de girarla rígida |
| Figuras algo más pequeñas (factor de tamaño 1,35 → 1,1) | Petición |
| **Invocación distinta por Llama** en dos tiempos: círculo rúnico en el suelo con partículas durante el segundo de despliegue, y entrada y explosión final al llegar. Ámbar: estrella de fuego, columna de llamas, cae del cielo y aterriza en una explosión de ascuas. Cobalto: copo de nieve, picos de hielo que brotan, se cristaliza de blanco y suelta esquirlas. Jade: flor de hojas, espiral de hojas y pétalos, brota del suelo con un rebote. Ceniza: pentagrama, humo que converge como un portal, se materializa parpadeando entre sombras | Petición: efecto al poner cada personaje, diferente según su elemento. Las invocaciones de Ombú (Retoños) usan el efecto de Jade a menor escala |

## Efectos de ataque con nombre y arranque más robusto

| Decisión | Motivo |
|---|---|
| Ataques según la hoja de efectos: **Corte Solar** (Kaelo: tajo ígneo de dos capas, estallido de luz y piedras), **Bomba de Brasa** (Pira: el farol se aviva, cola de cometa, explosión con nube de fuego que se vuelve humo), **Flecha Glacial** (Nerea: estela azul con destellos, pinchos de hielo al impactar), **Impacto Rúnico** (Brontar: barrido azul y picos de hielo que rompen el suelo), **Liana Viviente** (Ombú: latigazo verde, lianas girando y raíces que brotan), **Daga Umbría** (Vey: combo de tres cortes y estallido de sombra) | Referencia entregada (`docs/referencias/efectos-ataque.webp`). Son solo visuales |
| Las mecánicas que sugiere la hoja (pinchos de Nerea en área, enraizar de Ombú, efecto de sombra de Vey) **no se han aplicado** | Cambian el equilibrio y el diseño aprobado; quedan propuestas para decidir |
| Pantalla de carga al empezar partida, respaldo sin efectos HD-2D si el dispositivo falla, aviso visible con el texto de cualquier error, recuperación ante la pérdida del contexto gráfico, densidad de dibujo limitada a 2× y efectos ligeros por defecto en dispositivos modestos | Informe: la partida no cargaba en el dispositivo del jugador (no reproducible en emulación) |

## Faros vivos (daño y derrumbe)

| Decisión | Motivo |
|---|---|
| Cada faro se **recorta de la propia imagen del mapa** (con bordes suaves) y se pone encima en su sitio exacto: mientras no pasa nada es idéntico al mapa | Permite moverlo y dañarlo sin redibujar los mapas (decisión del usuario) y sin esperar sprites de faro separados |
| Al recibir golpes: sacudida, destello y esquirlas de piedra | Petición: mejorar el arte; que los faros reaccionen |
| Daño por tramos de vida: **dañado** (≤ 66 %: grietas, humo gris y chispas) y **muy dañado** (≤ 33 %: más grietas, más oscuro, inclinado, fuego y columna de humo negro con brasas) | Lectura rápida del estado sin mirar la barra |
| **Derrumbe**: retumba medio segundo, la parte alta se parte en 30 trozos con física, queda el muñón roto y oscurecido con escombros y hollín, y humo que va menguando | Sustituye a la mancha de humo negro anterior |
| El hueco del faro caído se rellena con el suelo del lado interior del mapa, **reflejado** | Para que no se siga viendo el faro pintado debajo. Con mapas sin faros pintados y sprites de faro del usuario se podría sustituir |
| Los recortes se componen en un lienzo 2D (no con máscaras de la tarjeta gráfica) | Las máscaras de GPU no se aplicaban bien con el reflejo y fallan en algunos móviles |
| Solo visual: la simulación no cambia, no hace falta pasar el equilibrio | — |
| **Menos humo** en faros dañados y en ruinas: la mitad de tamaño, mucho más transparente, menos frecuente y de vida más corta; las ruinas solo humean 4 s y luego sueltan alguna voluta suelta | Petición del usuario: el humo tapaba demasiado la vista |

## Colección de Guardianes (plantilla oficial)

| Decisión | Motivo |
|---|---|
| Nueva pantalla de Colección según `docs/referencias/coleccion.webp`, **plantilla oficial para todos los Guardianes futuros** | Petición y recomendación del usuario |
| Cada carta muestra siempre **coste de Lumbre, Vida y DPS**; al pulsarla se abre la **ficha ampliada** (ilustración grande, nombre, Llama y clase, descripción, habilidad, Vida, daño por golpe, DPS, alcance, a qué ataca y coste). Se pasa de Guardián con flechas, puntos, deslizando el dedo o con el teclado | Especificación del usuario |
| Todas las cifras se calculan de los datos reales (`src/data/characters`, `rules.json`); no hay números escritos a mano | "Que sea tal y como en el juego": si cambia el equilibrio, la Colección cambia sola |
| Lo que antes era solo texto ahora lleva número: alcance en casillas ("Cuerpo" si es cuerpo a cuerpo), **cadencia** (segundos entre golpes), **velocidad** (Lenta/Media/Rápida con casillas por segundo de `rules.json`) y **radio del área** (Pira). No se ha cambiado ningún número de combate | Petición: numerar lo que no tenía cifra, sin inventar ni tocar el equilibrio |
| Ilustraciones recortadas de la referencia con `tools/cut-cards.py` → `src/client/assets/cards/<id>.webp` (sin marco ni cifras; se borra la insignia de coste). Marcos, insignias y cifras se dibujan en la interfaz con el color de cada Llama | Así un Guardián nuevo solo necesita su JSON y su ilustración (si falta, se usa su retrato) |

## Eventos ambientales de las arenas — 01: Cobalto, CONGELACIÓN (diseño oficial)

Referencia: `docs/referencias/evento-cobalto.webp`. Lógica: `src/sim/systems/mapEvents.ts`. Efectos: `src/client/render/FrostEventView.ts`. Pruebas: `tests/frost.test.ts`.

| Decisión | Motivo |
|---|---|
| Solo en la arena Cobalto (`biomes.ts` → `mapEvent: 'frost'`). Temporizador aleatorio con generador propio (sembrado desde la semilla de la partida): primera activación a los 10–40 s, cada siguiente 10–40 s después del inicio de la anterior, máximo 4 | Reglas del usuario. El generador propio evita que el evento cambie el resto de tiradas de la partida |
| Secuencia: Aviso 0–0,5 s · Carga 0,5–1 s · Expansión 1–1,5 s · Congelación 3 s · grietas en el último 0,6 s · recuperación hasta 5 s | Lámina de referencia |
| La onda es **lógica**: su radio crece paso a paso desde el centro y congela a cada tropa en cuanto la alcanza; el dibujo sigue ese mismo radio | "La aplicación debe hacerse por la lógica, no por la animación" |
| Congelada = `frozenTicks` (60 pasos exactos = 3,0 s): no se mueve, no apunta, no ataca (su recarga queda en pausa), no usa habilidades (ninguna, tampoco las que se disparan al recibir daño o al morir) y no se la puede empujar | Reglas del usuario; "morir congelada no activa habilidades" confirmado por el usuario |
| Inmunes: tropas de Llama Cobalto (se mira la Llama real del personaje). Afecta a los dos jugadores. No afecta a faros | Reglas del usuario |
| **Provisional**: las tropas que aún se están invocando (su segundo de aparición) no se congelan, igual que no se las puede atacar | Pendiente de que el usuario indique la regla (eligió "otra opción" sin texto) |
| Una tropa ya alcanzada no se vuelve a congelar en la misma activación; no se acumula | Requisito técnico |
| Fuera de Cobalto el juego es idéntico: el informe de equilibrio sale igual byte a byte | Comprobado con `npm run balance` antes y después |
| **Arreglo**: las figuras (mallas deformables) ya no se agrupan con otras al dibujarse y el tinte se aplica al contenedor | Fallo de PixiJS: teñir una malla agrupada (golpe, ralentización, invocación) la convertía en rayas por la pantalla. Lo destapó la Congelación |
| El frío tiñe la imagen del mapa y los faros, no a los personajes | Una capa extra a pantalla completa también provocaba el fallo anterior, y así las figuras se reconocen mejor |

## Eventos ambientales — sistema común y eventos 02 (Ámbar), 03 (Ceniza) y 04 (Jade) (diseño oficial)

Láminas de referencia entregadas por el usuario en el chat (las de Ámbar, Ceniza y Jade no se guardaron como archivo; la de Cobalto está en `docs/referencias/evento-cobalto.webp`). Demostraciones de las seis fases de cada evento: `docs/demos/`.

| Decisión | Motivo |
|---|---|
| **Un solo sistema** (`src/sim/systems/mapEvents.ts`): temporizador común (10–40 s, generador propio, máximo 4), registro de activaciones, inmunidad por Llama (`isImmuneTo`) y "ya alcanzadas" para no aplicar nada dos veces. Cada evento solo añade su regla. Efectos visuales con una base común (`src/client/render/events/ArenaEventView.ts`) | Petición: reutilizar Cobalto y no duplicar código |
| Cada arena su evento (`biomes.ts`): Ámbar → `quake`, Cobalto → `frost`, Ceniza → `fog`, Jade → `roots` | Reglas del usuario |
| **Terremoto (Ámbar)**: en el instante del impacto (1,0 s) cada tropa pierde de golpe el **25 % de su vida actual**, calculado para todas antes de aplicar nada, una sola vez, por la vía normal de daño (números, barras y muertes como siempre). Sin inmunidades. Secuencia visual 2 s: aviso, carga (grietas ámbar), impacto (onda), daño, disipación, recuperación | Reglas del usuario |
| **Niebla tóxica (Ceniza)**: al empezar (0,5 s) se apunta el 50 % de la vida de cada tropa y se reparte en **100 pasos exactos (5 s)**; el último paso aplica el resto exacto, así nunca se pierde ni más ni menos. Pueden moverse, atacar y usar habilidades. Ceniza inmune (aura violeta). Solo las tropas presentes al empezar | Reglas del usuario; "solo las presentes al inicio" confirmado por el usuario |
| **Raíces (Jade)**: al atrapar (1,0 s) cada tropa queda **inmóvil 100 pasos (5 s)** (no anda ni la empujan) y su recarga avanza a **mitad de ritmo**, así tarda el doble entre golpes (1,7 s → 3,4 s) sin tocar su daño ni su intervalo base; al soltarse recupera su ritmo exacto. Puede atacar y usar habilidades. Jade inmune | Reglas del usuario |
| Las tropas que aún se están invocando no se ven afectadas por ningún evento (como con los ataques) | **Provisional**: pendiente de que el usuario indique la regla |
| Arreglo: los muelles de la animación (capa, pelo, inclinación) tienen tope y subpasos | Con muchos golpes en el mismo fotograma (terremoto, área) o fotogramas lentos, las figuras se estiraban |
| Fuera de los eventos el combate es idéntico: el informe de `npm run balance` sale igual | Comprobado antes y después |

## Revisión general: desenfoque, sombras, IA y meta (≈ 900 partidas IA contra IA)

Herramienta nueva: `npm run meta` → `docs/meta-report.md` (15 + 15 partidas por arena y por dificultad, con estadísticas por Guardián y por evento).

| Decisión | Motivo |
|---|---|
| **Fuera el desenfoque de cámara** (tilt-shift) del mapa | El usuario veía borrosa la mitad rival y pidió quitarlo. Queda solo el resplandor de las luces |
| Humos de Pira (cada disparo), Vey (cada golpe, al morir y al saltar) y caída de faros: más claros, más pequeños y más cortos | Dejaban manchas casi negras de ~200 px en el campo ("sombras donde no deben") |
| **IA: dificultad +20 % aprox.** Piensa un 20 % más rápido, coloca con más precisión, apoya sus empujes y contraataca, y saca a sus tanques en cuanto puede pagarlos | Petición del usuario. Cada nivel gana a su versión anterior en 62–72 % de 100 partidas |
| **IA: arreglo**: con la Lumbre llena jugaba siempre la carta más barata y defendía unidad a unidad nada más cruzar el río | Brontar y Ombú se jugaban 5 veces menos que el resto (las caras se atascaban en la mano) y el Aprendiz ganaba al Maestro (64 %). Ahora Maestro > Guardián > Aprendiz y las IA esperan a que la amenaza entre en su campo (con ayuda de los faros) |
| Equilibrio: **Nerea** daño 230 → 210 · **Pira** daño 150 → 165 · **Kaelo** vida 1.500 → 1.600 y daño 170 → 185 | Nerea era la que más daño por Lumbre hacía (≈ 370) y la que más castigaba faros; Pira la que menos (≈ 200); el bando de Kaelo ganaba solo el 41–44 %. Tras el cambio: Pira 241, Kaelo 302, Nerea sigue arriba (≈ 385 por Lumbre, pero su bando gana el 53 %) |
| No es un fallo: la "ventaja del jugador de abajo" de 57 % | Con 200 partidas y semillas equivalentes sale 51 % / 49 %. Era ruido estadístico |
| A vigilar: **Ombú** (su bando gana el 63–67 % de las veces que se juega; el daño de sus Retoños no se cuenta en sus cifras) y **Niebla tóxica** (11–12 % de todas las muertes en Ceniza) | Se deja como está: Ombú se juega poco y la Niebla tiene reglas fijadas por el usuario |
| Los eventos de daño llevan ahora quién lo causa (`sourceId`) | Para medir el meta; no cambia la partida |

## Menú: botón ✕ para cerrar

| Decisión | Motivo |
|---|---|
| Todas las pestañas (Colección, Progresión, Misiones, Tienda) y ventanas (Duelo, Ajustes, Novedades) tienen un botón ✕ dorado arriba a la derecha; también se cierran con Escape. La ✕ de las pestañas vuelve a Inicio | Petición del usuario: no había forma visible de cerrar |
| El texto de Ajustes pasa a "Efectos de luz y clima" | Ya no hay efectos de cámara (desenfoque quitado) |

## Vida de los mapas (animaciones de ambiente)

Código: `src/client/ambient/features.ts` (qué hay y dónde, en píxeles de cada imagen) y `src/client/ambient/AmbientFeatures.ts` (cómo se anima). Captura: `docs/demos/vida-de-los-mapas.webp`.

| Decisión | Motivo |
|---|---|
| Animación anclada a lo que ya está pintado en cada mapa: **cascadas** (corrientes de luz que bajan, gotas, bruma y ondas en la base), **cascadas heladas** (destellos y bruma fría), **braseros y antorchas grandes** (luz que parpadea y chispas), **cristales** (brillo que late y destellos), **portales y runas** (motas en espiral), **chimeneas** (humo que arrastra el viento), **árboles** (hojas o pétalos que caen de su copa) | Petición: más animaciones de ambiente y de más calidad. Los mapas no se redibujan |
| Además: **destellos en el río** (los cuatro), **mariposas** (Ámbar y Jade), **bandadas de pájaros** (Ámbar y Cobalto) o **murciélagos** (Ceniza), **rayos de sol** en diagonal (Ámbar y Jade), **ráfagas de viento con nieve** (Cobalto) y **halo del eclipse** (Ceniza) | Identidad propia para cada arena |
| Todo en píxel (texturas diminutas escaladas sin suavizar y posiciones en la rejilla de 4 px) salvo luces y brumas, que son suaves | Mantener el pixel art HD-2D |
| Solo visual, con su propio azar; en "efectos ligeros" se reduce al 40 % y sin rayos de sol. Coste medido: < 0,05 ms por fotograma | No afecta a la partida ni al rendimiento en móviles |

## Sistema de Ofrendas (diseño económico aprobado por el usuario)

Referencias: `docs/referencias/ofrendas/` (6 láminas). Configuración única: `src/economy/config.ts`. Lógica: `src/economy/economy.ts`. Guardado en el navegador: `src/client/meta/economy.ts`. Interfaz: `src/client/ui/Offerings.ts` y la ficha de la Colección. Arte recortado de las láminas con `tools/cut-offerings.py`. Pruebas: `tests/offerings.test.ts` (100.000 aperturas por tipo).

| Decisión | Motivo |
|---|---|
| Seis Ofrendas (Ámbar, Cobalto, Jade, Ceniza, Primordial, Celestial) como consumibles en el inventario; cantidades, probabilidades, costes de mejora (×3), 80/20, conversión 15 oro/fragmento, reliquias y cosméticos tal como los aprobó el usuario | Diseño aprobado |
| Cada Ofrenda recibe al obtenerse un identificador y una semilla; abrirla la consume, aplica y guarda el resultado en una sola operación, **antes** de la animación. Repetir o saltar la animación o recargar no da nada más | Requisito: sin recompensas duplicadas |
| La entrada a las Ofrendas es la tarjeta del cofre de la maqueta (antes "Hito de faros") | La maqueta ya tenía un cofre; no se añaden botones nuevos |
| Animación de apertura con los 6 fotogramas de cada lámina + efectos (temblor, destello, anillo, rayos, chispas); Primordial y Celestial más largas, con doble anillo y (Celestial) galaxia | Referencias oficiales; estructura común reutilizable |
| La ficha de cada Guardián muestra nivel, fragmentos, oro, esencia, desafío, botón de mejorar y uso de reliquias | Conexión con la progresión |
| **Pendiente del usuario**: compensación de cosméticos repetidos (configurable, hoy queda "pendiente" y se contabiliza); catálogo real de cosméticos (hay 8 provisionales); sistema de desafíos individuales (aún no existe: la mejora queda bloqueada salvo por Reliquia); cómo se consiguen las Ofrendas (eventos, misiones, temporadas); temporizadores, espacios y límites (no implementados); si el nivel debe cambiar estadísticas de combate (hoy no) | No inventar reglas |
| Botones temporales de prueba en la pestaña de Ofrendas ("Recibir una de cada" y "Marcar desafíos superados") | Para probar el sistema mientras no existen eventos ni desafíos; se quitarán |
| Se descarta "Material de forja" que aparece en la lámina de Ámbar | Excluido explícitamente por el usuario |

## IA: otro +20 % (planificación)

| Decisión | Motivo |
|---|---|
| La IA "imagina" la partida antes de defender: prueba cada carta de la mano en dos posiciones (y no jugar nada) simulando 4 s sobre una copia de la partida (`cloneWorld`), y elige la que mejor deja sus faros y tropas descontando la Lumbre gastada. Maestro lo hace siempre, Guardián el 55 % de las veces y Aprendiz el 30 % | Petición del usuario: +20 % de dificultad. Solo acelerar o ajustar números daba resultados de ruido (≈ 50 %) |
| Además piensa un 20 % más rápido y coloca con más precisión | |
| Resultado (100 partidas por nivel contra la versión anterior): Aprendiz 60–39, Guardián 62–38, Maestro 70–30. Escalera: Maestro 78–21 Aprendiz, Guardián 68–31 Aprendiz, Maestro 64–35 Guardián | Subida clara y niveles ordenados |
| Probado y descartado: "castigar" cuando el rival se queda sin Lumbre y "no atacar con desventaja de Lumbre" | Empeoraban al Maestro (38–62) |
| Coste: 12 ms en la peor decisión, 0,014 ms de media por paso | Sin impacto en el rendimiento |

## Ajuste del meta tras la IA nueva

| Decisión | Motivo |
|---|---|
| **Nerea** alcance 7 → 6,5 | Con la IA nueva volvía a dominar (≈ 427 de daño por Lumbre, 369 a faros por carta). Su alcance era igual al de los Faroles (7): les disparaba sin desventaja. Ahora el Farol la alcanza antes |
| **Brontar** daño 200 → 230 · **Vey** vida 700 → 760 · **Kaelo** vida 1.600 → 1.700 | Sus bandos ganaban el 44–45 % |
| Resultado (`npm run meta`, 300 partidas): todos entre el 45 % y el 53 % | Horquilla sana; Kaelo sigue el más bajo (45 %), a vigilar |

## Ruta de Velaria: arreglos visuales y efectos

| Decisión | Motivo |
|---|---|
| El recorrido se ve entero (los 10 hitos) sin desplazar, con la cabecera encima del paisaje | Petición: se veía cortado hasta el nivel 5 y por arriba |
| La esquina superior izquierda ya no sale difuminada: solo se borran las letras de la referencia, no un bloque entero | Petición del usuario |
| Rótulos bajo los hitos sin caja, en crema con contorno marrón (el tono de los textos pintados de la ilustración); nombres cortos | Petición: que no parezca texto añadido |
| Marcas y candados junto al número; "¡Reclamar!" encima de la recompensa | No se cortan en el borde |
| Efectos por tipo de recompensa al pasar por encima (halo y destellos de su color), al pulsar, al abrir la ficha y al reclamar: monedas que saltan (oro), esquirlas de carta violetas (fragmentos), ascuas (Ámbar), esquirlas de hielo (Cobalto), hojas (Jade), humo violeta (Ceniza), estrellas doradas (Primordial) | Petición del usuario |

## Ruta: reclamar con escena de recompensa

| Decisión | Motivo |
|---|---|
| Con un hito disponible aparece "Reclamar nivel N" en el panel de progreso y "¡Reclamar!" sobre el hito; pulsar cualquiera de los dos reclama | Petición del usuario |
| Escena de recompensa propia: el sello dorado de la Ruta aparece girando, se carga de luz y tiembla, estalla con un destello y aparecen la recompensa (con partículas de su tipo y rayos de su color), "¡Recompensa obtenida!" y la cantidad contando. Los fragmentos muestran el retrato del Guardián que ha tocado | Petición: animación de creación propia según lo conseguido |
| La recompensa se guarda antes de la escena (la escena solo la muestra) | Sin duplicados al repetir o cerrar |
| Hito conseguido: icono en gris, marca verde y sin "¡Reclamar!" | Petición del usuario |

## Ofrendas: almacén de 10, tres ranuras y tiempos de apertura

| Decisión | Motivo |
|---|---|
| Almacén de 10 Ofrendas (cualquier tipo). Lleno: no se añade ninguna y nada se borra; la Ruta no deja reclamar un hito de Ofrenda hasta que haya sitio (no se pierde) | Diseño del usuario |
| Tres ranuras: el jugador elige a mano qué Ofrenda poner; cada una con su temporizador; al terminar, "Reclamar" calcula y guarda la recompensa y deja la ranura libre; no empieza otra sola | Diseño del usuario |
| Tiempos: `BASE_OFFERING_TIME` (X) en `src/economy/config.ts`; elementales X, Primordial 3X, Celestial 5X. **X provisional = 3 h** (pendiente del usuario) | Un único valor central |
| Temporizadores con marcas de tiempo guardadas: siguen con el juego cerrado o tras reiniciar. La duración se recalcula siempre desde la configuración (no se acorta editando el guardado). Reloj (`src/client/meta/clock.ts`): atrasar la hora no sirve y, con el juego abierto, cambiar la hora tampoco; **adelantarla con el juego cerrado solo lo puede impedir un servidor** (preparado con `setServerOffset`) | Sin servidor no hay autoridad completa |
| Cambiar de dispositivo: necesita cuenta en servidor (hoy todo se guarda en el navegador) | Pendiente |

## Matchmaking y Ranked (base, sin servidor)

Ver `docs/matchmaking-y-ofrendas.md` (diseño, pesos, simulaciones) y `docs/matchmaking-report.md` (resultados).
| Decisión | Motivo |
|---|---|
| Glicko-2 con ratings independientes para públicas y Ranked | Incertidumbre por jugador; 1 contra 1 |
| Públicas: habilidad 0,55 · poder 0,20 · cuenta 0,15 · experiencia 0,10 · ping como límite y desempate; búsqueda que se amplía en 45 s; espera máxima 90 s | Simulaciones: 45 % de partidas igualadas en fase estable (35 % con más peso al poder) |
| Ranked: 5 rangos × 3 divisiones, nivel competitivo normalizado por rango, puntos que convergen al rating oculto | Sin convergencia nadie subía; con ella el rango refleja la habilidad (correlación 0,98) |
| Efecto del nivel en el poder: 6 % por nivel, **provisional** | El nivel aún no cambia el combate; pendiente del usuario |
| **No implementado**: tablas de tropas por rareza en las Ofrendas | Conflicto con el diseño aprobado y no existen rarezas ni legendarios (ver documento) |

## Arreglos de movimiento y ritmo de la Ruta

| Decisión | Motivo |
|---|---|
| **Esquivar obstáculos**: las tropas se desvían para rodear faros, edificios, tropas quietas y rivales con los que no van a pelear; de frente, cada una pasa por su derecha (`steer` en `src/sim/systems/movement.ts`) | Fallo: saliendo justo detrás de un Farol propio la tropa se quedaba empujándolo (> 30 s). Ahora tarda casi lo mismo que saliendo al lado (Kaelo 6,7 s frente a 6,2 s) |
| **Puentes**: dos tropas sobre el puente chocan al 75 % de su tamaño (pueden cruzarse) y la que lleva 1 s sin avanzar atraviesa a sus aliadas y a rivales con los que no pelea | Fallo: dos Brontar enfrentados (solo atacan faros) se quedaban empujándose para siempre; tropas grandes no cabían. En 1.000 mezclas aleatorias de 6 tropas en los puentes: 1 atasco (antes, todos los Brontar contra Brontar) |
| Equilibrio tras el cambio: 52 % / 47 % de lado y Guardianes entre 44 % y 55 % | Sin efectos secundarios en el meta |
| **Ruta**: experiencia acumulada por hito 100 · 300 · 600 · 1.000 · 1.450 · 1.950 · 2.500 · 3.100 · 3.750 · 4.400 (curva creciente) | Petición: la Primordial en ≈ 2–3 h. Con ≈ 100 PX y ≈ 3,7 min por partida: 44 partidas ≈ 2 h 45 min. Dos partidas dan como mucho 2 hitos |
| Los botones "Pruebas (temporal)" solo aparecen en desarrollo o con `?pruebas` en la dirección | Daban hitos y Ofrendas gratis en la versión publicada (probable causa de "3 recompensas en 2 partidas") |

## Eventos de arena más fieles a las referencias (diciembre 2026)
- Pedido del usuario: animaciones de los 4 eventos "muchísimo más profesionales" y parecidas a sus láminas.
- Nuevas texturas pintadas por código (`src/client/render/events/eventTextures.ts`) en lugar de líneas planas:
  - Cobalto: cristales facetados translúcidos, muro de pinchos de hielo, anillo de escarcha, placas de hielo en el suelo.
  - Ámbar: grietas con halo de lava real, rocas con volumen y luz, anillo de polvo tras el impacto.
  - Ceniza: nubes de niebla con ruido (bordes deshilachados, volumen), más densas y claras; calavera tóxica con brillo.
  - Jade: raíces gruesas con corteza, nervaduras y hojas que brotan y abrazan las piernas; hojas con degradado.
- Solo visual: reglas y tiempos de los eventos sin cambios. Demos actualizadas en `docs/demos/`.

## Más vida para los faros (diciembre 2026)
- Pedido del usuario: los faros caían demasiado pronto. Faros laterales +20 % (1.500 → 1.800); faro principal +30 % (2.800 → 3.640).
- `npm run balance` (espejo): duración media 193 → 203 s; faros apagados por partida 2,32 → 1,91; victorias por faro
  principal 33 % → 17 % (más partidas se deciden por puntos o en la prórroga). Bandos 55/46 (ruido normal).

## Quinta arena: NIDO (diciembre 2026)
- Pedido del usuario: arena volcánica y dracónica llamada **NIDO**, con su imagen como referencia obligatoria
  (`docs/referencias/arena-nido.webp`). Como las demás, la imagen se usa tal cual (`src/client/assets/maps/nido.webp`,
  mismo tamaño 1199 × 1312) y la simulación simétrica se proyecta encima.
- Correspondencia medida sobre la imagen: faros de arriba = torres de cristal ígneo; faros de abajo = estatuas de
  dragón; núcleos = los dos santuarios; puentes = las dos escalinatas; "río" = cauce de lava al pie del acantilado.
- **Sin Llama ni evento de arena**: el usuario no los ha definido (no se inventan). En el menú pone
  "Arena · Territorio volcánico". Las reglas, el campo y los Guardianes son idénticos en las cinco arenas.
- Ambientación solo visual (`features.ts`): 10 cascadas de lava, charcos y cauce que borbotean y laten, dos volcanes
  con humo y pequeñas erupciones cada ~10 s, humo volcánico, cristales ígneos, fraguas y braseros, brasas que suben,
  ceniza que cae, murciélagos, destellos de lava en el cauce y luz cálida.
- Menú: Nido aparece en el banner de la portada y en el Duelo como quinta tarjeta a lo ancho, debajo de las
  otras cuatro (que no cambian de sitio); el recuadro del Duelo se desplaza si no cabe.
- Pruebas: `tests/arenas.test.ts` (cinco arenas, nombre exacto, sin afinidad/evento en Nido, proyección dentro de la
  imagen y simétrica, partida completa sin evento). Captura de las cinco en `docs/demos/cinco-arenas.webp`.

## Evento de NIDO: Aliento del Dragón Ancestral (diciembre 2026)
- Diseño del usuario. El Draco Infernal cruza la arena de izquierda a derecha y su llamarada alcanza a todas las
  tropas de los dos jugadores. Temporizador común (10–40 s, máximo 4 por partida).
- **Daño único y retrasado** = vida MÁXIMA × 0,20 × multiplicador de la Llama de la tropa: Ámbar 0,05 (1 %),
  Ceniza 0,10 (2 %), Cobalto 0,30 (6 %), Jade 0,40 (8 %). Se mira la Llama del personaje (no su nombre ni su papel):
  un Guardián futuro recibe el de su Llama sin tocar nada. Nunca quita más vida de la que queda.
- Secuencia (s desde la activación, igual en simulación y en pantalla): aviso con rugido y sombra 0–1,2 · el dragón
  entra 1,2–2,6 · prepara 2,6–3,6 · la llamarada sale a los 3,6 y **alcanza el campo a los 3,8 → daño** · se apaga
  4,8–5,8 · sale por la derecha hasta 7,2. Lógica: `src/sim/systems/mapEvents.ts` (`DRAGON`, `dragonDamage`).
  Imagen: `src/client/render/events/DragonEventView.ts`; el incendio del suelo arranca con el aviso `mapImpact`
  del mismo paso en que se aplica el daño.
- Sprites: `tools/cut-dragon.py` → `src/client/assets/events/draco-{vuelo,aliento}.webp` + `draco.json`.
  Vuelo: de la GIF del usuario (24 fotogramas con transparencia real). Ataque: hoja de 6 × 4 sin números ni humo de
  fondo y **sin el fuego pintado** (fotogramas 7–18): el fuego es una capa aparte (bocanadas, lenguas de fuego,
  brasas, explosiones). Las dos series se igualan en tamaño (×1,19 el ataque) y se anclan por el hocico.
- Sonido: rugido y soplo de fuego sintetizados (`src/client/audio/sfx.ts`); no había archivos de sonido.
- Decisiones tomadas por coherencia con los otros eventos (cambiables): no afecta a faros ni a tropas que aún se
  están invocando; el daño pasa por la vía normal (no hay escudos en el juego, así que es exacto).
- `npm run meta`: Nido 15/15 entre bandos, el evento causa ~3 % del daño y ~1 % de las muertes.

## Draco Infernal nítido, daño doble y ajuste de tanques y Nerea (diciembre 2026)
- **Dragón más nítido** (pedido del usuario): los fotogramas originales miden ~250 px y se veían toscos ampliados
  píxel a píxel. `tools/cut-dragon.py` ahora los amplía ×4 con **Real-ESRGAN** (red de ampliación: conserva forma y
  colores, no redibuja) y los reduce al tamaño exacto de pantalla (cuadrículas 6 × 4, < 4096 px para móviles).
  El modelo (67 MB) no se guarda en el repositorio; el script explica de dónde descargarlo.
- **Aliento del Dragón ×2** (pedido del usuario): daño base 0,20 → **0,40** de la vida máxima; multiplicadores por
  Llama sin cambios → Ámbar 2 % · Ceniza 4 % · Cobalto 12 % · Jade 16 %. Meta de Nido: el evento pasa a ~4 % del daño.
- **Tanques y Nerea** (pedido del usuario):
  - Brontar: vida 3.600 → **3.880**; daño por golpe 230 → **216**.
  - Ombú: vida 2.200 → **2.600**; daño 90 → **86 por golpe** (el usuario dijo "daño por segundo 86, bajado"; su
    DPS real era 60, así que se interpretó como daño por golpe: queda en 57 DPS. Confirmado por el usuario).
  - Nerea: alcance 6,5 → **5,85** casillas (−10 %).
  - `npm run balance` y `npm run meta`: % en bando ganador Ombú 58 → 52, Brontar 43 → 45, Nerea 53 → 51;
    duración media 196 s; bandos 47/53 (ruido normal).
- El usuario confirmó la lectura de Ombú (86 por golpe) y pidió que todo cambio de vida o daño se vea igual en la
  carta y su ficha, con el daño por segundo recalculado. Ya era así (la Colección calcula todo de los datos); ahora
  el alcance se muestra con dos decimales (Nerea: 5,85) y la descripción de Nerea dice "el mayor alcance de los
  Guardianes" (la Atalaya, que no es un Guardián, tiene 6).

## Santuario de las Ofrendas y aperturas animadas (diciembre 2026)
- Pedido del usuario con dos láminas (`docs/referencias/santuario/menu.webp`, `apertura-ambar.webp`) y un vídeo de
  la apertura de Ámbar (346×170, muy borroso: se tomó como guía de tiempos y composición).
- **Menú** (`src/client/ui/sanctuary/Sanctuary.ts`): barra lateral (Ofrendas, Almacén n/10, Historial,
  Probabilidades), escenario con los tres altares = las tres ranuras reales, etiquetas con temporizador, "+" en los
  libres, ventana "Selecciona una Ofrenda del almacén" con ficha y "Colocar en ranura", panel de información.
  Escenario = la lámina del usuario limpiada y ampliada con Real-ESRGAN (`tools/cut-sanctuary.py`).
- **Cristales** dibujados por código (`crystal.ts`): gema facetada dentro de una jaula de garras (como el vídeo),
  con soporte propio por tipo. **Nota**: los colores siguen la petición nueva (Ceniza gris, Primordial violeta y
  oro, Celestial blanco y oro), distintos del arte anterior de las Ofrendas (Ceniza violeta, Primordial dorada).
- **Apertura** (`stage.ts`): 3,5 s en las elementales con las fases del storyboard (activación, runas, energía,
  vórtice, elevación, carga, grietas, la jaula se abre, fragmentos reales de las facetas, explosión con rayos,
  columna de luz, marcos de recompensa, revelado, cantidades, confirmación). Primordial ×1,25 y Celestial ×1,5 de
  duración, con más partículas, más anillos de runas, sacudida mayor; Primordial con descargas, Celestial con rayos
  divinos y constelación. Elementales: Ámbar brasas, Cobalto púas de hielo y escarcha, Jade raíces en espiral y hojas,
  Ceniza humo, ceniza y combustión.
- **Economía intacta**: colocar = `startOpening`, reclamar = `claimSlot` (recompensas calculadas y guardadas ANTES de
  la animación). La animación solo enseña `rec.rewards`. Doble clic: una sola apertura. "Omitir animación" (se
  recuerda) y tocar la pantalla saltan al resultado. Historial: últimas 20 aperturas, solo en este dispositivo.
- Se quitó la interfaz de Ofrendas anterior (inventario y animación por fotogramas).

## Controles distintos en PC y en móvil (diciembre 2026)
- Pedido del usuario: que PC y móvil tengan diferencias lógicas. `src/client/input/platform.ts` detecta la plataforma
  (puntero principal, corregido con el último puntero usado) y marca `<html>` con `is-touch` / `is-mouse`.
- **Móvil**: al arrastrar una carta el punto de despliegue va ~7,5 % del alto del campo por encima del dedo (el dedo no
  tapa dónde cae la tropa); tocar carta + tocar campo usa el punto exacto; vibración al desplegar y doble vibración
  si no se puede; sin menú de pulsación larga, sin selección de texto ni zoom por doble toque; sin atajos en las cartas.
- **PC**: teclas 1–4 o Q, W, E, R; rueda del ratón sobre el campo para cambiar de carta; cursor que indica si se
  puede desplegar; clic derecho y Esc cancelan; Esc sin carta, Espacio o P pausan; las cartas muestran su tecla.
- **Nitidez en PC**: la resolución de la partida se calcula con el ancho real del campo en pantalla (antes, fija para
  520 px: en un monitor el campo se ve a ~700 px y salía borroso).
- Revisión de código: el bucle animado de los altares no se reanudaba al volver al Santuario (corregido); en la
  apertura, Esc/Espacio no respondían hasta que el botón tenía el foco (corregido).

## Ofrendas oficiales en el Santuario y faros laterales +20 % (diciembre 2026)
- El usuario indicó que el diseño oficial de las Ofrendas es el de la Ruta de Velaria (láminas de
  `docs/referencias/ofrendas/`). Los cristales dibujados por código se sustituyen por esas Ofrendas: vista frontal de
  cada lámina recortada (GrabCut) y ampliada con Real-ESRGAN (`tools/cut-offering-models.py` →
  `src/client/assets/sanctuary/ofrenda-*.webp`). Las animaciones (siguiendo el vídeo del usuario) se aplican sobre
  la propia imagen: brillo interior, grietas de luz, elevación, y la ruptura parte la imagen en trozos irregulares.
- Colores de los efectos ajustados al arte oficial: Ceniza violeta, Primordial blanco y oro, Celestial violeta
  cósmico con oro (antes seguían la descripción escrita, que no coincidía con el arte).
- Apertura elemental: 4 s (antes 3,5), Primordial 5 s y Celestial 6 s. Humo de Ceniza corregido (dependía de los
  fotogramas por segundo). En móvil el lienzo de la apertura usa densidad 1,5× (fluidez y batería).
- **Faros laterales +20 %** (pedido del usuario): 1.800 → **2.160** en los dos equipos. `npm run balance`: duración
  media 196 → 203 s; faros apagados por partida 2,06 → 1,76.

## IA Maestro entrenada por autojuego (diciembre 2026)
- Pedido del usuario: entrenar la IA en dificultad máxima. `tools/train-ai.ts`: 120 rondas, **18.576 partidas** Maestro
  contra Maestro en las seis variantes de arena y los dos bandos; cada cambio se adopta solo si gana ≥ 56 % y se
  confirma con partidas nuevas. Resultado en `src/sim/ai/maestro-tuning.json` e informe en `docs/ai-training.md`.
- Adoptado: defiende antes (`defendDepth` 1 → −0,4), responde a amenazas algo menores, suelta las tropas rápidas un
  poco más atrás y elige carril con más margen. Prueba final: **51,7 %** contra el Maestro anterior (720 partidas;
  mejora pequeña, casi en el margen de azar). Maestro contra Aprendiz: 88 % → **94 %**.
- Las partidas también buscaban fallos (valores imposibles, tropas fuera del mapa o atascadas, partidas sin fin):
  **ninguno** en las 18.576.
- Límite real: la IA decide con reglas y una simulación corta; para dar un salto mayor haría falta otra forma de
  decidir (búsqueda más larga o aprendizaje con redes), que es más cara en el móvil.

## Proyecto de excelencia artística · Art Bible (diciembre 2026)
- Guía visual en `docs/arte/art-bible.md`, construida sobre el arte ya aprobado. Un único material de interfaz:
  pergamino nocturno (tinta violeta y oro viejo), Alegreya en toda la interfaz, cifras alineadas y tres curvas y
  tres duraciones de movimiento comunes (tokens en `styles.css`).
- Auditoría: la partida, la pausa, el resultado, los avisos y la carga eran de otro estilo (azul marino y letra
  pixelada): rediseñados con el material común. Las cartas de la mano llevan el color de su Llama en el marco.
  Progresión rediseñada (blasón, barra y camino de niveles). Corregido el salto de los paneles al redibujar.
- No se cambió ninguna mecánica, estadística, probabilidad ni economía.

## Primeros desafíos, oro por partida, Pira, experiencia y novedades (diciembre 2026)
- **Desafíos individuales** (usuario): subir al nivel 2 = haber usado el Guardián 30 veces; al nivel 3 = 60 veces.
  "Usar" = jugar su carta en una partida (las invocaciones, como los Retoños, no cuentan); el contador es acumulado.
  Los niveles 4–15 siguen sin desafío definido (bloqueados). `CHALLENGES` en `src/economy/config.ts`.
- **Oro de las mejoras** (usuario): nivel 1→2 = 400 de oro y 2→3 = 1.000 (antes 1.500 y 2.100).
- **Oro por partida** (usuario): victoria 20–40, derrota 5–10, según una nota 0–1 = media de (vida que conservan tus
  faros, rapidez = 1 − duración/270 s, vida quitada a los faros rivales). El empate se paga como derrota (sin especificar:
  pendiente de confirmar). `matchPerformance`/`matchGold`/`applyMatch` en `src/economy/economy.ts`.
- **Pira** (usuario): alcance 5 → 4 casillas (−20 %); daño de área: el objetivo recibe el 100 % y el resto del círculo
  el 20 % (nuevo dato `splashFraction`). `npm run balance`: su fuerza media en duelos baja de +0,32 a −0,05; en
  partidas completas, 52 % en el bando ganador (estable).
- **Experiencia de cuenta** (usuario): la mitad por partida (50 · 30 · 20 · +10 por faro) y cada nivel cuesta el doble
  que el anterior (200, 400, 800…). La experiencia de la **Ruta** no cambia (su ritmo lo aprobó el usuario; pendiente
  de confirmar si también se reduce). Los jugadores que ya tenían experiencia ven su nivel recalculado con la curva nueva.
- **Novedades**: versión 0.1 con la lista completa por apartados.

## Apertura 3D de las Ofrendas (diciembre 2026)
- Encargo "AAA Animation & 3D Art Department". three.js 0.187 (fijo) solo en la apertura; el combate sigue en PixiJS.
  Modelos 3D por código siguiendo el diseño oficial (urna, bandas, cristal, estandarte y extras de cada tipo), altar
  octogonal tallado y animación de 4 s en seis fases. Informe completo en `docs/arte/apertura-3d.md`.
- Respaldo 2D sin WebGL o con `?sin3d`. Economía, recompensas, omitir y protección contra doble reclamación, sin cambios.
- Instrucción permanente del usuario: los encargos de animación se trabajan con este método (ver `CLAUDE.md`).

## Ofrenda por victoria (decisión del usuario)
- Cada partida **ganada** da una Ofrenda: 90 % elemental (Ámbar, Cobalto, Jade y Ceniza, 22,5 % cada una), 8 % Primordial y 2 % Celestial (`WIN_OFFERING_CHANCES`, `rollWinOffering`). Las derrotas y los empates no dan Ofrenda.
- Si el almacén está lleno (10/10), el jugador elige en la pantalla de victoria: **oro** según el tipo que tocó (`FULL_STORAGE_WIN_GOLD`, al azar dentro del rango: elemental 20–25, Primordial 600–800, Celestial 1654–1736) o **cambiarla** por una Ofrenda de otro tipo de su almacén (esa se elimina y entra la nueva, sin oro). Mientras no elige queda guardada como `pendingWin`; si sale sin elegir (Revancha, Menú o cerrar), se cobra el oro.
- Se muestra en la pantalla de resultado. Pruebas: `tests/winoffering.test.ts` (frecuencias en 200 000 victorias, rangos de oro).

## Misiones (decisión del usuario)
- Permanentes, se cumplen en orden dentro de cada cadena y se reclaman a mano en la pestaña Misiones (`MISSIONS` en `src/economy/config.ts`).
- **Usa tropas**: 100, 200, 300, 400 y 500 despliegues (sin invocaciones como los Retoños). Oro 400 y +25 % sobre la anterior: 400, 500, 625, 781, 977.
- **Gana partidas**: 5, 10, 15, 20 y 25 victorias en cada dificultad (Aprendiz, Guardián, Maestro: 15 misiones). Oro 200 y +100 cada una: 200, 300, 400, 500, 600.
- Interpretaciones a confirmar: el +25 % se acumula (sobre la anterior, no sobre 400); "hasta 500" no encaja con cinco subidas de 100, se ha usado 200–600 siguiendo la regla de +100.
- El progreso cuenta desde esta versión (no se suman las partidas anteriores). Pruebas: `tests/missions.test.ts`.

## Ajustes de combate (decisión del usuario)
- **Brontar — Último aliento helado** (efecto `deathFrost`): al morir congela a las tropas enemigas a 3 casillas: −50 % de movimiento y −50 % de velocidad de ataque durante 3,5 s (modificadores `deathFrost-move` / `deathFrost-attack`; no se acumulan entre sí). Solo tropas: faros y edificios no se mueven y se ha preferido no ralentizar sus disparos (a confirmar con el usuario). Efecto visual propio (`frostNova`: anillo doble y corona de picos de hielo); las tropas afectadas se tiñen de azul.
- **Retoños de Ombú**: daño 40 → 44 (+10 %).
- **Vey**: +10 % de velocidad de movimiento (nuevo dato opcional `moveSpeedMultiplier`, 1,1; la ficha de Colección muestra la velocidad real).
- `npm run balance` antes y después: cambios de pocas centésimas (Vey algo mejor contra Nerea, +0,34 → +0,41; Brontar sin cambios apreciables, su muerte suele llegar ya en los faros). Pruebas en `tests/sim.test.ts`.

## Trofeos, diamantes, tienda y perfil (decisiones del usuario)
- **Fichas superiores**: Trofeos · Diamantes · Victorias (rótulo al pasar el ratón) y una cuarta ficha de **oro** junto al engranaje (con las monedas pixel art del juego). Diamantes y oro abren la Tienda.
- **Trofeos** (`trophyPerformance`, `trophyDelta`): actuación = media de rapidez, faros rivales apagados (de 3) y vida conservada de tus faros. Victoria +20…+30; derrota −25…−15 (jugar mejor pierde menos); empate 0 (sin respuesta del usuario; provisional). Nunca bajan de 0.
- **Diamantes**: packs 120 = 5 €, 420 = 15 €, 1.050 = 35 €. El usuario pidió 800 para el grande, pero también que el diamante salga más barato cuanto más se compra; con 800 el pack de 35 € daba menos diamantes por euro que el de 15 €, así que se ha puesto 1.050 (24 → 28 → 30 por euro). Pendiente de confirmar.
- **Precios de Ofrendas en diamantes** (objetivo del usuario: 5 € = 4 elementales y no una Primordial; 15 € ≈ una Primordial; Celestial ≈ 30 €): Elemental 30, Primordial 400, Celestial 800.
- **Diamantes en las Ofrendas** (tirada añadida al final del orden de tiradas: las Ofrendas ya guardadas no cambian el resto de su contenido): elementales 30 % uno y 20 % dos; Primordial 3 o 4 (50/50); Celestial 11 o 12 (50/50). Se ven en Probabilidades y al abrir.
- **Pagos**: no hay pasarela de pago. La compra de diamantes es de prueba (lo dice la ventana de confirmación) y no cobra nada. Comprar Ofrendas con diamantes sí descuenta; con el almacén lleno o sin saldo no se cobra.
- La Tienda ya no dice "solo cosméticos" (el usuario indica que no será así).
- **Perfil** (pulsar tu nombre): cambio de nombre gratis cada 6 meses (el primero gratis); antes, 60 diamantes. Estadísticas: tiempo dentro de partidas, victorias, derrotas, % de victorias, derrotas en Ranked (0 hasta que exista), faros derribados, enemigos eliminados, tropas perdidas, partidas y trofeos. Borrar el progreso queda solo en Ajustes.
- **Emblemas de Llama vivos** en las cartas (Ámbar ascuas, Cobalto escarcha, Jade hojas, Ceniza humo del vacío), **iconos nuevos de la ficha** (`ui/statIcons.ts`), **gemas de valor nítidas** (SVG sin desenfoque), **personajes en pixel art** a densidad fija (`render/pixelArt.ts`: 1 píxel de arte = 2 píxeles del mapa, paleta del original, contorno y sin suavizado), **Ofrenda de Ceniza** recortada de nuevo (método por color de fondo en `tools/cut-offering-models.py`) y **banner de arena** encajado en el hueco exacto del marco pintado (127–955 × 622–735 de la maqueta).
- **Rediseño integral de interfaz**: Design System en `src/client/ui/kit.css`, `kit.ts`, `kit-assets.css` (generado con `tools/gen-ui-kit-assets.py`) y `screens.css`/`screens.ts`; guía en `docs/arte/design-system.md`.

## Abrir ya con diamantes, oro en la tienda, logo del diamante y recortes de Ofrendas (decisiones del usuario)
- **Abrir ya** (`speedUpCost`, `finishSlotWithDiamonds`): 10 diamantes por hora restante, proporcional al tiempo que quede (redondeo hacia arriba, mínimo 1) y se paga todo de una vez. Botón "Abrir ya" en el altar ocupado y confirmación con el coste.
- **Oro con diamantes** (`GOLD_PACKS`): 5.000 por 240 diamantes (= 10 € al precio del pack pequeño), 15.000 por 650 y 25.000 por 1.000. Más oro por diamante cuanto más grande (+11 % y +20 %).
- **Logo del diamante**: el cristal pintado en la ficha central del menú (sin el laurel, que es el adorno común de las fichas), recortado con `tools/cut-diamond-logo.py` (`assets/ui/diamante.webp`), con resplandor que late y destello.
- **Recortes de las seis Ofrendas** rehechos (`tools/cut-offering-models.py` v3): fondo modelado por zonas (la lámina tiene un resplandor detrás de cada Ofrenda), todas las piezas grandes conservadas (paños, aros, gotas de hielo, flores, halo), halo oscuro pelado y borde suave solo en las zonas con luz. Ceniza ya no deja fondo sobre el cristal.

## Cerrar aperturas, Primordial con tres cartas y abandonar (decisiones del usuario)
- **Aperturas de Ofrendas y recompensas de la Ruta**: el primer toque salta la animación y el siguiente cierra, toques donde toques (dentro o fuera del marco del juego). Fallo encontrado de paso: el botón "Continuar" de la apertura había quedado arriba y cortado por el nuevo estilo de botones; corregido.
- **Primordial**: fragmentos de 3 Guardianes distintos, entre 150 y 300 en total (cada uno al menos ~20 %; antes 60–105 de uno solo). Tiradas añadidas al final del orden: no cambian el resto del contenido.
- **Abandonar**: gratis antes de 30 s (el usuario dijo "primeros 20 s gratis" y "desde 30 s se quitan": el hueco de 20 a 30 s se ha dejado gratis, a confirmar). Desde 30 s se pierden de 5 a 20 trofeos, en proporción al tiempo jugado hasta el final de la prórroga. La ventana de pausa dice cuánto costaría abandonar en ese momento. No suma derrota ni otras estadísticas.

## Oro de las Ofrendas rebajado (decisión del usuario)
Motivo: una partida da 20-40 de oro y una Ofrenda común (que sale en casi cada victoria) daba 900-1.800, el oro de 30-60 partidas; con dos comunes se subían varios niveles.
| Ofrenda | Antes | Ahora |
|---|---|---|
| Elemental | 900–1.800 | 80–160 |
| Primordial | 4.500–9.000 | 500–1.000 |
| Celestial | 12.000–21.000 | 1.500–3.000 |
Cálculo (media por victoria: partida ~30 + 90 % elemental + 8 % Primordial + 2 % Celestial): antes ~2.115 de oro por victoria, ahora ~243. Fragmentos ~51 por victoria (sin cambios).
- Oro para llevar un Guardián al nivel 2: 1,6 victorias; al 3: 6; al 4: 17; al 6: 51; al 15: ~600.
- Los fragmentos tardan parecido (~540 victorias por Guardián para el 15): oro y fragmentos avanzan al mismo ritmo y ninguno sobra.
- Misiones, Ruta y la tienda no cambian. El oro con el almacén lleno (20–25 / 600–800 / 1.654–1.736) tampoco, porque lo fijó el usuario.

## Apertura de Ofrendas en 2D (decisión del usuario)
- El usuario pasó 4 vistas de su modelo 3D de la Ofrenda de Ámbar (guardadas en `docs/referencias/ofrendas/modelo-ambar/`). Se intentó recrearlo por código en three.js, pero el usuario prefirió dejar el 3D y animar la imagen 2D oficial.
- La apertura usa ahora siempre la animación 2D (`stage.ts`, `OpeningStage`) sobre la imagen oficial de cada Ofrenda: altar y runas, levitación con haz de luz, carga, ruptura en pedazos de la propia imagen y recompensas. El 3D queda solo para comparar con `?con3d`.
- Revisión fotograma a fotograma: el destello de la explosión dejaba la pantalla casi en blanco; se ha acotado (tamaño y opacidad).
- Pendiente: el usuario envió las 6 Ofrendas en alta calidad como imágenes del chat, pero no llegaron como archivos al proyecto. Hay que adjuntarlas como archivo (PNG) para sustituir las actuales.

## Revisión completa del juego (recorrido de todas las opciones)
Recorrido automático en móvil, PC y móvil girado:
- Abrir y cerrar cada ventana con X, Escape, botón y toque fuera.
- Todas las pestañas, la ficha con sus flechas y el gesto de deslizar.
- Reclamar misiones e hitos de la Ruta.
- Comprar packs, oro y Ofrendas (también con el almacén lleno).
- Santuario: tres altares, "Abrir ya", apertura e historial.
- Partida: tocar y arrastrar cartas, pausa con Escape, abandonar, victoria y derrota.
- Además, 880 clics al azar con 4 partidas seguidas.

Arreglos:
- El aviso "Altar terminado" tapaba el botón Continuar de la apertura: los avisos ya no se pintan encima de aperturas ni de la escena de la Ruta.
- Las cifras de 4 dígitos salían sin punto de millar en algunas fichas (5000 → 5.000): un único formato en todo el menú.
- El círculo de invocación de Jade metía las hojas dentro de un dibujo, algo que PixiJS v8 va a dejar de admitir (aviso en consola). Corregido.
- Carga de imágenes del campo sin copia intermedia (aviso de PixiJS).
- Deslizar en la ficha: solo cambia de Guardián con un gesto claramente horizontal (antes, bajar con el dedo algo torcido pasaba de Guardián).

Sin errores de consola en todo el recorrido.

## Consolidación tras la auditoría (decisiones del usuario)
- **Aliento del Dragón**: daño base **20 %** de la vida máxima (Ámbar 1 %, Ceniza 2 %, Cobalto 6 %, Jade 8 %). Confirmado por el usuario; sustituye al 40 % anterior.
- **Tiempo de apertura de Ofrendas**: se mantiene X = 3 h (elementales), 3X Primordial y 5X Celestial.
- **Equilibrio** (el usuario autorizó tocar lo necesario). `npm run meta` (180 partidas) antes → después:

| Guardián | Cambio | % en bando ganador antes | después |
|---|---|---|---|
| Brontar | coste 6 → 5 (también pedido expresamente por el usuario) | 41 % | 50 % |
| Ombú | un Retoño cada 6 s → 7,5 s | 56 % | 51 % |
| Nerea | daño 210 → 196 (−7 %) | 55 % | 53 % |
| Vey | vida 760 → 900 (+18 %) | 45 % | 46 % |
| Kaelo | vida 1.700 → 1.900 (+12 %) | 44 % | 46 % |
| Pira | sin cambios | 52 % | 51 % |

  Rango total: 41–56 % → 46–53 %. Victorias por lado: 100/80 → 89/91 (sin sesgo). Con 180 partidas el margen de error ronda ±3 puntos: Vey y Kaelo quedan algo bajos y se revisarán con más partidas.
- **Pantalla "Buscando partida"** (`ui/matchLoading.ts` y `.css`; referencia `docs/referencias/carga/pantalla-de-carga.webp`):
  - Composición: logotipo, cinta, dos perfiles con VS, tres cartas por jugador con el emblema de su Llama, la arena real de la partida, barra de 0 a 100 % y un consejo (10 consejos de mecánicas reales).
  - Datos: el jugador lleva sus 3 Guardianes más usados (o el orden del mazo si aún no hay datos). El rival de la IA tiene nombre y avatar al azar, nivel según la dificultad y como cartas las de su mano inicial real.
  - Carga: unos 5 s. La partida se prepara detrás, en pausa, y la barra no pasa del 95 % hasta que está lista.
  - Partidas en línea: no existen todavía; la pantalla ya recibe los datos de cada lado como parámetro.
  - Disposición por espacio real: apaisada (la referencia), vertical ancha (tablet) y vertical estrecha (móvil, escalonada).
  - Probada en 1920×1080, 2560×1440, 3840×2160, 3440×1440, tablet 1180×820 y 820×1180, y móviles de 360×640, 393×852, 430×932 y girado, con densidades 1, 2 y 3.
- **Tienda**: cartel de oferta "−25 %" en los packs de diamantes y oro, con el precio anterior tachado (+25 %). Solo es presentación: lo que se cobra no cambia. Aviso: en la UE, mostrar un "precio anterior" que nunca existió puede considerarse práctica engañosa cuando haya pagos reales.
- **Abandono al cerrar o recargar** la página en mitad de una partida: se anota y se cobra al volver, igual que el botón "Abandonar" (gratis antes de 30 s).
- **Estética del salón** (referencia de Progresión) aplicada a Progresión, Misiones, Tienda y a los rótulos de todas las ventanas. En PC esas pestañas se ven a lo ancho. Los iconos exactos de la referencia no se han podido usar: la imagen no llegó como archivo.
- **Rueda del ratón en PC** (Progresión, Misiones y Tienda a lo ancho): la ventana mide lo que la pantalla y el contenido se desplaza dentro. La rueda funciona también con el ratón sobre las pestañas de arriba o los márgenes.
- **Fondo de "Buscando partida" y de los menús en alta resolución**: paisaje y columnas ampliados ×4 con Real-ESRGAN (`tools/upscale-ui.py`, archivos `*-hd.webp`).

## Progresión: iconos recortados de la referencia oficial (petición del usuario)
- Referencia guardada en `docs/referencias/progresion.webp`. `tools/cut-progression.py` recorta de ella el escudo de nivel
  (borrando "NIVEL 4": el texto y el número los pone el juego), los medallones de Partidas, Victorias, Derrotas y Faros
  apagados (borde difuminado) y los iconos pequeños de "Experiencia por Vigilia" (fondo quitado por color), y los amplía ×4
  con Real-ESRGAN. Salida en `src/client/assets/ui/progresion/`. Sustituyen a los dibujos SVG propios en esa pantalla.
- Fuentes como en la referencia: rótulos en capitales grabadas (Cinzel), nombre y cifras en Alegreya negrita.
- Arreglo: la placa de "Experiencia por Vigilia" no se estiraba y el rótulo se salía; ahora se estira en 9 partes.
- Reutilización (decisión del usuario): en todo el juego, cualquier icono de derrotas es la calavera de la referencia y
  cualquier icono de faros es su faro (`icon('skull')` / `icon('tower')` en `ui/kit.ts`): perfil (Derrotas, Derrotas en
  Ranked, Faros derribados), pantalla de resultados (derrota, faros apagados) y tienda (cosméticos de Faros).

## Cartas: esquina superior izquierda sin mancha difuminada (petición del usuario)
- En la plantilla de la Colección el número de coste tapa esa esquina de cada ilustración: debajo no hay dibujo real.
  El relleno automático dejaba una mancha clara y borrosa. Probados el relleno por parches (salían mosaicos sin sentido)
  y el redibujado en píxeles (seguía la mancha). Solución: `tools/cut-cards.py` oscurece esa esquina con una sombra
  redondeada del color de fondo de cada carta, con grano de píxel. Para tener la esquina completa hace falta la
  ilustración original de cada Guardián sin el número.

## Cartas nuevas: Eclipse y Torreta de Cristal; Ombú y Vey (decisión del usuario)
- **Eclipse** (hechizo, Ceniza, 5 de Lumbre, `data/characters/eclipse.json`): se lanza en cualquier punto de la arena,
  radio 4. Las tropas enemigas de la zona pierden el 25 % de su vida ACTUAL y quedan inmóviles 5 s; los 3 primeros
  tampoco atacan, los 2 últimos sí. Solo tropas (no faros ni edificios); las que aún aparecen no se ven afectadas (como
  con los eventos). Simulación: `castSpell` en `sim/systems/deploy.ts`, estados `heldTicks`/`disarmTicks` en pasos
  enteros. Efecto: `client/render/EclipseView.ts` (disco negro con corona morada, zona en penumbra, humo y motas;
  luna con barra sobre cada tropa: con "pausa" mientras no puede atacar). Vista previa: círculo de la zona.
- **Torreta de Cristal** (defensa, Cobalto, 4 de Lumbre, `torreta.json`): 1.200 de vida, 168 de daño por segundo,
  alcance 5,5, solo tropas terrestres (no detecta aéreas). **No caduca** (respuesta del usuario): `lifetime` es ahora
  opcional en el esquema; sin él el edificio no se desmorona.
- **Ombú**: recibe un 10 % menos de daño (`damageTakenMultiplier` 0,9). No rebaja el daño por porcentaje de diseño
  (eventos de arena, Eclipse): esos llevan `exact` y siguen siendo exactos. **Vey**: +20 % de velocidad (antes +10 %).
- **Mazo de 8** para jugador e IA (`STARTER_DECK`). `GUARDIANS` (los seis) siguen siendo avatares, Guardián destacado,
  nivel y fragmentos: las Ofrendas reparten entre los seis como antes (no se toca la economía).
- IA: lanza el Eclipse donde atrapa más valor (coste de las tropas, vida que quita, si entran en su campo); umbral más
  alto en Aprendiz. Unas 5 veces por partida, 2-3 tropas cada vez.
- Colección: las cartas llevan la franja extra del diseño nuevo (Eclipse: 5 s · −25 % · 3 s; Torreta: no caduca y no
  ataca al aire; Ombú escudo 10 %; Vey rayo +20 %), calculada de los datos.
- Equilibrio (`npm run meta`, 180 partidas IA contra IA con el mazo de 8): Guardianes 46–53 % en el bando ganador;
  Eclipse 44 %, Torreta 44 % (599 de daño por Lumbre). Sin ajustes por ahora.
- **Arte provisional**: las láminas del usuario (cartas nuevas y "Torreta de Cristal / Eclipse — diseño y animación")
  solo llegaron como imagen en el chat, no como archivo. `tools/gen-new-cards.py` dibuja ilustraciones y la figura de
  la Torreta provisionales en pixel art; se sustituyen por recortes de las láminas cuando estén en el proyecto.
