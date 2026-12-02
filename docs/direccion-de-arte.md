# Dirección de arte: pixel art HD-2D con física ambiental

> **Guía vigente de identidad visual de todo el juego: [`docs/arte/art-bible.md`](arte/art-bible.md)** (paleta, tipografía,
> materiales, movimiento, interfaz y auditoría). Este documento trata los mapas y la física ambiental.

> **Decisión vigente:** los cuatro mapas se usan **tal cual** son las imágenes de referencia, como fondo real del combate.
> El estilo es **HD-2D** (pixel art dentro de una escena con profundidad, al estilo de los remakes HD-2D): desenfoque de cámara
> arriba y abajo, resplandor en llamas y cristales, luces que laten, sombras suaves bajo las figuras y viñeta.
> La simulación sigue siendo simétrica; `src/client/maps/projection.ts` coloca cada punto del juego sobre su sitio pintado
> (puentes, río y faros), porque en las imágenes los faros de abajo están algo más cerca del río que los de arriba.
> El tratamiento HD-2D del mapa se aplica una sola vez al cargar (sin coste por fotograma).
>
> **Plantel principal (ilustración de referencia):** Kaelo y Pira (Ámbar), Nerea y Brontar (Cobalto), Ombú (Jade) y Vey (Ceniza).
> Las figuras actuales son provisionales y siguen esos diseños; se sustituirán por los sprites definitivos.
> Formato pedido para los sprites: PNG con fondo transparente, una figura por archivo, de cuerpo entero y mirando a la derecha;
> idealmente con animaciones de reposo, andar y ataque.

Las secciones siguientes son el planteamiento anterior (mapas dibujados por código), conservado como referencia.

## Principios
1. **Pixel art nítido.** Todo el campo se dibuja en una rejilla de píxel de juego (1 píxel de juego = 2 píxeles lógicos; una casilla = 12 píxeles de juego) y se amplía sin suavizado. Sin degradados suaves ni bordes difuminados en el campo.
2. **Un mundo vivo.** El escenario reacciona con física: el viento mueve la hierba y las partículas, las tropas apartan la nieve y las hojas al pasar, lo que cae al río forma ondas y los faros se derrumban en escombros que rebotan.
3. **La física ambiental es solo visual.** Nunca afecta a la partida: el combate sigue siendo determinista y justo. Si algún día el clima cambia las reglas (modo evento), irá en la simulación, no aquí.
4. **La legibilidad manda.** El centro del campo es de contraste bajo; las tropas llevan contorno oscuro y el aro o rombo de equipo. Los efectos ambientales nunca tapan a una unidad: son pequeños, pocos y van por debajo o son translúcidos.

## Los cuatro mapas principales: uno por Llama

| Mapa | Llama | Referencia | Ambiente y física |
|---|---|---|---|
| **Santuario de la Ascua** | Ámbar | `referencias/arena-santuario-de-la-ascua.webp` | Pétalos rosas y hojas rojas que caen y se posan, luciérnagas, hierba al viento, ondas en el río, Cristal de la Ascua en el islote |
| **Corazón de Jade** | Jade | `referencias/arena-corazon-de-jade.webp` | Hojas verdes con aleteo, esporas luminosas que suben, mariposas, hierba alta y densa, nenúfares |
| **Cumbre de Cobalto** | Cobalto | `referencias/arena-cumbre-de-cobalto.webp` | Nevada con rachas de viento, nieve que se acumula y las tropas apartan, huellas, témpanos en el río, destellos de hielo, luz fría |
| **Ruinas del Eclipse** | Ceniza | `referencias/arena-ruinas-del-eclipse.webp` | Ceniza que asciende, fuegos fatuos violetas, niebla que se arrastra, río de bruma luminosa, llamas violetas, luz de eclipse |

En el modo clasificatorio los cuatro mapas tienen **exactamente la misma disposición y las mismas reglas**: cambian el aspecto y el ambiente, nunca la jugabilidad. Encajan con la progresión (una arena por Llama a medida que se sube de rango) y con las temporadas.

### Lo que comparten las referencias (y se respeta)
- Dos carriles de piedra, un río horizontal con dos puentes y tres faros por bando.
- Faros distintos para cada bando y cada mapa (molinos, árboles, santuarios, gárgolas): serán aspectos de faro.
- Decoración (casas, cascadas, árboles, estatuas) en los bordes, fuera de los carriles.

### Lo que hay que corregir para el arte definitivo
- **Formato:** las referencias son casi cuadradas (1199 × 1312) y el campo es 3:5. Hay que generarlas en vertical.
- **Estructuras pintadas en el fondo:** deben ir como sprites aparte para poder destruirse.
- **Simetría:** la runa central aparece solo en la mitad de arriba; en competitivo ambos lados deben ser equivalentes.
- **Ruinas del Eclipse:** el fondo violeta oscuro reduce el contraste con las tropas; el centro del campo debe ser algo más claro y las tropas llevan contorno.

## Especificación para generar o encargar el arte final
- Lienzo de **216 × 360 píxeles de juego** (exportado ×6: 1296 × 2160), pixel art estricto, paleta limitada (32-48 colores por mapa).
- Vista cenital con ligera inclinación, **sin punto de fuga** y simétrica arriba/abajo.
- Río entre y = 14 e y = 16 casillas; puentes centrados en x = 3,5 y x = 14,5; Faroles en (3,5; 6) / (14,5; 6) y (3,5; 24) / (14,5; 24); Gran Faro en (9; 2,7) / (9; 27,3). Una casilla = 12 píxeles de juego.
- Capas separadas: suelo, agua (para animar), puentes, decoración de bordes, y cada faro en tres estados (intacto, dañado, ruinas).
- Pista útil al generar con IA: *"vertical 3:5 pixel art battle arena, top-down, symmetric, two stone lanes, horizontal river with two bridges, empty tower bases, decoration only on the borders, low-contrast center"*, y después limpiar la paleta a mano.

## Sistema de física ambiental (implementado en `src/client/ambient/`)
- **Partículas con altura (z):** posición en el suelo y altura. La gravedad, el viento y el rozamiento actúan sobre ellas; al tocar el suelo se posan (hojas, nieve, escombros) o desaparecen. Si caen al río, generan una onda.
- **Viento global con rachas:** suma de ondas lentas; mueve partículas y hierba de forma coherente.
- **Hierba con muelles:** cada brizna es un muelle amortiguado que se inclina con el viento y se aparta cuando pasa una tropa.
- **Interacción con las tropas:** las partículas posadas se apartan del paso; en la nieve quedan huellas que se borran poco a poco y las pisadas levantan polvo de nieve.
- **Escombros:** al caer un faro salen trozos que saltan, rebotan y se quedan en el suelo.
- **Presupuesto:** máximo de unas 600 partículas; con "reducir movimiento" activado en el sistema se reduce la densidad.
- Cada mapa se configura con datos (`biomes.ts`): paleta, emisores, viento, hierba, huellas, niebla e iluminación.
