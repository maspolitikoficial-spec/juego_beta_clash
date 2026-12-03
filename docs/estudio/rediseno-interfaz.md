# VELARIA — Rediseño integral de la interfaz (informe)

Trabajo hecho siguiendo la estructura de un estudio de UI/UX de 20 perfiles: dirección creativa, UI, UX, arte, HUD, menús, tipografía, iconos, ilustración, movimiento, interacción, materiales, luz, integración, adaptación, QA y rendimiento.
- **Cómo se trabajó:** esos perfiles se usaron como estructura de trabajo y de revisión. No se lanzaron agentes reales en este encargo: todo lo diseñó, programó y revisó una sola sesión.
- **Capturas:** en `docs/estudio/ui/antes/`, `docs/estudio/ui/despues/` y `docs/estudio/ui/comparativas/` (antes a la izquierda, después a la derecha), en móvil (400 × 820), PC (1440 × 900) y móvil girado (844 × 390).

## 1. Auditoría (antes)

| Problema | Dónde |
|---|---|
| En PC el juego era una columna de móvil perdida en un fondo violeta plano; la mitad de la pantalla, vacía | Todas las pantallas en PC |
| Todas las pestañas usaban el mismo rectángulo violeta con doble línea de oro | Progresión, Misiones, Tienda, Novedades, Ajustes, Duelo |
| Títulos sin jerarquía que se partían en dos líneas | Novedades, Colección |
| Ajustes con aspecto de formulario web (casilla nativa, campo plano) | Ajustes |
| Novedades: un muro de texto | Novedades |
| Tienda: un panel vacío con "Próximamente" | Tienda |
| Carga: un recuadro azul marino vacío | Carga de partida |
| Datos superpuestos a los rótulos pintados de la maqueta ("Ruta de Velaria", "Ofrendas") | Inicio |
| El banner de arena no llenaba su marco: se veía el fondo pintado | Inicio |
| Gemas de valor con bordes difuminados y números simples | Colección, mano de combate |
| Personajes del campo emborronados (el sprite se reducía con suavizado) | Combate |
| Iconos de la ficha esquemáticos; "Daño por segundo" repetía la espada | Ficha de Guardián |
| Ofrenda de Ceniza mal recortada (le faltaba la mitad derecha y la base) | Santuario, menú, victoria |
| El emblema de Victoria tapaba el título y en el móvil los botones quedaban fuera | Resultado |

## 2. Identidad y Design System
Están definidos en `docs/arte/design-system.md`:
- La identidad: piedra, tinta, oro con filigrana, gemas, pergamino y lacre, con una ambientación propia en cada pantalla.
- Los tokens, los componentes, el movimiento y la adaptación.

## 3. Qué se ha rediseñado

| Pantalla | Cambio |
|---|---|
| Inicio | Fondo del mundo con la arena elegida. Datos colocados en los huecos de la maqueta. Banner de arena encajado al píxel en su marco. Fichas superiores: Trofeos · Diamantes · Victorias (con rótulo al pasar el ratón) y nueva ficha de oro |
| PC | Alas laterales: Guardián destacado y "Tu Vigilia" (datos reales, pulsables) |
| Progresión | Blasón con anillo de experiencia, constelación de niveles, estadísticas con iconos y tablilla de experiencia |
| Misiones | Tablón de avisos: pergaminos clavados, sellos de lacre por cadena, barra de tinta, medallón de recompensa, sello "Cumplida" |
| Tienda | Bazar: monedero, packs de diamantes (+17 % y +25 % de diamantes por euro), Ofrendas a cambio de diamantes, cosméticos "Próximamente" y confirmación de compra (de prueba, sin cobro) |
| Novedades | Carta en pergamino lacrada, secciones con icono y escritas con tinta |
| Ajustes | Grupos tallados (Perfil, Gráficos, Sonido, Datos), interruptor rúnico, borrar progreso con doble confirmación |
| Perfil (nuevo) | Retrato, nombre editable (gratis cada 6 meses o 60 diamantes), nivel, trofeos y 9 estadísticas |
| Duelo | Rivales como placas con emblema y descripción; arenas con sello de Llama; pasos "1 · Elige rival" y "2 · Elige arena" |
| Colección y ficha | Gemas de coste nítidas, emblemas de Llama vivos, iconos de estadística profesionales en medallones |
| Santuario | Mismo marco, rótulos grabados y selector de Ofrendas integrado; Ceniza recortada de nuevo |
| Combate | Campo enmarcado, marcador de bronce con escudos de faros, pausa con medallón, bandeja de piedra, cartas con marco de Llama, gemas de Lumbre, avisos en cartela de bronce, personajes en pixel art nítido |
| Pausa | Rótulo, iconos en los botones, "Abandonar" en brasa y aviso de que no cuenta la partida |
| Resultado | Emblema con rayos y título en oro (Victoria), brasa (Derrota) o violeta (Empate); recompensas en fichas (PX, oro, trofeos), estadísticas con iconos y versiones compactas |
| Carga | La arena que se prepara, logotipo, runa giratoria, barra y un consejo real |

## 4. Pruebas
- `npm test`: 140 pruebas superadas (incluye diamantes, tienda, trofeos, misiones y Ofrenda por victoria).
- `npm run typecheck`: sin errores.
- `node tools/smoke-test.cjs`: menú, duelo, colección y partida, sin errores.
- Recorrido en navegador de las 17 pantallas en móvil, PC y móvil girado. Revisado de cerca: Inicio, Novedades, Misiones, Progresión, Santuario, la ficha, las gemas, el banner, la Victoria y la Derrota.
- Flujos probados en navegador:
  - Comprar un pack de prueba (+420), comprar una Primordial (−400, queda en el almacén) y cambiar el nombre (gratis la primera vez; la segunda pide 60 diamantes).
  - Reclamar misiones.
  - Victoria con el almacén lleno (elegir oro o cambiar).

## 5. Pendiente y limitaciones
- No hay pasarela de pago: la compra de diamantes es de prueba (lo indica la ventana).
- Ranked, Pase de batalla y cosméticos no existen todavía. Sus pantallas no se han inventado: aparecen como "Próximamente" donde corresponde.
- En el móvil girado, el menú (maqueta vertical) queda pequeño por la altura disponible.
- No hay GPU en este entorno: el rendimiento real de las animaciones se ha comprobado solo por construcción (CSS acelerado, sin bucles de JavaScript); conviene confirmarlo en un móvil real.
