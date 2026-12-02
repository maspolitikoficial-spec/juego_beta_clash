# VELARIA — Documento de Diseño v0.1 (para revisión)

> **Nota de vigencia (auditoría de diciembre de 2026).** Este documento es el diseño inicial. Varias cifras y reglas
> cambiaron después por decisión del usuario y **mandan los datos y `docs/decisiones.md`**: vida de los faros
> (3.640 / 2.160), estadísticas de los Guardianes (ver `src/data/characters/`), mazo de 6 cartas, Ofrendas con
> contenido aleatorio y niveles de Guardián 1–15 (ver `src/economy/config.ts`). Las monedas "Cera" y la "Senda del
> Guardafaros" no existen en el juego actual. Pendiente del usuario: decidir si se reescribe este GDD.


> Estado: **propuesta pendiente de aprobación**. No se ha empezado la producción. Todos los números son valores de partida que se ajustarán con simulación automática y pruebas de juego.

Índice
1. Fase 1: investigación del género
2. Tres conceptos y comparación
3. Concepto recomendado: Velaria (universo, historia, identidad visual)
4. Funcionamiento del combate
5. Los 20 personajes
6. Mecánicas diferenciales: análisis y decisión
7. Progresión y economía (sin pay to win)
8. UX/UI
9. Alcance del MVP y hoja de ruta
10. Arquitectura técnica
11. Decisiones que necesito que apruebes

---

## 1. Fase 1: investigación del género

| Referente | Qué hace bien | Qué problemas tiene | Qué nos llevamos |
|---|---|---|---|
| Clash Royale | Partidas de 3 min, decisiones constantes, recurso legible, información de cartas clara, retraso de despliegue que oculta la latencia | Las mejoras por nivel dan ventaja a quien paga; meta que se estanca; mano aleatoria que a veces te deja sin respuesta; hechizos baratos que castigan sin contrajuego; pocas formas de remontar salvo el recurso doble | Formato corto, recurso con regeneración, despliegue con retraso, estructuras como objetivo |
| Brawl Stars | Personajes con personalidad fuerte, siluetas reconocibles, modos rotativos | Escalada de poder (cada novedad más fuerte); mejoras de pago | Cada personaje con identidad visual y de juego inmediata |
| League of Legends | Roles claros, combinaciones, objetivos neutrales (dragones) que fuerzan decisiones de mapa | Partidas largas, curva de aprendizaje muy dura | Objetivos neutrales con recompensa, roles |
| Dota 2 | Interacción entre habilidades (revelar invisibles, controles, contrajuego) | Complejidad abrumadora | Habilidades que se contrarrestan entre sí de forma lógica |
| Teamfight Tactics | Sinergias por rasgos, construir una estrategia | Mucha aleatoriedad, partidas largas | Sinergias por afinidad, pero sin azar |
| Marvel Snap | Partidas muy cortas, cada carta hace una cosa memorable | Modificadores de mapa aleatorios que deciden partidas | Claridad de "una carta, una idea"; azar fuera del modo clasificatorio |
| Into the Breach | Telegrafía lo que va a pasar: el jugador decide con información | Juego de un jugador | **Toda habilidad peligrosa se anuncia antes de ocurrir** |
| Warcraft Rumble | Objetivos en el mapa durante la partida | Progresión lenta y de pago | Un objetivo central que da recurso |

**Conclusiones**
1. El formato corto con recurso y despliegue funciona; no hay que reinventarlo, sino darle más decisiones por minuto.
2. Los mayores problemas del género no son de combate sino de **justicia**: ventajas de pago, azar que decide partidas y habilidades sin contrajuego.
3. La oportunidad está en: objetivos de mapa que obliguen a elegir dónde luchar, sinergias visibles en el campo, información clara (habilidades anunciadas, próximas cartas visibles) y una progresión que nunca toque las estadísticas en el modo competitivo.

---

## 2. Tres conceptos y comparación

### Concepto A — "Mareas de Coral"
Archipiélago de islas vivas. Cada 40 s sube o baja la marea: con marea alta se inundan los pasos laterales y solo queda el central; con marea baja aparecen tres rutas.
- Fortaleza: muy visual y con un gancho fácil de explicar.
- Riesgo: el mapa cambia constantemente, cuesta leerlo en móvil, y hay que equilibrar los personajes para dos mapas distintos.

### Concepto B — "Engranaje Eterno"
Mundo de relojería. Las unidades manipulan el tiempo: acelerar aliados, rebobinar enemigos, congelar zonas.
- Fortaleza: temática original y mecánicas sorprendentes.
- Riesgo: rebobinar y deshacer es frustrante para quien lo sufre, difícil de leer y muy complejo para el juego en red.

### Concepto C — "Velaria" (luz contra bruma)
Un mundo devorado por una niebla viva. Las últimas ciudades sobreviven alrededor de faros que queman Lumbre. Los duelos son por las Ascuas, fragmentos de la llama original que emergen de la niebla.
- Fortaleza: la temática explica todas las reglas (estructuras = faros, recurso = Lumbre, objetivo neutral = Ascuas, prórroga = Noche Cerrada). Las cuatro "Llamas" dan afinidades naturales para sinergias y colores fáciles de leer.
- Riesgo: la estética de "luz y oscuridad" es habitual; hay que ejecutar bien la identidad visual para que no parezca genérica.

| Criterio (1-5) | A. Mareas | B. Engranaje | C. Velaria |
|---|---|---|---|
| Originalidad | 4 | 5 | 4 |
| Legibilidad en móvil | 2 | 2 | 5 |
| Profundidad estratégica | 4 | 4 | 4 |
| Riesgo de diseño (5 = bajo) | 2 | 1 | 4 |
| Coste de arte para el MVP (5 = bajo) | 2 | 3 | 4 |
| Potencial de expansión (temporadas, lore) | 3 | 3 | 5 |
| Encaje con la base del género | 3 | 3 | 5 |
| **Total** | **20** | **21** | **31** |

**Recomendación: Velaria.** Es el que mejor combina claridad para el principiante con profundidad para el competitivo, y su universo da para años de temporadas. La idea de las mareas de A no se pierde: queda como posible modo de evento futuro.

---

## 3. Velaria: universo, historia e identidad

**Nombre de trabajo:** VELARIA (de *vela* y *velar*, hacer guardia de noche). Habrá que comprobar la disponibilidad de marca antes de usarlo comercialmente.

**Historia.** Hace siglos, la Bruma, una niebla viva que borra recuerdos, cubrió el mundo. Solo resistieron las Ciudades-Faro, que queman Lumbre, un fuego alimentado de memoria. La llama original se partió en cuatro Llamas, y cada ciudad aprendió a avivar una de ellas. De la Bruma emergen a veces Ascuas, restos de la llama original, y quien las recoge mantiene su faro encendido otra noche. Los Guardafaros (los jugadores) se enfrentan en Vigilias: duelos para apagar el faro rival y quedarse con su Lumbre.

**Las cuatro Llamas (afinidades)**

| Llama | Tema | Estilo de juego | Color |
|---|---|---|---|
| Ámbar | Forja, voluntad, fuego | Presión y daño | Naranja dorado |
| Cobalto | Escarcha, memoria fría | Control y defensa | Azul hielo |
| Jade | Savia, vida | Apoyo, invocación, resistencia | Verde |
| Ceniza | Lo olvidado, sombras | Asesinos, engaño, trucos | Violeta grisáceo |

**Identidad visual**
- Escenario: suelo de piedra y madera iluminado solo cerca de los faros; la Grieta de Bruma (el "río") es una franja de niebla viva que se mueve.
- Personajes: estilizados en 2.5D, siluetas exageradas que se reconocen solo por la forma; cada uno lleva una fuente de luz con el color de su Llama.
- Equipos: el color de Llama identifica la afinidad; el equipo se indica con un aro bajo los pies y con una forma distinta (círculo aliado, rombo rival), para que funcione también en modo daltónico.
- Tono: aventura nocturna cálida, no terror. Humor ligero en las personalidades.

---

## 4. Funcionamiento del combate

### Reglas base
| Elemento | Decisión | Por qué |
|---|---|---|
| Formato | 1 contra 1, vertical, una mano | El móvil es la plataforma principal |
| Campo | 18 × 30 casillas, dos carriles, la Grieta en el centro con dos puentes | Formato probado y legible; la novedad va en las reglas, no en un mapa confuso |
| Estructuras | 1 Gran Faro (3.800 vida, alcance 7,5) y 2 Faroles (2.200 vida, alcance 7) por jugador | Tres objetivos dan decisiones de carril |
| Duración | 3:00 + hasta 1:30 de Noche Cerrada | Corto pero con margen para remontar |
| Recurso | **Lumbre**: empieza en 6, máximo 10 | |
| Regeneración | 1 cada 2,7 s (0:00-2:00); x2 en el último minuto (Crepúsculo); x2 en Noche Cerrada | Cerca de 94 de Lumbre por partida normal; el final siempre es intenso |
| Mazo | 8 personajes; 4 en mano; **las 2 próximas cartas visibles** | Planificación en lugar de suerte |
| Despliegue | En tu mitad. Si apagas un Farol, puedes desplegar más adelante en ese carril. Retraso de despliegue de 1 s | Oculta la latencia del juego en red y da tiempo a reaccionar |
| Límite de unidades | 14 entidades por jugador (invocaciones incluidas) | Legibilidad y rendimiento; evita el "spam" de invocaciones |
| Victoria | Apagar el Gran Faro = victoria inmediata. Si se acaba el tiempo, gana quien haya apagado más faros | |
| Desempate | Noche Cerrada (1:30): el primer faro apagado gana. Si nadie apaga ninguno, gana quien conserve **más porcentaje de vida total en sus estructuras**. El empate exacto es casi imposible | Sin empates en el modo clasificatorio |

### Remontadas: dos mecanismos medidos
1. **Rescoldo:** cuando pierdes un Farol recibes +2 de Lumbre al instante. Ayuda a estabilizar sin regalar la partida.
2. **Ascuas** (objetivo neutral, ver 6.2): ofrecen recurso a quien se arriesgue a disputarlas, aunque vaya perdiendo.

### Equilibrio entre ataque y defensa
- Los faros hacen unos 100 de daño por segundo: una unidad sola no tira un faro, un empuje bien combinado sí.
- **El MVP no tiene hechizos de daño directo.** Todo el daño viene de personajes que se pueden matar, bloquear o desviar. Así desaparece la frustración de "perdí por un hechizo de 2 al final" y cada golpe tiene contrajuego. Si las pruebas demuestran que faltan herramientas para cerrar partidas, introduciremos "Rituales" con cuidado.

---

## 5. Los 20 personajes

### Escala de referencia
- **Alcance:** en casillas. 1 = cuerpo a cuerpo.
- **Movimiento:** Lenta 0,8 · Media 1,1 · Rápida 1,5 · Muy rápida 2,0 casillas por segundo.
- **Objetivos:** T = terrestres, A = aéreos, E = estructuras (faros y edificios).
- **DPS:** daño por segundo, derivado de daño y velocidad de ataque.
- Valores iniciales de nivel único: todos los jugadores combaten con las mismas estadísticas (ver sección 7).

### Resumen del plantel

| # | Personaje | Llama | Rol | Coste | Vida | Daño | Vel. at. | DPS | Alcance | Mov. | Objetivos |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Brontar, el Yunque Vivo | Ámbar | Tanque | 6 | 3600 | 200 | 1,6 s | 125 | 1 | Lenta | Solo E |
| 2 | Kaelo, Duelista de Brasa | Ámbar | Guerrero | 4 | 1500 | 170 | 1,2 s | 142→206 | 1,2 | Media | T |
| 3 | Pira | Ámbar | Distancia (área) | 4 | 620 | 150 | 1,7 s | 88 | 5 | Media | T, A |
| 4 | Fragua, la Artificiera | Ámbar | Defensiva | 4 | 500 (+ Morterete 900) | 60 (Morterete 130) | 1,0 s (2,2 s) | 60 (59) | 1 (3-7) | Media | T |
| 5 | Mecha | Ámbar | Especialista | 3 | 420 | 650 (carga) | — | — | 0,5 | Muy rápida | Solo E |
| 6 | Hielmo, el Centinela Escarchado | Cobalto | Tanque | 5 | 2600 | 110 | 1,3 s | 85 | 1 | Lenta | T |
| 7 | Nerea Vientoalto | Cobalto | Distancia | 4 | 560 | 230 | 1,9 s | 121 | 7 | Media | T, A |
| 8 | Nívea, Tejedora de Escarcha | Cobalto | Control | 4 | 800 | 70 | 1,2 s | 58 | 5 | Media | T, A |
| 9 | Marejada | Cobalto | Control | 3 | 950 | 90 | 1,4 s | 64 | 1,5 | Media | T |
| 10 | Atalaya de Cobalto | Cobalto | Defensiva (edificio) | 4 | 1300 | 60 | 0,8 s | 75 | 6 | — | T, A |
| 11 | Ombú, el Árbol Errante | Jade | Tanque / Invocador | 5 | 2200 | 90 | 1,5 s | 60 | 1 | Lenta | T, E |
| 12 | Abrilia, Pastora de Enjambres | Jade | Invocadora | 4 | 700 | 60 | 1,0 s | 60 | 4 | Media | T, A |
| 13 | Sálvea, la Curandera | Jade | Apoyo | 3 | 650 | — (cura 55/s) | — | — | 4 | Media | Aliados |
| 14 | Torcalo, Escudero de Corteza | Jade | Guerrero / Apoyo | 3 | 1100 | 100 | 1,1 s | 91 | 1 | Media | T |
| 15 | Garra de Jade | Jade | Defensiva (edificio) | 3 | 700 | 50 | 1,0 s | 50 | 1,5 | — | T |
| 16 | Vey, la Sombra | Ceniza | Asesina | 3 | 700 | 260 | 1,5 s | 173 | 1 | Rápida | T |
| 17 | Grajo, Corsario de Ceniza | Ceniza | Distancia (aérea) | 4 | 800 | 110 | 1,2 s | 92 | 3 | Rápida | T, A |
| 18 | Hermanos Hollín (×3) | Ceniza | Enjambre | 2 | 210 c/u | 70 | 1,0 s | 70 c/u | 0,8 | Muy rápida | T |
| 19 | Morvane, Señor de las Cenizas | Ceniza | Especialista | 5 | 1000 | 120 | 1,4 s | 86 | 3 | Media | T, A |
| 20 | Umbría | Ceniza | Control | 4 | 900 | 80 | 1,3 s | 62 | 3 | Media | T, A |

Coste medio del plantel: 3,95. Hay 8 personajes que atacan al aire; las unidades aéreas son Grajo y los Zumbones de Abrilia.

---

### 1. Brontar, el Yunque Vivo — Tanque · Ámbar · Coste 6
- **Diseño y personalidad:** coloso de hierro forjado con una caldera encendida en el pecho y un yunque por puño. Lento, solemne, habla poco y siempre en refranes de herrero.
- **Historia:** el primer gólem forjado en la ciudad de Ámbar para empujar la Bruma fuera de las murallas. Aún cree que esa es su única misión.
- **Estadísticas:** 3600 vida · 200 daño · 1,6 s · alcance 1 · lento · solo estructuras.
- **Habilidad, Caldera:** cada vez que pierde un 25 % de su vida máxima, emite un pulso de calor que hace 120 de daño y empuja 1 casilla a los enemigos cercanos (máximo 3 veces).
- **Fortalezas:** absorbe el fuego de los faros; abre paso a unidades frágiles; castiga a quien le rodea con unidades pequeñas.
- **Debilidades:** caro y lento; ignora a las unidades, así que el daño constante sin oposición le derrite; vulnerable a quien le inmoviliza.
- **Sinergias:** Sálvea (curación), Umbría (los faros no pueden apuntarle), Morvane (resurrección), Pira (limpia lo que le rodea).
- **Funciona bien contra:** Atalaya, Fragua, defensas de daño bajo.
- **Le cuesta contra:** Kaelo, Hermanos Hollín, Nívea, Garra de Jade.
- **Función:** condición de victoria lenta; empujes de final de partida.

### 2. Kaelo, Duelista de Brasa — Guerrero · Ámbar · Coste 4
- **Diseño y personalidad:** espadachín joven con una hoja al rojo vivo y una capa chamuscada. Fanfarrón, pero honorable: siempre saluda antes de un duelo.
- **Historia:** campeón de las arenas de la forja, expulsado por negarse a perder un combate amañado. Recorre los faros buscando rivales dignos.
- **Estadísticas:** 1500 vida · 170 daño · 1,2 s · alcance 1,2 · media · terrestres.
- **Habilidad, Brasa creciente:** cada golpe consecutivo al mismo objetivo suma +15 % de daño (hasta +45 %). Si cambia de objetivo, se pierde.
- **Fortalezas:** el mejor contra tanques y estructuras defensivas; muy eficiente en duelos largos.
- **Debilidades:** los enjambres y los empujones reinician su bonificación; no ataca al aire.
- **Sinergias:** Torcalo (escudo), Sálvea, Umbría.
- **Funciona bien contra:** Brontar, Hielmo, Ombú, Atalaya.
- **Le cuesta contra:** Hermanos Hollín, Marejada, Grajo, Abrilia.
- **Función:** respuesta a tanques; también puede presionar un faro.

### 3. Pira — Distancia (área) · Ámbar · Coste 4
- **Diseño y personalidad:** niña piromante con un farol enorme a la espalda del que salen llamas. Traviesa, impaciente, se ríe de todo.
- **Historia:** aprendiz de farera que encendió por accidente la torre entera. Desde entonces la dejan "ayudar" solo en las Vigilias.
- **Estadísticas:** 620 vida · 150 daño en área (radio 1,2) · 1,7 s · alcance 5 · media · terrestres y aéreos.
- **Habilidad, Suelo ardiente:** cada tercer ataque deja el suelo ardiendo 2 s (40 de daño por segundo).
- **Fortalezas:** limpia enjambres e invocaciones; controla zonas.
- **Debilidades:** frágil; pierde contra asesinos y contra quien tiene más alcance.
- **Sinergias:** Brontar, Hielmo (tanques delante), Torcalo.
- **Funciona bien contra:** Hermanos Hollín, Abrilia y sus Zumbones, Ombú (sus Retoños).
- **Le cuesta contra:** Vey, Nerea, Grajo.
- **Función:** apoyo de empuje y defensa antienjambres.

### 4. Fragua, la Artificiera — Defensiva · Ámbar · Coste 4
- **Diseño y personalidad:** ingeniera enana con gafas de soldar y una mochila llena de piezas. Gruñona, perfeccionista, siempre está ajustando algo.
- **Historia:** diseñó las defensas de media ciudad de Ámbar. No se fía de ninguna máquina que no haya construido ella.
- **Estadísticas:** Fragua: 500 vida · 60 daño · 1,0 s · cuerpo a cuerpo. **Morterete:** 900 vida · 130 daño en área (radio 1) · 2,2 s · alcance de 3 a 7 · dura 40 s.
- **Habilidad, Taller de campaña:** construye el Morterete en 2 s donde se despliega y se queda reparándolo (40 de vida por segundo). Si Fragua cae, deja de repararlo.
- **Fortalezas:** defensa de zona muy duradera mientras ella sigue viva; castiga a los grupos que se acercan desde lejos.
- **Debilidades:** el Morterete no puede disparar a menos de 3 casillas; las unidades rápidas se meten dentro.
- **Sinergias:** Hielmo, Marejada (mantienen a los enemigos lejos), Garra de Jade.
- **Funciona bien contra:** Torcalo, Marejada, Pira, empujes lentos.
- **Le cuesta contra:** Hermanos Hollín, Vey, Brontar, Mecha.
- **Función:** defensa de una zona; obliga al rival a cambiar de carril.

### 5. Mecha — Especialista · Ámbar · Coste 3
- **Diseño y personalidad:** zapadora menuda con casco de minero y una mecha encendida a modo de coleta. Habla rapidísimo y nunca se queda quieta.
- **Historia:** abría túneles bajo la Bruma hasta que descubrió que le gustaba más volar cosas por los aires.
- **Estadísticas:** 420 vida · carga de 650 a estructuras · muy rápida · solo estructuras.
- **Habilidad, Carga explosiva:** corre hasta la estructura más cercana y planta una carga que explota a los 3 s. **Contrajuego:** cualquier unidad enemiga terrestre que toque la carga 1 s la desactiva. La cuenta atrás es visible para los dos jugadores.
- **Fortalezas:** amenaza barata y rápida; obliga al rival a guardar unidades.
- **Debilidades:** cualquier unidad barata la anula; inútil si el rival tiene tropas cerca.
- **Sinergias:** Umbría (la carga queda dentro de la penumbra), Brontar (ataca mientras el rival defiende a Brontar), Hermanos Hollín.
- **Funciona bien contra:** Atalaya, Morterete, mazos con pocas unidades baratas.
- **Le cuesta contra:** Hermanos Hollín, Retoños de Ombú, Hielmo, Garra de Jade.
- **Función:** presión barata y castigo de las malas gestiones de recurso.

### 6. Hielmo, el Centinela Escarchado — Tanque · Cobalto · Coste 5
- **Diseño y personalidad:** caballero de armadura cubierta de hielo con un escudo-torre del que cae escarcha. Sereno, protector, nunca da un paso atrás.
- **Historia:** guardián de la Biblioteca Helada, donde Cobalto conserva los recuerdos que la Bruma no ha podido robar.
- **Estadísticas:** 2600 vida · 110 daño · 1,3 s · alcance 1 · lento · terrestres.
- **Habilidad, Aliento gélido:** sus golpes ralentizan un 25 % durante 2 s; los enemigos a 2 casillas de él atacan un 15 % más despacio.
- **Fortalezas:** tanque que también defiende; reduce el daño de los grupos que le rodean.
- **Debilidades:** daño bajo; no ataca al aire; pierde contra daño sostenido de un único objetivo.
- **Sinergias:** Pira, Nerea (protege tiradores), Fragua.
- **Funciona bien contra:** Torcalo, Marejada, Vey, Mecha.
- **Le cuesta contra:** Kaelo, Hermanos Hollín, Grajo.
- **Función:** tanque de contraataque: defiende y después avanza.

### 7. Nerea Vientoalto — Distancia · Cobalto · Coste 4
- **Diseño y personalidad:** tiradora de largo alcance con un arco de hielo y un catalejo. Fría, precisa, de pocas palabras.
- **Historia:** vigía de la torre más alta de Cobalto, capaz de ver a través de la Bruma. Dice que nunca falla. Es casi cierto.
- **Estadísticas:** 560 vida · 230 daño · 1,9 s · alcance 7 · media · terrestres y aéreos.
- **Habilidad, Disparo preciso:** el primer disparo contra cada nuevo objetivo hace +50 % de daño.
- **Fortalezas:** el mayor alcance del juego; castiga a los apoyos y a las defensas desde lejos.
- **Debilidades:** frágil; ataca despacio; pierde contra enjambres y asesinos.
- **Sinergias:** Hielmo, Torcalo, Ombú (alguien que la proteja).
- **Funciona bien contra:** Pira, Abrilia, Sálvea, Atalaya, Umbría.
- **Le cuesta contra:** Vey, Hermanos Hollín, Grajo.
- **Función:** daño de apoyo, castigo a distancia.

### 8. Nívea, Tejedora de Escarcha — Control · Cobalto · Coste 4
- **Diseño y personalidad:** hechicera de hilos de hielo que flotan a su alrededor como un telar. Calmada y enigmática; habla en susurros.
- **Historia:** teje con hielo los recuerdos que Cobalto quiere conservar. Ha aprendido a "tejer" también a sus enemigos.
- **Estadísticas:** 800 vida · 70 daño · 1,2 s · alcance 5 · media · terrestres y aéreos.
- **Habilidad, Prisión de escarcha:** cada 7 s congela 1,5 s a la unidad enemiga **de mayor coste** dentro de su alcance. Un círculo avisa 0,5 s antes. No afecta a estructuras.
- **Fortalezas:** neutraliza las cartas caras; muy fuerte en defensa.
- **Debilidades:** daño bajo; inútil contra enjambres baratos.
- **Sinergias:** Kaelo (golpes gratis sobre el objetivo congelado), Nerea, Hielmo.
- **Funciona bien contra:** Brontar, Ombú, Morvane, Kaelo.
- **Le cuesta contra:** Hermanos Hollín, Vey, Abrilia.
- **Función:** control de cartas caras; ritmo de la partida.

### 9. Marejada — Control · Cobalto · Coste 3
- **Diseño y personalidad:** guerrero corpulento de las costas heladas con un ancla gigante. Bonachón y ruidoso, canta mientras pelea.
- **Historia:** pescador de recuerdos en el mar helado; la Bruma le quitó el nombre y él se puso el del oleaje.
- **Estadísticas:** 950 vida · 90 daño · 1,4 s · alcance 1,5 · media · terrestres.
- **Habilidad, Resaca:** al desplegarse lanza una ola en línea recta hacia delante (4 casillas) que hace 120 de daño y empuja 2 casillas hacia atrás.
- **Fortalezas:** detiene cargas, separa unidades, reinicia bonificaciones (Kaelo) y desactiva cargas (Mecha).
- **Debilidades:** depende de la colocación; sin aire; poco daño después de la ola.
- **Sinergias:** Fragua (empuja dentro del alcance del Morterete), Pira, Nívea.
- **Funciona bien contra:** Kaelo, Mecha, Vey, Hermanos Hollín.
- **Le cuesta contra:** Grajo, Abrilia, Nerea.
- **Función:** respuesta táctica de precisión.

### 10. Atalaya de Cobalto — Defensiva (edificio) · Cobalto · Coste 4
- **Diseño:** torre de vigilancia de cristal azul con un ojo de hielo giratorio en lo alto.
- **Historia:** las atalayas marcan el límite donde termina la Bruma. Su luz fría deja ver lo que se esconde en ella.
- **Estadísticas:** 1300 vida · 60 daño · 0,8 s · alcance 6 · terrestres y aéreos · dura 40 s.
- **Habilidad, Luz fría:** revela unidades invisibles en un radio de 6, anula la penumbra de Umbría dentro de su alcance y ralentiza un 20 % a los enemigos a menos de 3 casillas.
- **Fortalezas:** contrarresta la Llama Ceniza; atrae a los tanques de estructuras.
- **Debilidades:** daño bajo; Nerea la supera en alcance; Mecha y Brontar la destruyen.
- **Sinergias:** Pira, Nerea.
- **Funciona bien contra:** Vey, Umbría, Hermanos Hollín, Grajo.
- **Le cuesta contra:** Brontar, Mecha, Nerea, Kaelo.
- **Función:** defensa e información.

### 11. Ombú, el Árbol Errante — Tanque / Invocador · Jade · Coste 5
- **Diseño y personalidad:** árbol enorme que camina sobre sus raíces y lleva un nido de pájaros en la copa. Paciente y amable; habla muy despacio.
- **Historia:** el último bosque que la Bruma no tocó decidió moverse para buscar luz. Ombú es su guía.
- **Estadísticas:** 2200 vida · 90 daño · 1,5 s · alcance 1 · lento · terrestres y estructuras.
- **Habilidad, Brotes:** cada 6 s brota un Retoño (160 vida, 40 daño cada 1 s, rápido). Al morir libera 3 Retoños.
- **Fortalezas:** el valor crece con el tiempo; los Retoños distraen a defensas y desactivan cargas.
- **Debilidades:** muy lento; el daño en área destruye su valor.
- **Sinergias:** Sálvea, Torcalo, Nerea.
- **Funciona bien contra:** Nerea, Mecha, Kaelo (los Retoños le cambian el objetivo).
- **Le cuesta contra:** Pira, Nívea, Fragua.
- **Función:** tanque de desgaste.

### 12. Abrilia, Pastora de Enjambres — Invocadora · Jade · Coste 4
- **Diseño y personalidad:** apicultora con un velo de flores y un bastón-colmena. Cariñosa con sus abejas y despiadada con todo lo demás.
- **Historia:** cuida las últimas colmenas de Velaria. Sus Zumbones brillan, y por eso la Bruma les tiene miedo.
- **Estadísticas:** 700 vida · 60 daño · 1,0 s · alcance 4 · media · terrestres y aéreos.
- **Habilidad, Enjambre:** cada 5 s libera 2 Zumbones (aéreos, 70 vida, 30 daño cada 0,8 s). Máximo 6 vivos.
- **Fortalezas:** amenaza aérea constante; muy fuerte contra mazos de cuerpo a cuerpo.
- **Debilidades:** el daño en área la limpia; frágil.
- **Sinergias:** Hielmo, Torcalo, Sálvea.
- **Funciona bien contra:** Kaelo, Brontar, Hielmo, Marejada, Hermanos Hollín.
- **Le cuesta contra:** Pira, Nerea, Vey.
- **Función:** presión aérea y control de mazos terrestres.

### 13. Sálvea, la Curandera — Apoyo · Jade · Coste 3
- **Diseño y personalidad:** anciana sanadora con un farolillo de savia verde y un caracol enorme como montura. Sabia y maternal.
- **Historia:** ha curado a tres generaciones de Guardafaros y regaña a todos por igual.
- **Estadísticas:** 650 vida · no ataca · cura 55 por segundo al aliado más herido dentro de un radio de 4 (no cura estructuras).
- **Fortalezas:** multiplica el valor de los tanques y guerreros.
- **Debilidades:** sola no hace nada; objetivo prioritario de asesinos.
- **Sinergias:** Brontar, Kaelo, Ombú, Hielmo.
- **Funciona bien contra:** mazos de desgaste (Pira, Abrilia, Hermanos Hollín).
- **Le cuesta contra:** Vey, Nerea, Grajo.
- **Función:** apoyo de empuje.

### 14. Torcalo, Escudero de Corteza — Guerrero / Apoyo · Jade · Coste 3
- **Diseño y personalidad:** escudero de cuerpo de madera viva con un escudo de corteza que se regenera. Leal y algo torpe.
- **Historia:** tallado por el bosque de Ombú para proteger a los viajeros. Aún aprende a ser valiente.
- **Estadísticas:** 1100 vida · 100 daño · 1,1 s · alcance 1 · media · terrestres.
- **Habilidad, Corteza:** al desplegarse da un escudo de 250 durante 8 s a todos los aliados (incluido él) en un radio de 3.
- **Fortalezas:** protege empujes frente a ráfagas y asesinos; barato.
- **Debilidades:** sin aire; el escudo dura poco.
- **Sinergias:** Kaelo, Pira, Nerea, Mecha.
- **Funciona bien contra:** Vey, Hermanos Hollín, Mecha.
- **Le cuesta contra:** Grajo, Abrilia, Fragua, Hielmo.
- **Función:** protección barata del empuje.

### 15. Garra de Jade — Defensiva (edificio) · Jade · Coste 3
- **Diseño:** planta carnívora gigante con raíces que salen del suelo como dedos.
- **Historia:** las ciudades de Jade la siembran en sus puertas. Duerme hasta que algo la pisa.
- **Estadísticas:** 700 vida · 50 daño · 1,0 s · alcance 1,5 · terrestres · dura 30 s.
- **Habilidad, Enraizar:** cada 8 s inmoviliza 2 s a la primera unidad terrestre que entra en su alcance. Las raíces brotan 0,4 s antes como aviso.
- **Fortalezas:** frena tanques y cargas; muy barata.
- **Debilidades:** sin aire; Nerea la ataca desde fuera de su alcance.
- **Sinergias:** Fragua, Kaelo, Nívea.
- **Funciona bien contra:** Brontar, Kaelo, Mecha, Hermanos Hollín.
- **Le cuesta contra:** Grajo, Abrilia, Nerea.
- **Función:** defensa que gana tiempo.

### 16. Vey, la Sombra — Asesina · Ceniza · Coste 3
- **Diseño y personalidad:** figura delgada envuelta en una capa hecha de bruma y una máscara sin rostro. Silenciosa, burlona: solo se oye su risa.
- **Historia:** nadie recuerda quién era antes de entrar en la Bruma, ni ella misma. Solo sabe cazar.
- **Estadísticas:** 700 vida · 260 daño · 1,5 s · alcance 1 · rápida · terrestres.
- **Habilidad, Paso velado:** es invisible hasta su primer ataque. Al desplegarse salta hasta 5 casillas sobre la unidad enemiga de distancia o apoyo más cercana.
- **Fortalezas:** elimina tiradores y apoyos; castiga las líneas traseras.
- **Debilidades:** poca vida; la Atalaya la revela; los escudos y tanques la frenan.
- **Sinergias:** Morvane, Grajo, Umbría.
- **Funciona bien contra:** Pira, Nerea, Sálvea, Abrilia, Fragua, Nívea.
- **Le cuesta contra:** Atalaya, Torcalo, Hielmo, Marejada.
- **Función:** respuesta a las líneas traseras rivales.

### 17. Grajo, Corsario de Ceniza — Distancia (aérea) · Ceniza · Coste 4
- **Diseño y personalidad:** pirata hombre-cuervo con un trabuco y un parche en el ojo. Pícaro, codicioso y encantador.
- **Historia:** saquea las rutas aéreas entre faros. Dice que solo roba recuerdos que nadie echaría de menos.
- **Estadísticas:** 800 vida · 110 daño · 1,2 s · alcance 3 · rápida · terrestres y aéreos · **vuela**.
- **Habilidad, Botín:** cada vez que elimina una unidad enemiga, gana +1 de Lumbre (máximo 2 por despliegue).
- **Fortalezas:** inalcanzable para el cuerpo a cuerpo; devuelve recurso.
- **Debilidades:** pierde contra el antiaéreo especializado; daño medio.
- **Sinergias:** Vey, Hermanos Hollín, Umbría.
- **Funciona bien contra:** Kaelo, Hielmo, Torcalo, Marejada, Garra de Jade.
- **Le cuesta contra:** Nerea, Atalaya, Abrilia.
- **Función:** presión aérea y ventaja de recurso.

### 18. Hermanos Hollín (×3) — Enjambre · Ceniza · Coste 2
- **Diseño y personalidad:** tres deshollinadores diminutos con escobas y caras tiznadas. Caóticos, se pelean entre ellos.
- **Historia:** huérfanos que limpian las chimeneas de los faros. Conocen todos los atajos.
- **Estadísticas:** 210 vida cada uno · 70 daño · 1,0 s · alcance 0,8 · muy rápidos · terrestres.
- **Habilidad, Dispersión:** cuando cae uno, los demás ganan +20 % de velocidad durante 3 s.
- **Fortalezas:** respuesta barata a tanques y a objetivos únicos; desactiva cargas; agota el control de Nívea.
- **Debilidades:** el daño en área los barre.
- **Sinergias:** Grajo, Mecha, Umbría.
- **Funciona bien contra:** Kaelo, Nívea, Brontar, Hielmo, Fragua.
- **Le cuesta contra:** Pira, Marejada, Torcalo, Atalaya.
- **Función:** comodín barato y ciclo rápido.

### 19. Morvane, Señor de las Cenizas — Especialista · Ceniza · Coste 5
- **Diseño y personalidad:** noble elegante con túnica de ceniza y una corona de velas apagadas. Teatral y melancólico.
- **Historia:** el único que puede leer los recuerdos que deja la Bruma. Los devuelve a la vida… durante un rato.
- **Estadísticas:** 1000 vida · 120 daño · 1,4 s · alcance 3 · media · terrestres y aéreos.
- **Habilidad, Réquiem:** al desplegarse, devuelve como Ánima a la última unidad aliada caída, con 50 % de vida, durante 15 s. Si no ha caído nadie, solo llega él.
- **Fortalezas:** recompensa la planificación; convierte un mal intercambio en uno bueno.
- **Debilidades:** caro; depende del momento; el control lo anula.
- **Sinergias:** Brontar, Kaelo, Ombú.
- **Funciona bien contra:** mazos de desgaste que ganan por intercambios.
- **Le cuesta contra:** Nívea, Nerea, Vey.
- **Función:** remontadas y combinaciones de dos tiempos.
- **Riesgo de equilibrio:** es el personaje más delicado. Se vigilará en simulación con límites alternativos (por ejemplo, solo resucitar unidades de coste 5 o menos).

### 20. Umbría — Control · Ceniza · Coste 4
- **Diseño y personalidad:** bruja de sombras con un paraguas negro que proyecta oscuridad. Elegante y sarcástica.
- **Historia:** fue farera hasta que su faro se apagó. Aprendió a hacer de la oscuridad un arma.
- **Estadísticas:** 900 vida · 80 daño · 1,3 s · alcance 3 · media · terrestres y aéreos.
- **Habilidad, Eclipse:** la primera vez que llega a 4 casillas de una estructura enemiga crea una penumbra (radio 3, 4 s). Las estructuras enemigas no pueden apuntar a unidades dentro. Una vez por despliegue; la Atalaya la anula.
- **Fortalezas:** abre ventanas de ataque decisivas.
- **Debilidades:** daño bajo; si muere antes de llegar, no aporta nada.
- **Sinergias:** Brontar, Mecha, Kaelo.
- **Funciona bien contra:** defensas que dependen de los faros.
- **Le cuesta contra:** Atalaya, Nerea, Vey, Pira.
- **Función:** habilitadora de empujes.

### Comprobaciones de equilibrio del plantel
- Cada personaje tiene al menos 3 respuestas claras. Todos salvo Sálvea y Morvane tienen además enfrentamientos favorables concretos; esos dos se valoran por las combinaciones que habilitan.
- Ningún personaje es el mejor en dos ejes a la vez: el mayor DPS (Vey) tiene poca vida; el mayor alcance (Nerea) ataca despacio; la mayor vida (Brontar) solo golpea estructuras.
- Cobertura: 8 personajes atacan al aire (más los faros); 4 hacen daño en área (Pira, Morterete de Fragua, Brontar, Marejada); 2 inmovilizan o congelan (Nívea, Garra de Jade); 3 ralentizan (Hielmo, Atalaya y la Resonancia Cobalto); 1 revela invisibles (Atalaya).
- **Herramienta de balance:** el código incluirá un simulador sin gráficos que juega miles de partidas automáticas y mide la tasa de victoria de cada personaje y de cada enfrentamiento directo. Objetivo: todos entre el 45 % y el 55 %.

---

## 6. Mecánicas diferenciales: análisis y decisión

### 6.1 Resonancia de Llamas (sinergias en el campo) — **entra en el MVP**
Cuando 2 o más unidades aliadas de la misma Llama están a 3 casillas o menos, se unen con un hilo de luz y ganan un bonus pequeño:

| Llama | Resonancia |
|---|---|
| Ámbar | +10 % de daño |
| Cobalto | sus ataques ralentizan un 10 % adicional |
| Jade | regeneran un 1 % de su vida máxima por segundo |
| Ceniza | +12 % de velocidad de movimiento |

- **Por qué:** da a la colocación una segunda capa de decisión y hace visibles las sinergias, que es lo que mejor hace TFT, sin su azar.
- **Riesgo:** que los mazos de una sola Llama dominen. **Mitigación:** bonus pequeño, y las sinergias más fuertes del plantel cruzan Llamas (Brontar + Sálvea, Umbría + Mecha, Nívea + Kaelo).

### 6.2 Ascuas (objetivo neutral) — **entra en el MVP**
- En el minuto 1:00 aparece una Ascua sobre el puente izquierdo; en el 2:00, sobre el derecho; al empezar la Noche Cerrada, en los dos. Se anuncia 10 s antes.
- Se captura con 4 s acumulados de presencia en el puente sin enemigos. Recompensa: +2 de Lumbre.
- **Por qué:** obliga a elegir entre empujar un faro o disputar el puente, como los dragones de LoL. Ofrece remontada a quien se arriesgue.
- **Riesgo:** que el que va ganando lo gane todo. **Mitigación:** la recompensa es moderada y se pondrá a prueba frente a una variante en la que la siguiente carta cueste 1 menos.

### 6.3 Habilidades telegrafiadas — **principio de diseño del MVP**
Toda habilidad que congela, inmoviliza o explota se anuncia visualmente entre 0,4 y 0,5 s antes. Es lo que hace que el control sea justo.

### 6.4 Invisibilidad y revelado — **entra en el MVP, acotada**
Solo Vey es invisible y solo la Atalaya revela. Interacción tipo Dota con dos piezas. Si funciona, se amplía.

### 6.5 Próximas 2 cartas visibles — **entra en el MVP**
Bajo coste de implementación y quita frustración. Se pondrá a prueba frente a una variante "Reciclar" (descartar una carta por 1 de Lumbre, con 10 s de enfriamiento), que da más control pero puede acelerar demasiado los mazos baratos.

### 6.6 Desempate sin empates — **entra en el MVP**

| Mecánica | Valor | Problema | Decisión |
|---|---|---|---|
| Terrenos (maleza que oculta, hielo que acelera) | Profundidad táctica | Aprendizaje de mapa; equilibrio por arena | **v1.2**, primero en modos casuales |
| Clima (lluvia que apaga Ámbar, ventisca que potencia Cobalto) | Variedad y temporadas | Es azar si cambia en mitad de la partida | **Modo evento**, nunca en clasificatorio |
| Eventos aleatorios en partida | Sorpresa | Deciden partidas por suerte | **Descartado** en clasificatorio; posible en modo fiesta |
| Habilidades manuales por unidad | Habilidad mecánica | Saturación en móvil; favorece la velocidad de dedos | **Descartado** para unidades. Alternativa v2: un **Guardafaros (comandante)** con una única habilidad activa elegida antes de la partida |
| Evolución en partida (subir de rango al conseguir bajas) | Decisiones de proteger unidades | Bola de nieve | **v1.x**, probada antes en 2 personajes; Grajo ya es una versión suave |
| Combos específicos entre parejas | Descubrimiento | Meta "resuelto" y difícil de equilibrar | **v1.x**, después de validar la Resonancia genérica |
| Selección y bloqueo de personajes (draft) | Esports | Innecesario sin comunidad | **v2**, para torneos |
| Mareas (del concepto A) | Gancho visual | Legibilidad | **Modo evento** futuro |

---

## 7. Progresión y economía (sin pay to win)

**Regla de oro:** en el modo clasificatorio todos los personajes tienen las mismas estadísticas. El dinero nunca compra poder, y ningún personaje nuevo sale a la venta antes de poder conseguirse jugando.

| Sistema | Diseño |
|---|---|
| Desbloqueo | Empiezas con 10 personajes. Los otros 10 se desbloquean en la **Senda del Guardafaros** (unas 15-20 horas jugando) o con Cera, la moneda que se gana jugando |
| Niveles de personaje | **Maestría**: sube al usar el personaje y da aspectos, títulos, emoticonos y marcos. Nunca estadísticas |
| Nivel de cuenta | Desbloquea modos y tutoriales progresivamente: el principiante no recibe todo de golpe |
| Recompensas | Directas y transparentes. **Sin cofres aleatorios** |
| Misiones | Diarias (3) y semanales (5), centradas en jugar de formas distintas, no en horas |
| Logros | Permanentes, con cosméticos únicos |
| Temporadas | 8 semanas. Reinicio suave del rango. Un personaje nuevo por temporada, gratis en la vía gratuita del pase |
| Pase de temporada | Vía gratuita completa y vía de pago **solo cosmética** |
| Cosméticos | Aspectos de personaje, aspectos de faro, efectos de despliegue, emoticonos, estandartes |
| Monedas | **Cera** (se gana jugando; desbloqueos y algunos cosméticos) y **Prismas** (de pago; solo cosméticos y pase) |
| Modos futuros | Clasificatorio, Casual, 2 contra 2 "Alianza", modos de evento (Mareas, Clima), Draft de torneo, torneos privados, Expediciones (historia contra la IA) |

---

## 8. UX/UI

### Pantallas del MVP
1. **Inicio:** botón grande de Vigilia, mazo activo visible, acceso al Archivo de personajes.
2. **Archivo y mazo:** cuadrícula de 20 personajes filtrable por Llama y rol; ficha con estadísticas, habilidad animada, respuestas y sinergias; constructor de 8 cartas con coste medio y avisos ("tu mazo no tiene defensa antiaérea").
3. **Combate:** arena en vertical; arriba, el temporizador y los faros apagados; abajo, la mano de 4 cartas, las 2 próximas y la barra de Lumbre segmentada en 10. Al arrastrar una carta se ven su alcance, la zona de despliegue y las Resonancias que formaría.
4. **Información en combate:** mantener pulsada una unidad (o el cursor encima en ordenador) muestra su ficha rápida.
5. **Resultado:** victoria o derrota con resumen (Lumbre gastada, Ascuas capturadas, personaje más eficaz) y botón de revancha.

### Retroalimentación
- Números de daño (blancos), de curación (verdes) y de críticos de habilidad (color de Llama).
- Despliegue: círculo de luz que se llena durante el segundo de espera.
- Habilidades: avisos en el suelo antes del efecto.
- Faro apagado: la luz del faro se extingue, vibración en móvil, mensaje central.

### Accesibilidad y plataformas
- Modo daltónico (formas además de colores), textos escalables, vibración opcional.
- Móvil vertical con una mano; en ordenador, ratón y teclas 1-4.

---

## 9. Alcance del MVP y hoja de ruta

**Entra en el MVP (jugable contra la IA)**
- 1 arena, 20 personajes, 4 Llamas con Resonancia, Ascuas, Rescoldo, Noche Cerrada.
- IA rival con 3 dificultades.
- Inicio, Archivo, constructor de mazos, combate, resultado.
- Efectos visuales básicos, números de daño, animaciones de despliegue.
- Herramienta de simulación y balance.
- Guardado local de mazos y estadísticas.

**Queda para después**
- Multijugador en línea (la arquitectura lo prepara desde el día 1).
- Progresión y economía (diseñadas aquí, se implementan después).
- Audio completo (en el MVP, efectos provisionales en la fase de pulido).
- Terrenos, clima, 2 contra 2, clasificatorio, cosméticos, tienda.

**Etapas**
1. Núcleo de simulación y **porción vertical con 6 personajes** (Brontar, Kaelo, Pira, Nerea, Hermanos Hollín, Atalaya). Objetivo: que el combate se sienta bien.
2. Los 20 personajes, la Resonancia, las Ascuas y el simulador de balance.
3. Interfaz completa: menús, Archivo y constructor de mazos.
4. Pulido: efectos, sonido, sensaciones y ajuste de números.
5. 1 contra 1 en línea.
6. Progresión, misiones y temporadas.

---

## 10. Arquitectura técnica

### Decisión 1: tecnología

| Opción | Ventajas | Inconvenientes |
|---|---|---|
| **A. Web: TypeScript + Vite + PixiJS (WebGL)** | Funciona en móvil y ordenador sin instalar; iteración muy rápida; el mismo código de simulación sirve para el servidor (Node); puedo programarlo y probarlo de punta a punta aquí; se empaqueta para tiendas con Capacitor | Algo menos de rendimiento que nativo; 2D/2.5D; para las tiendas hace falta empaquetar |
| B. Godot 4 | Editor visual, exportación nativa, gratuito | Gran parte del trabajo es en el editor, que yo no puedo usar; más difícil de automatizar las pruebas; el servidor necesitaría otra tecnología o Godot sin gráficos |
| C. Unity | Estándar de la industria, muchos recursos | Pesado, licencias, el mismo problema del editor y peor para iterar aquí |

**Recomendación: A.** Si en el futuro el juego necesita 3D o rendimiento nativo, la simulación (que es la parte valiosa) se puede conservar y cambiar solo la capa de dibujo.

### Decisión 2: simulación separada del dibujo, a paso fijo
- La lógica del juego corre a 20 pasos por segundo, con generador aleatorio con semilla, y **no sabe nada de la pantalla**. El dibujo solo lee el estado e interpola.
- **Ventajas:** el servidor puede ser autoritativo con el mismo código; repeticiones exactas; simulador de balance sin gráficos; pruebas automáticas fiables.
- **Inconvenientes:** más disciplina (nada de `Math.random()` ni tiempos del navegador dentro de la lógica) y algo más de trabajo inicial.

### Decisión 3: personajes definidos por datos, habilidades por componentes
Un personaje es un archivo de datos, no código:

```json
{
  "id": "kaelo",
  "name": "Kaelo, Duelista de Brasa",
  "flame": "amber",
  "role": "warrior",
  "cost": 4,
  "stats": { "hp": 1500, "damage": 170, "attackSpeed": 1.2, "range": 1.2, "moveSpeed": "medium", "targets": ["ground"] },
  "abilities": [
    { "trigger": "onHit", "effect": "stackingDamage", "params": { "perStack": 0.15, "maxStacks": 3, "resetOnTargetChange": true } }
  ]
}
```

- Las habilidades se montan con **efectos reutilizables**: daño, curación, ralentizar, congelar, empujar, invocar, escudo, invisibilidad, revelar, resucitar, zona.
- **Disparadores:** al desplegar, al golpear, periódico, aura, al recibir daño, al morir, al acercarse a una estructura.
- Añadir un personaje nuevo = añadir un archivo de datos. Solo se programa cuando hace falta un efecto que no existe.
- Todos los datos se validan al cargar (esquemas con Zod): un error de datos se detecta al instante, no en mitad de una partida.

### Decisión 4: interfaz en HTML y combate en canvas
- Menús, Archivo y constructor de mazos en HTML/CSS: texto nítido, accesible y rápido de desarrollar.
- Arena en PixiJS.
- **Inconveniente:** dos tecnologías de interfaz. Se compensa con una capa de eventos clara entre ambas.

### Estructura del proyecto

```
velaria/
  docs/                   diseño, balance, decisiones
  src/
    sim/                  núcleo determinista (sin DOM)
      core/               bucle de paso fijo, RNG con semilla, eventos
      systems/            movimiento, objetivos, combate, estados, Lumbre,
                          Resonancia, Ascuas, victoria
      abilities/          disparadores y efectos reutilizables
      ai/                 IA rival (usa la misma API que el jugador)
    data/
      characters/         un archivo por personaje
      arenas/             definición del campo
      rules.json          tiempos, regeneración, límites
    client/
      render/             PixiJS: arena, unidades, efectos
      ui/                 pantallas HTML
      input/              táctil, ratón, teclado
      audio/
    meta/                 progresión, mazos, guardado (local; servidor después)
  tools/
    balance-sim/          miles de partidas sin gráficos e informe de tasas de victoria
    validate-data/
  tests/                  Vitest: sistemas y escenarios ("Mecha planta la carga y Hollín la desactiva")
```

**Flujo entre sistemas:** las acciones de los jugadores y de la IA (desplegar carta X en la casilla Y en el paso N) entran en la simulación → los sistemas actualizan el estado cada paso → la simulación emite eventos (daño, muerte, faro apagado, Ascua capturada) → el cliente dibuja el estado y reproduce efectos según los eventos. En línea, solo viajan las acciones; el servidor ejecuta la misma simulación.

---

## 11. Decisiones que necesito que apruebes

1. Concepto: **Velaria** (o prefieres otro de los tres, o una mezcla).
2. Nombre del juego y de los elementos (Lumbre, Faros, Ascuas, Llamas, Guardafaros).
3. Tecnología: **web con TypeScript y PixiJS** frente a Godot o Unity.
4. El plantel de 20 y sus roles: si quieres cambiar, quitar o fusionar alguno.
5. Mecánicas del MVP: Resonancia, Ascuas, próximas 2 cartas visibles, sin hechizos de daño directo, desempate sin empates.
6. Empezar por la **porción vertical de 6 personajes** antes de construir los 20.
