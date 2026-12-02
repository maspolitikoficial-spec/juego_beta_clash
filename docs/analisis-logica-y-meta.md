# Velaria — análisis de la lógica, el meta y la economía (propuestas)

Documento de trabajo: datos medidos en el propio juego y comparación con lo que suele funcionar en los juegos de
batalla de cartas en arena. **Nada de esto está aplicado**: son propuestas para que el usuario decida.

## 1. Cifras de partida (medidas)

| Dato | Velaria | Referencia habitual del género | Lectura |
|---|---|---|---|
| Duración | 3:00 + 1:30 de prórroga, media real 181 s | 3:00 + prórroga | Bien |
| Lumbre | 1 cada 2,7 s, doble en el último minuto, máx. 10, empieza con 6 | ≈ 1 cada 2,8 s, máx. 10 | Bien |
| Lumbre por partida (sin prórroga) | ≈ 95 por jugador | parecido | Bien |
| Partidas que llegan a prórroga | 33 % | 25–40 % | Bien |
| Cómo terminan | 49 % por faros al acabar, 26 % Gran Faro, 14 % desempate, 12 % prórroga | | Sano |
| Ventaja de lado | 50 % / 50 % (200 partidas) | 50 % | Bien |
| Mazo | **6 cartas fijas, iguales para los dos, mano de 4** | 8 cartas elegidas por el jugador, mano de 4 | **Mayor carencia** |
| Tipos de carta | Solo tropas (los edificios existen en los datos pero no se usan) | Tropas, hechizos y edificios | Falta variedad |

**Faros contra una tropa sola sin defensa** (medido): Vey muere con el Farol al 65 %, Pira al 40 %, Nerea al 23 %,
Ombú al 21 %; Kaelo lo derriba por los pelos (le quedan 140 de vida) y Brontar con holgura (le quedan 1.640). Es lo
correcto: solo un tanque o una carta cara sin respuesta rompe un faro.

## 2. Guardianes: números por Lumbre

| Guardián | Coste | Vida/Lumbre | DPS/Lumbre | Papel real | Meta (IA contra IA, % en bando ganador) |
|---|---|---|---|---|---|
| Kaelo | 4 | 425 | 38,5 | Guerrero que derrite tanques | 45 % |
| Pira | 4 | 155 | 24,3 | Daño en área a distancia | 51 % |
| Nerea | 4 | 140 | 27,6 | Tiradora de largo alcance | 51 % |
| Brontar | 6 | 600 | 24,0 | Tanque que solo ataca faros | 47 % |
| Ombú | 5 | 440 | 12,0 (+ Retoños) | Tanque que gana valor con el tiempo | 53 % |
| Vey | 3 | 253 | 57,8 | Asesina de retaguardia | 46 % |

Tras los ajustes de hoy todos quedan entre el 45 y el 53 %: un meta sano para seis cartas.

## 3. Propuestas de lógica (por impacto)

1. **Mazos propios de 8 cartas (cuando haya 8 o más Guardianes).** Hoy los dos jugadores llevan las mismas 6 cartas,
   así que no hay decisión antes de la partida y el ciclo es muy corto (cada carta vuelve tras 2 jugadas). Con 8 cartas
   y mano de 4, cada carta vuelve tras 4 jugadas, y elegir el mazo es la mitad de la estrategia del género.
   *Mientras tanto*: dejar elegir 6 de los 8 que ya están en los datos (Hollín y Atalaya).
2. **Una categoría de hechizos** (efecto instantáneo en una zona, sin unidad). Es la respuesta natural a los
   enjambres y la forma de rematar un faro tocado; hoy solo Pira cubre el área. Encaja con las Llamas: un hechizo por
   elemento (Ámbar: explosión; Cobalto: ralentizar; Jade: curar; Ceniza: daño con el tiempo).
3. **Recuperar los edificios (Atalaya).** Ya existen en la simulación y la IA sabe usarlos. Dan una respuesta
   defensiva distinta contra Brontar.
4. **Unidades voladoras.** La simulación ya distingue tierra y aire (`flying`, `targetsAir`), pero ningún Guardián
   vuela. Una sola voladora crea dos reglas nuevas del meta: "quién puede atacar al aire" y "tanques aéreos".
5. **Niveles de Guardián y juego justo.** Las Ofrendas suben niveles 1–15. Si el nivel sube estadísticas de combate,
   el dinero acaba dando ventaja (va contra la regla "sin pay to win"). Propuesta: en partidas clasificatorias todos
   los Guardianes juegan al mismo nivel; el nivel desbloquea aspectos, títulos y efectos, o cuenta solo fuera del
   modo competitivo.
6. **Eventos de arena y afinidad.** La Niebla de Ceniza causa el 9–12 % de las muertes de su arena (los demás, 0–3 %).
   Con mazos espejo es justo, pero con mazos propios la arena favorecerá a la Llama inmune. Se puede convertir en
   virtud ("cada arena premia su Llama") o suavizar la Niebla (p. ej. 35 % en vez de 50 %). Decisión del usuario.
7. **Brontar "solo faros"** es una regla clara y del género. Vigilar que con la IA nueva su bando gana el 47 %.

## 4. Economía de Ofrendas (valor esperado, 50.000 aperturas simuladas)

| Ofrenda | Oro medio | Fragmentos por Guardián | Esencia media |
|---|---|---|---|
| Ámbar / Cobalto | 1.348 | 13,2 a cada uno de sus 2 Guardianes · 1,7 a los demás | 0,68 de su Llama |
| Jade / Ceniza | 1.348 | **26,4 a su único Guardián** · 1,3 a los demás | 0,68 de su Llama |
| Primordial | 6.742 | 13,8 a cada uno | 1,35 de cada Llama |
| Celestial | 16.484 | 25 a cada uno | 4,1 de cada Llama |

Coste de llevar un Guardián al nivel 15: 4.620 fragmentos, 148.800 de oro y 36 esencias.

- **Asimetría**: Ombú y Vey se maximizan con ≈ 175 Ofrendas de su Llama; Kaelo, Pira, Nerea y Brontar necesitan
  ≈ 350, el doble, porque su Llama reparte entre dos Guardianes. Se corregirá sola cuando cada Llama tenga el mismo
  número de Guardianes (con los 14 restantes). Si se quiere antes: repartir el 80 % por igual entre los Guardianes de la
  Llama pero dar a Jade y Ceniza un 20 % "fuera" mayor.
- **Cuello de botella**: los fragmentos (175–350 Ofrendas por Guardián) y no el oro (≈ 110). Sobrará oro: conviene
  prever en qué gastarlo (cosméticos con oro, re-tirar recompensas, etc.).
- **Esencias**: Ámbar y Cobalto necesitan 72 esencias (dos Guardianes) a 0,68 por Ofrenda ≈ 106 Ofrendas; Jade y Ceniza
  ≈ 53. Mismo patrón que los fragmentos.
- **Ruta de Velaria**: da 6 Ofrendas, 140 de oro y 100 fragmentos (≈ 1 % de maximizar un Guardián). Correcto para una
  ruta introductoria de 2–3 horas.

## 5. IA

- La IA nueva "imagina" 4 s de partida con cada respuesta posible antes de defender (planificación por simulación). Es la
  mayor mejora medida: Maestro 70–30 contra la versión anterior.
- Siguiente paso natural: usar la misma planificación para **atacar** (elegir carril y carta del empuje) y para
  **apoyar** (dónde poner la tiradora detrás del tanque). Coste estimado: el mismo (≈ 12 ms por decisión).
- Probado y descartado: "castigar" en cuanto el rival se queda sin Lumbre (empeora: deja sin defensa el propio campo).

## 6. Decisiones que necesita el usuario

1. ¿Mazos de 8 elegidos por el jugador? ¿Y mientras tanto, elegir 6 de 8?
2. ¿Hechizos como nueva categoría?
3. ¿El nivel 1–15 cambia el combate? ¿Niveles igualados en clasificatoria?
4. ¿Suavizar la Niebla tóxica o mantener la afinidad de cada arena?
5. Cuántos PX por hito de la Ruta (hoy 450 provisional ≈ 50 partidas ≈ 2–3 h).
6. Compensación de cosméticos repetidos y en qué gastar el oro sobrante.
