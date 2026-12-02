# VELARIA — Art Bible (guía de identidad visual)

Referencia obligatoria para todo el trabajo visual. Se construyó **a partir de lo que ya existe y el usuario aprobó**: la
maqueta del menú, los mapas HD-2D, los sprites y las cartas de los Guardianes, las Ofrendas de la Ruta, el Santuario y el
Draco Infernal. Los tokens de esta guía son reales y viven en `src/client/styles.css` (bloque "ART BIBLE").

## 1. Identidad en una frase
**Fantasía medieval nocturna alrededor de los faros.** El mundo es pixel art HD-2D con luz cálida. La interfaz es un
objeto del mismo mundo: *pergamino nocturno* (tinta violeta profunda) con remates de oro viejo, gemas de Llama y
letra caligráfica. Todo pasa de noche y la luz la ponen los faros, las Llamas y la Lumbre.

## 2. Paleta

| Uso | Token | Valor | Regla |
|---|---|---|---|
| Fondo profundo | `--v-ink-0` | `#0c0916` | Fondo de página y de las escenas a pantalla completa |
| Panel | `--v-ink-1` → `--v-ink-2` | `#171224` → `#2a2040` | Degradado vertical: luz arriba, sombra abajo |
| Pulsable o elevado | `--v-ink-3` | `#3a2e52` | Cartas, fichas y botones secundarios |
| Remate de oro | `--v-gold` / `--v-gold-hi` / `--v-gold-lo` | `#c99a3a` / `#ffd98a` / `#5a3e14` | Marco doble: línea de oro y otra oscura por dentro. El oro brillante solo para lo seleccionado o importante |
| Texto | `--v-text` / `--v-text-2` / `--v-title` | `#f3e7cf` / `#cdbfa6` / `#ffe7b0` | Principal, secundario y títulos |
| Aliado / rival | `--v-ally` / `--v-foe` | `#5fb4ff` / `#ff7a6b` | Mismo significado en el campo, el marcador y los resultados |
| Correcto / aviso | `--v-ok` / `--v-warn` | `#8fe388` / `#ffc85a` | Solo para estados, nunca como decoración |
| Lumbre (recurso) | degradado | `#ffe39a` → `#f5b544` → `#c26a12` | Gema de coste, barra de Lumbre y botón principal |
| Llamas | `--amber` `--cobalt` `--jade` `--ash` | `#ffa53a` `#5fb4ff` `#7ee05a` `#b46bff` | Identidad de cada Guardián, Ofrenda y mapa. Ceniza es **violeta** (como su arte oficial), no gris |

**Rarezas de las Ofrendas** (las únicas rarezas que existen hoy). Se distinguen por la forma, no solo por el color:
- Elemental: 2 rombos y marco de oro simple.
- Primordial: 4 rombos, doble anillo de runas y hexagrama.
- Celestial: 5 rombos, triple anillo, estrella de ocho puntas y rayos divinos.

Las tropas **no tienen rareza todavía**: es una decisión pendiente del usuario. Cuando exista, cada rareza llevará su
propio marco (forma de la gema de esquina y número de remaches), además del color.

## 3. Materiales

| Material | Cómo se representa |
|---|---|
| Piedra | Gris azulado frío, bloques con canto iluminado arriba (mapas y altares del Santuario) |
| Oro viejo | Degradado de `#ffe39a` a `#6a3a0c`; filo claro en el borde superior; nunca plano |
| Tinta (paneles) | Violeta casi negro con degradado vertical suave; brillo radial cálido detrás de lo importante |
| Cristal y gema | Facetas con luz por cara y núcleo que late; brillo **aditivo** solo en el núcleo |
| Magia | Partículas aditivas con el color de su Llama; humo (Ceniza) en mezcla normal, que tapa la luz |
| Orgánico (Jade) | Hojas con degradado y nervio; raíces con corteza y filo de luz |

## 4. Lenguaje de formas
- **Marcos:** rectángulo con esquinas redondeadas pequeñas (10-16 px) y doble línea (oro + oscura). Nada de bordes de 1 px sin relieve.
- **Siluetas:** los personajes con contorno oscuro (`unitOutline`) para leerse sobre cualquier mapa; las Ofrendas con su silueta de vasija.
- **Símbolos:** rombo (Llama y coste), escudo (nivel), runa en círculo (altares).
- **Ornamento:** solo en los marcos y los títulos, nunca dentro de la información.

## 5. Tipografía

| Nivel | Fuente | Uso |
|---|---|---|
| Título | Alegreya 900 | Nombres de pantalla, ventanas y resultados (Victoria, Derrota) |
| Subtítulo y botón | Alegreya 800 | Botones, nombres de carta y de Ofrenda |
| Texto | Alegreya Sans 500-700 | Descripciones y ayudas |
| Etiqueta | Alegreya Sans 800, mayúsculas con espaciado | "PARTIDAS", "FAROS APAGADOS" |
| Números | **Cifras alineadas y de ancho fijo** (`lining-nums tabular-nums`) | Estadísticas, temporizadores y cantidades (no bailan al cambiar) |
| Números del campo | Pixelify Sans | Solo los números de daño que flotan sobre el combate (mundo pixel art) |

Tamaños mínimos legibles en el móvil: 11 px las etiquetas y 13 px el texto.

## 6. Lenguaje de movimiento

| Token | Valor | Para qué |
|---|---|---|
| `--ease-out` | `cubic-bezier(.22, 1, .36, 1)` | Entradas: llegan rápido y frenan suave |
| `--ease-in` | `cubic-bezier(.55, 0, 1, .45)` | Salidas |
| `--ease-pop` | `cubic-bezier(.2, 1.4, .4, 1)` | Ventanas y recompensas: pequeño rebote |
| `--t-fast` | 0,12 s | Respuesta a un toque (pulsación y selección) |
| `--t-mid` | 0,28 s | Ventanas, cambio de pantalla y de estado |
| `--t-slow` | 0,6 s | Celebraciones (recompensas, subir de nivel) |

Reglas:
- La interfaz responde en 0,12 s o menos.
- Una pantalla entra una sola vez: los redibujados no repiten su entrada.
- Lo espectacular se guarda para lo que importa: aperturas, eventos de arena, victorias.
- Con "reducir movimiento" activado en el sistema se quitan las animaciones decorativas.

## 7. Luz
- La luz tiene una fuente visible: faro, Llama, cristal o vela.
- El resplandor (bloom) solo en los núcleos de luz, nunca en el texto.
- Las escenas usan viñeta y profundidad de campo (HD-2D). La interfaz no lleva desenfoque, salvo el fondo de las ventanas.

## 8. Composición e interfaz
- Por pantalla: **un dato principal, uno o dos secundarios** y el resto en tercer plano (ver Progresión: blasón de nivel → barra → camino).
- El botón principal es siempre de oro y único por vista. Los secundarios, con marco de oro sobre tinta.
- Los estados se distinguen sin depender solo del color:
  - **Seleccionado:** oro brillante y elevación.
  - **Deshabilitado:** en gris.
  - **Listo:** pulso suave y "¡Reclamar!".
  - **Bloqueado:** candado.

## 9. Adaptación a móvil y PC
- **Móvil en vertical:** una columna; cartas de 86 px de alto; objetivos táctiles de 44 px o más.
- **Pantalla apaisada** (PC, móvil en horizontal o tableta girada):
  - El campo ocupa toda la altura.
  - La mano de cartas pasa a un lado, en 2 × 2, con cartas hasta 170 px.
  - En PC se muestran las teclas de cada carta.
- **Densidad de dibujo:** el campo se dibuja a la resolución real de pantalla (máximo 2×). Los lienzos de efectos usan
  1,5× en el móvil.

## 10. Auditoría artística (diciembre 2026)

| Elemento | Valoración | Acción |
|---|---|---|
| Mapas HD-2D (5), sprites, ilustraciones de carta, Ofrendas oficiales, Draco | Excelente | Mantener (decisión del usuario) |
| Menú principal (maqueta v2), Colección y ficha, Ruta | Excelente / Bueno | Mantener |
| Santuario y aperturas | Bueno | Mantener; mejoras futuras en la sección 11 |
| **Partida (HUD y mano), Pausa, Resultado, avisos y carga** | **Deficiente: parecían de otro juego** (azul marino y letra pixelada) | **Rediseñado** con el material común |
| Progresión | Mejorable (lista plana sin jerarquía) | **Rediseñada**: blasón, barra y camino de niveles |
| Tipografía de los números | Mejorable (cifras de estilo antiguo) | **Corregida**: cifras alineadas en todo el juego |
| Movimiento de los paneles | Defecto (la entrada se repetía en cada redibujado) | **Corregido** |
| Misiones, Tienda, Pase y Ranked | Inexistente (sistemas por diseñar) | No se inventan pantallas de sistemas que no existen |
| Rarezas de tropa | Inexistente (no hay datos) | Pendiente de la decisión del usuario |

## 11. Limitaciones reales y trabajo pendiente
- Los personajes se animan con una malla deformable (sin fotogramas). Con hojas de animación del usuario (reposo, andar, atacar) daría un salto de calidad.
- Las Ofrendas, el Santuario y el Draco proceden de imágenes pequeñas ampliadas con IA: son nítidos, pero no tienen el
  detalle de un original a alta resolución.
- PixiJS (2D) no tiene materiales 3D reales. Los "materiales" son degradados, luz aditiva y sombras pintadas; es lo
  adecuado para HD-2D, pero no es calidad 3D AAA.
