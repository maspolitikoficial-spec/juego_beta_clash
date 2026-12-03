# VELARIA — Design System de interfaz

Lenguaje visual común de todos los menús y del combate. Completa la Art Bible (`docs/arte/art-bible.md`).

**Código:**
- `src/client/ui/kit.css`: tokens, materiales y componentes.
- `src/client/ui/kit.ts`: iconos, rótulo, medallón de cierre, sello y animación de salida.
- `src/client/ui/kit-assets.css`: marcos, texturas y gemas en SVG, generado con `tools/gen-ui-kit-assets.py`.
- `src/client/ui/screens.css` y `screens.ts`: pantallas.
- `src/client/ui/statIcons.ts`: iconos de la ficha.
- `src/client/ui/diamond.ts`: icono del diamante.
- `src/client/ui/battleScreens.ts`: fondo y carga del combate.

## 1. Identidad
**Piedra tallada y tinta nocturna, con remates de oro viejo con filigrana, gemas de Llama, pergamino y lacre.** Cada pantalla tiene su propia ambientación dentro de ese lenguaje:

| Pantalla | Ambientación |
|---|---|
| Inicio | La maqueta aprobada, sobre el fondo del mundo (la arena elegida, desenfocada y en penumbra, con motas de luz) |
| Progresión | Cielo de constelaciones: blasón con anillo de experiencia y los próximos niveles como estrellas unidas |
| Misiones | Tablón de madera con pergaminos clavados y sellos de lacre del color de cada cadena; sello rojo "Cumplida" |
| Tienda | Bazar con toldo a rayas, farolillos, montones de diamantes y Ofrendas en vitrina |
| Novedades | Carta en pergamino lacrada, escrita con tinta |
| Ajustes | Taller: grupos tallados con icono e interruptor rúnico |
| Duelo | Sala de armas: rivales como placas con emblema (escudo, espadas, corona) y arenas con sello de Llama |
| Perfil | Salón del Guardafaros: retrato del Guardián de más nivel, nivel, trofeos y estadísticas |
| Combate | Campo enmarcado en filigrana, marcador de bronce con escudos de faros, bandeja de piedra, gemas de Lumbre |
| Resultado | Emblema con rayos de luz (victoria), brasa (derrota) o violeta (empate) |
| Carga | La arena que se prepara, logotipo grabado, runa giratoria y un consejo real del juego |

## 2. Tokens
- **Tipografía**:
  - `--vx-display`: Cinzel, capitales grabadas, para títulos de pantalla y botones.
  - `--vx-title`: Alegreya, para nombres y cifras grandes.
  - `--vx-body`: Alegreya Sans, para textos y etiquetas.
  - Cifras siempre alineadas y de ancho fijo.
- **Escala**: `--u` vale 1 % del ancho del marco del menú (`cqw`). Fuera del menú es un valor acotado en píxeles. Todos los tamaños se expresan en `--u`, así el móvil y el PC conservan las proporciones.
- **Color**: tinta `--vx-ink-*`, oro `--vx-gold*`, texto `--vx-text*`, Llamas `--vx-amber/cobalt/jade/ash`, estados `--vx-ok/warn/danger`.
- **Movimiento**:
  - Curvas: `--ease-out`, `--ease-in`, `--ease-pop`.
  - Duraciones: `--t-fast` (0,12 s), `--t-mid` (0,28 s), `--t-slow` (0,6 s).

## 3. Componentes
- **Panel** (`.vx-panel`, y todos los `.m-panel`, `.m-modal-box` y `.overlay .panel`):
  - Marco SVG de 9 porciones: borde oscuro, filete de oro, línea interior y esquinas con filigrana y gema.
  - Fondo de tinta con grano y piedra, y luz cálida desde arriba.
  - Variantes con gema de Llama (`.cobalt`, `.ash`, `.jade`) y un marco fino para pergaminos.
- **Hueco tallado** (`.vx-inset`): bloques de datos hundidos en el panel.
- **Placa** (`.vx-card`): tarjetas en relieve.
- **Rótulo** (`plaque()`): gema que late, filigranas a los lados, título en capitales de oro y subtítulo opcional.
- **Botones**:

| Botón | Clase | Material |
|---|---|---|
| Principal | `.btn-primary` | Oro forjado |
| Secundario | `.btn-ghost` | Hierro pavonado con filo de oro |
| Peligro | `.danger` | Brasa |
| Compra | `.vx-btn.buy` | Jade |
| Acción | `.vx-btn.action` | Color de la Llama |
| Recompensa | `.reward` | Late y destella |
| Selección | `.seg` | Ranura tallada; la elegida, engastada en oro |
| Cierre | `.vx-close`, `.m-close` | Medallón de bronce que gira al pasar el ratón |

  Estados de todos los botones:
  - **Hover** (PC): se eleva, gana brillo y lo cruza un destello.
  - **Pulsado**: se hunde.
  - **Seleccionado**: engaste de oro.
  - **Desactivado**: en gris, sin animaciones.
  - **Foco de teclado**: contorno de oro.
- **Iconos** (`icon()`): 40 siluetas propias en rejilla de 24, con el mismo grosor y relieve; se colorean con `currentColor`.
- **Iconos de la ficha** (`STAT_ICONS`): ilustraciones de 32 con luz desde arriba a la izquierda, contorno de tinta y materiales (rubí, acero, oro, madera), engastados en medallones de bronce.
- **Otros componentes**:
  - Barras de progreso: canal tallado con oro líquido.
  - Interruptor rúnico.
  - Campo de texto grabado.
  - Sello de lacre.
  - Separador ornamental.
  - Rótulo flotante (`.vx-tip-host` con `data-tip`).
- **Gemas de valor**:
  - Hexágono azul para el coste en la Colección.
  - Rombo de oro para la Lumbre en la mano.
  - Son SVG nítidos y sin desenfoque, con número centrado, trazo y relieve.

## 4. Movimiento
- **Ventanas**: entran subiendo con un pequeño rebote y se enfocan desde un leve desenfoque (0,28 s). Salen con `animateOut()` en 0,17 s.
- **Pestañas**: entran una sola vez; los redibujados no repiten la entrada.
- **Listas**: aparición escalonada (`.vx-stagger`, 55 ms por elemento).
- **Elementos vivos**: gema del rótulo, recompensas listas, emblemas de Llama (ascuas, escarcha, hojas, humo), rayos de la victoria, runa de carga y Ken Burns del fondo del mundo.
- Con "reducir movimiento" activado en el sistema se quitan todas las animaciones decorativas.

## 5. Adaptación
- **Móvil vertical**:
  - Menú a todo el ancho, con el fondo del mundo arriba y abajo.
  - En las pantallas de resultado, versión compacta.
- **PC** (1100 px o más y apaisado):
  - El menú se rodea de alas con datos reales: a la izquierda el Guardián destacado (el más cerca de mejorar), a la derecha "Tu Vigilia" (oro, Ofrendas y altares, misiones, Ruta).
  - En combate, el campo enmarcado y la bandeja de cartas a un lado.
- **Pantallas muy bajas** (móvil girado): resultado con las estadísticas en una sola fila y textos secundarios ocultos.
