# Apertura 3D de las Ofrendas — informe del departamento de animación y 3D

**Organización (con honestidad):** el trabajo lo hizo una sola sesión con método de estudio: auditoría → dirección →
modelado → materiales y luz → animación → efectos → integración → control de calidad fotograma a fotograma. No hubo
15 personas ni 15 agentes: los 15 puestos del encargo se usaron como lista de revisión.

## Auditoría y decisión técnica
- No hay programa de modelado (Blender, Maya…) en el entorno, así que no se pueden hacer modelos en archivos aparte.
- El navegador sí dibuja 3D real (WebGL2).
- **Decisión:** modelos 3D construidos por código con **three.js 0.187** (versión fija), cargado solo en la pantalla de
  apertura. El combate sigue en PixiJS: la arquitectura no cambia.
- Coste: unos 600 KB más en el juego publicado (de 10,0 a 10,6 MB).
- Respaldo: si el equipo no tiene WebGL, o con `?sin3d` en la dirección, se usa la apertura 2D anterior.

## Modelos (`src/client/ui/sanctuary/three/models.ts`)
Las seis Ofrendas siguen el **diseño oficial** de la Ruta: urna de piedra con panza ancha y cuello, bandas de oro con
remaches, ventana de luz, rombo con gema, asas, borde de rocas, cristal facetado en la cima y estandarte de tela con su
emblema. Se arman con **piezas sueltas** (hasta unas 110 por Ofrenda), para que la rotura sea física.

| Ofrenda | Piedra / metal | Detalles propios |
|---|---|---|
| Ámbar | piedra cálida, oro | telas rojas que envuelven los costados |
| Cobalto | piedra azul, plata fría | corona de escarcha y carámbanos colgando de las bandas |
| Jade | piedra musgosa, bronce | raíces en espiral, hojas y flores |
| Ceniza | piedra oscura, hierro | telas violetas y una cadena |
| Primordial | mármol claro, oro | telas blancas y dos anillos orbitales de oro |
| Celestial | piedra violeta, oro | tercera banda, doble halo giratorio y estrella |

**Altar:** octogonal de piedra tallada, con zócalo de dos niveles, cuerpo con columnas y capiteles en las esquinas,
losa con borde luminoso, círculo de runas y emblema del elemento al frente. La Primordial y la Celestial llevan
molduras de oro y más anillos de runas (hexagrama y estrella de ocho puntas).

**Materiales:**
- Piedra rugosa con textura procedural (grano, vetas y bisel).
- Metal pulido con reflejos de entorno.
- Cristal con barniz (clearcoat), facetas y brillo propio.
- Tela mate.
- Grietas de luz aditivas.

## Animación (`OpeningScene3D.ts`)
Las elementales duran 4 s. La Primordial y la Celestial conservan las duraciones vigentes (×1,25 y ×1,5).

| Fase | Tiempo | Qué pasa |
|---|---|---|
| Reposo | 0–0,4 s | Motas y brillo suave; las telas ondean |
| Activación | 0,4–1,0 s | Runas, emblema y borde se encienden poco a poco; sube la luz del núcleo |
| Acumulación | 1,0–1,8 s | Levita con aceleración y frenado suaves, gira cada vez más rápido; anillos de energía, partículas en órbita y haz al altar |
| Máximo | 1,8–2,5 s | Anillos más rápidos, grietas de luz, las piezas empiezan a separarse; temblor y vibración de cámara muy leves |
| Ruptura | 2,5–3,1 s | Cada pieza sale despedida con su giro, gravedad y rozamiento; destello acotado, onda sobre la losa y partículas del elemento |
| Revelación | 3,1–4,0 s | La energía se disipa, la cámara se aleja y aparecen las recompensas reales delante del altar |

## Efectos por elemento y rareza
Partículas en el procesador gráfico, con tamaño, color y transparencia por partícula:
- **Ámbar:** brasas.
- **Cobalto:** cristales de escarcha en órbita.
- **Jade:** hojas y motas.
- **Ceniza:** humo violeta que tapa la luz y ceniza.
- **Primordial:** estrellas doradas y una **distorsión** en ondas alrededor del núcleo.
- **Celestial:** símbolos arcanos, **rayos divinos**, cuatro anillos, halos y distorsión más fuerte.

La rareza se nota en algo más que el brillo: más anillos, más partículas, más runas, ruptura más fuerte y más tiempo.

## Control de calidad (resultados reales)
- **Revisión fotograma a fotograma de las seis aperturas. Defectos encontrados y corregidos:**
  1. Las piezas perdían su sitio al separarse: el cristal y las bandas se iban al centro.
  2. Un anillo de energía quedaba de canto y se veía como una vara.
  3. La luz y el resplandor sobreexpuestos dejaban la imagen casi blanca.
  4. Un encuadre demasiado cercano.
  5. El destello de la ruptura blanqueaba la pantalla en Cobalto y en la Primordial.
  6. El halo y los anillos orbitales se quedaban flotando tras la ruptura.
- **Sistema:** recompensas reales de la economía (sin cambios); "Omitir animación" y tocar la pantalla saltan al final; un
  doble clic no reclama dos veces; la versión de respaldo funciona con `?sin3d`; 122 pruebas superadas; prueba en el
  navegador sin errores.
- **Rendimiento:** sin tarjeta gráfica, dibujando por software, la mediana es de 67 ms por fotograma. **En un equipo
  real no se ha podido medir**, porque este entorno no tiene GPU. Medidas de ahorro: densidad de dibujo de 1,5× en el
  móvil, resplandor a media resolución, menos partículas en equipos modestos y el bucle se para al cerrar la apertura.

## Limitaciones y trabajo pendiente
- Los modelos se generan por código. Un artista 3D, con Blender y texturas pintadas a mano, conseguiría más detalle:
  relieves esculpidos, desgaste real y mapas de normales.
  - **Especificación para encargarlos:** glTF con unas 3.000–6.000 caras por Ofrenda, separada en las mismas piezas
    (bloques, bandas, cristal, estandarte y extras), y texturas PBR de 1K (color, rugosidad, metal y normales).
  - El código ya está preparado para sustituir `buildOffering` por un glTF.
- Falta medir el rendimiento en un móvil real.
- Las tablas de tropas por rareza del encargo siguen sin definir. La apertura muestra las recompensas actuales
  (fragmentos, oro, esencia, reliquia y cosmético).
