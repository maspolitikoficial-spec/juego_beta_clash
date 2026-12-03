# VELARIA — Análisis general del juego (diciembre 2026)

Revisión hecha tras el rediseño. Cubre el código, las pruebas de estrés en el navegador, el equilibrio (180 partidas IA contra IA, `npm run meta`), la economía y la experiencia de uso.

## 1. Fallos encontrados y corregidos
| Fallo | Efecto | Arreglo |
|---|---|---|
| Cada vuelta de una partida al menú dejaba vivo el menú anterior: su temporizador de altares (cada segundo) y sus oyentes de teclado, almacenamiento y tamaño de ventana | Trabajo y memoria acumulados en sesiones largas. Escape podía actuar sobre un menú invisible | Cada menú comprueba ahora su propio marco, no el contenedor común (`MainMenu.ts`) |
| El emblema de Victoria/Derrota tapaba el título y, en el móvil, los botones quedaban fuera de la pantalla | No se veía "Victoria" y había que desplazar | Hueco reservado y versiones compactas para móvil y pantallas bajas |
| Ofrendas mal recortadas (piezas cortadas y fondo pegado) | Mal aspecto en el Santuario, la tienda y la victoria | Nuevo método de recorte para las seis |
| Personajes del campo emborronados | Pixel art difuso | Texturas pixel art nítidas (`render/pixelArt.ts`) |
| Datos pisando los rótulos pintados de la maqueta y banner de arena sin llenar su marco | Inicio descuidado | Datos colocados en los huecos y banner encajado al píxel |

## 2. Pruebas realizadas
- `npm test`: 142 pruebas superadas. `npm run typecheck`: sin errores. `tools/smoke-test.cjs`: sin errores.
- **Prueba de estrés en el navegador**, en móvil (400 × 820) y en PC (1440 × 900):
  - 880 pulsaciones al azar sobre todo lo pulsable y Escape cada cierto tiempo.
  - 4 partidas completas, con vuelta al menú tras cada una.
  - Resultado: **ningún error**. La memoria sube y baja con la recolección, sin acumulación clara (21 → 30-56 MB).
- **Simetría**: el mismo Guardián enfrentado en espejo (abajo contra arriba) acaba con la misma vida en los dos lados, salvo Ombú. En Ombú la diferencia viene de que sus Retoños brotan en un sitio aleatorio, no de un sesgo. En las 180 partidas el bando de abajo ganó 100 y el de arriba 80, una diferencia que puede ser azar con tan pocas partidas.
- **Flujos de la economía** probados en el navegador:
  - Comprar diamantes y Ofrendas.
  - "Abrir ya": 9 h de espera = 90 diamantes.
  - Comprar oro.
  - Cambiar el nombre.
  - Reclamar misiones.
  - Victoria con el almacén lleno.

## 3. Equilibrio (no se ha cambiado ningún número: lo decides tú)
Porcentaje de las veces que cada Guardián jugado estaba en el bando ganador, en todas las arenas:

| Guardián | % en el bando ganador | Lectura |
|---|---|---|
| Ombú | 56 % | El más fuerte: aguanta mucho y sus Retoños distraen |
| Nerea | 55 % | Muy eficiente: el mayor daño por Lumbre (454) y la mayor presión a faros entre las de 4 |
| Pira | 52 % | Equilibrada |
| Vey | 45 % | Vive poco (9 s de media). El +10 % de velocidad casi no cambia esto |
| Kaelo | 44 % | Mucho daño, pero recibe mucho y muere pronto |
| Brontar | 41 % | El más débil. Cuesta 6 y su Lumbre rinde poco (129 de daño por Lumbre). Su congelación al morir llega tarde, normalmente ya junto a los faros |

Propuestas para que decidas (ninguna aplicada):
1. **Brontar**: bajar su coste a 5, o que su onda helada al perder vida también ralentice.
2. **Kaelo**: +8-10 % de vida.
3. **Ombú**: Retoños cada 7 s en vez de 6, si quieres frenarlo.

**Eventos de arena**: la Niebla tóxica (Ceniza) es el más letal: el 9 % de las muertes y el 10 % del daño. Los demás causan entre el 1 % y el 4 %. Más de una de cada cuatro partidas llega a la Noche Cerrada.

## 4. Riesgos de diseño que conviene decidir
- **Abandonar no cuenta**: quien va perdiendo puede abandonar para no perder trofeos ni sumar derrotas. Propuesta: que abandonar cuente como derrota con la pérdida máxima de trofeos (−25).
- **Pagos reales**: la tienda no cobra (compra de prueba). Antes de publicar el juego hará falta una pasarela de pago, y la economía debería guardarse en un servidor: hoy todo vive en el navegador y se puede manipular.
- **Pack grande de diamantes**: se ha puesto en 1.050 (pediste 800) para cumplir tu regla de "cuanto más grande, más barato". Confírmalo.
- **Empate**: hoy no da ni quita trofeos (provisional).

## 5. Limitaciones conocidas
- El rendimiento real en el móvil no se puede medir aquí (no hay GPU). Las animaciones nuevas son CSS aceleradas; conviene probarlas en tu móvil.
- Ranked, Pase de temporada y cosméticos no existen todavía: aparecen como "Próximamente".
