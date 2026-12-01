# Arena 01 — Santuario de la Ascua

> Dirección de arte general y los otros tres mapas: ver [direccion-de-arte.md](direccion-de-arte.md).

Referencia: `docs/referencias/arena-santuario-de-la-ascua.webp`.

## Qué se ha tomado de la referencia
- Dos carriles de piedra, río turquesa y dos puentes con farolillos.
- El **Cristal de la Ascua** en un islote en el centro del río. En el lore es de donde nacen las Ascuas, y en la Etapa 2 será el origen visual de ese objetivo.
- Dos estilos de faro: **cristal** (Gran Faro con anillo armilar y Faroles-molino) y **llama** (santuario de fuego y Faroles-árbol). Cada jugador ve sus faros de cristal y los del rival de llama; en el futuro el estilo será un aspecto que elige el jugador (cosmético, encaja con la monetización sin ventajas).
- Arboledas otoñales, rosas y verdes en los bordes.

## Por qué la imagen no se usa directamente de fondo
1. **Proporción:** la imagen es casi cuadrada (1199 × 1312) y el campo de juego es vertical, 18 × 30 casillas (3:5). Estirarla deformaría el arte; recortarla eliminaría los faros.
2. **Posiciones:** los carriles de la imagen están al 30 % y 71 % del ancho; en el juego, los puentes están al 19 % y 81 %. Los faros de arriba y abajo no están en posiciones simétricas (por la perspectiva).
3. **Estructuras pintadas en el fondo:** si el faro forma parte de la imagen, no puede desaparecer al ser destruido.
4. **Legibilidad:** el centro de la imagen tiene mucho detalle y saturación; las unidades se perderían encima.

## Especificación para el arte definitivo
- Lienzo **1296 × 2160 px** (3:5, triple del lienzo lógico 432 × 720). Una casilla = 72 px.
- Vista cenital o 3/4 muy suave, **sin punto de fuga**: las posiciones de arriba y de abajo deben ser simétricas.
- Coordenadas en casillas (x de 0 a 18, y de 0 a 30, origen arriba a la izquierda):
  - Río: franja entre y = 14 e y = 16.
  - Puentes centrados en x = 3,5 y x = 14,5, de 2,2 casillas de ancho.
  - Faroles en (3,5; 24) y (14,5; 24) abajo, y (3,5; 6) y (14,5; 6) arriba. Radio de base: 1,2 casillas.
  - Gran Faro en (9; 27,3) abajo y (9; 2,7) arriba. Radio de base: 1,6 casillas.
- **Capas separadas** (PNG con transparencia):
  1. Suelo (hierba, caminos, río sin agua animada).
  2. Agua (para animarla por encima).
  3. Puentes.
  4. Decoración de bordes (puede sobresalir; no debe invadir los carriles).
  5. Cada faro como sprite independiente, en tres estados: intacto, dañado (< 50 %) y destruido (ruinas). Uno por estilo (cristal y llama).
- El área jugable central (aprox. x de 1,5 a 16,5) debe ser de **contraste bajo**: tonos suaves y poco detalle, para que las unidades destaquen.
