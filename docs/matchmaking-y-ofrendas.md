# Matchmaking, Ranked y Ofrendas — auditoría, diseño e implementación

Estado: **base implementada y probada**; lo que necesita servidor o decisiones del usuario está marcado.

## 1. Auditoría (qué existía de verdad antes de este trabajo)

| Sistema | Estado encontrado | Nota |
|---|---|---|
| Combate | Completo (simulación determinista, 6 Guardianes, IA de 3 niveles) | |
| Cartas / tropas | 6 Guardianes en el mazo (+ Hollín y Atalaya en datos, sin usar) | **No existen rarezas** (común, rara, épica, legendaria, mítica) ni tropas legendarias o míticas |
| Niveles de carta | Nivel 1–15 por Guardián en la economía | **Aún no cambian el combate** (decisión pendiente del usuario) |
| Nivel de cuenta y experiencia | Sí (perfil local) | |
| Trofeos públicos, Ranked, regiones | **No existían** | Ahora: base de Ranked y regiones en `src/matchmaking/` |
| Partidas en línea / servidores | **No existen** | Todo se juega contra la IA en el navegador |
| Fragmentos, oro, esencias, reliquias, cosméticos | Sí (`src/economy/`) | Diseño aprobado anteriormente |
| Materiales | No | El usuario descartó "materiales de forja" |
| Ofrendas | 6 tipos con contenido aprobado: fragmentos, oro, esencias, reliquias, cosméticos | **Choca con el nuevo encargo** (tablas de tropas por rareza): ver §4 |
| Guardado | Navegador (localStorage) | Sin cuenta ni servidor: no hay sincronización entre dispositivos |

## 2. Matchmaking (base del futuro servidor) — `src/matchmaking/`

### Modelo de habilidad: Glicko-2
- **Elo**: un solo número, sin incertidumbre → jugadores nuevos mal colocados durante muchas partidas.
- **TrueSkill**: pensado para equipos y partidas multijugador; patentado. Para 1 contra 1 no aporta frente a Glicko-2.
- **Glicko-2** (elegido): rating + desviación (RD: cuánto sabemos) + volatilidad. Coloca rápido a los nuevos y su RD
  sirve para ampliar la búsqueda con prudencia. Dos ratings **independientes**: público y Ranked.

### Partidas públicas (niveles reales)
Distancia entre dos jugadores = suma ponderada (`PUBLIC_WEIGHTS`), con **límites duros** que se amplían con la espera:

| Variable | Peso | Por qué |
|---|---|---|
| Habilidad (Glicko-2 público, en desviaciones combinadas) | 0,55 | Es lo que más decide el resultado |
| Poder del mazo equipado (niveles reales, media cuadrática: una carta "punta" pesa más) | 0,20 | Ya hay un límite duro de poder; dentro de él, afinar |
| Nivel de cuenta | 0,15 | Desbloqueos y contenido conocido |
| Experiencia (partidas, escala logarítmica) | 0,10 | Secundaria, como pidió el usuario |
| Ping | desempate | La conexión se garantiza con su propio límite duro |

Límites (inicio → máximo en 45 s): poder 6 % → 15 %, habilidad 60 → 300, ping 80 → 160 ms; espera máxima 90 s (después
se ofrece la IA). Primera versión con más peso al poder: solo **35 %** de partidas igualadas; con estos valores, **45 %**.

**Anti-manipulación**: el poder de emparejamiento es el mayor entre el mazo actual y la media de los últimos 5 (cambiar
a un mazo flojo no da rivales fáciles); el rating de emparejamiento no baja más de 200 por debajo del mejor rating
**fiable** (RD ≤ 90) alcanzado (perder a propósito no sirve). Contar picos de las primeras partidas empeoraba el
emparejamiento: se descartó.

### Ranked (niveles normalizados)
- Rating Glicko-2 propio + puntos visibles + 5 rangos (Brasa, Llama, Faro, Aurora, Eclipse) con 3 divisiones de 100.
- **Nivel competitivo normalizado** por rango (7, 9, 11, 13, 15): durante la partida Ranked todas las cartas juegan a
  ese nivel. Los niveles reales, fragmentos y materiales no se tocan.
- Emparejamiento: probabilidad de victoria cercana al 50 %, a ≤ 2 divisiones, con su propio ping (70 → 140 ms en 60 s).
- Puntos: ±25 ajustados por la sorpresa del resultado y una **convergencia** hacia el rango que corresponde al rating
  oculto. Sin ella, con 50 % de victorias nadie subía (todos en Brasa tras 65 partidas).

### Simulaciones (jugadores sintéticos, **no datos reales**) — `npm run matchmaking`
Resultados completos en `docs/matchmaking-report.md`. Resumen (3.000 jugadores, 18 h de cola por modo):

| | Públicas | Ranked |
|---|---|---|
| Espera media / 95 % | ≈ 15 s / 43 s | ≈ 6 s / 28 s |
| Partidas igualadas (40–60 %) en fase estable | 45 % | 52 % |
| El rating encuentra la habilidad real (correlación) | 0,80 | 0,98 |
| "Cartas altas, poca habilidad" | gana 44 % (emparejado por poder) | se queda en Brasa (gana 47 %) |

Supuesto del modelo: +10 % de poder de mazo ≈ +70 Elo (no hay datos reales todavía).

### Qué falta (necesita servidor)
Cola real, medición de ping, regiones de servidor, autoridad sobre resultados y tiempos, cuentas entre dispositivos.

## 3. Ofrendas: almacén, ranuras y tiempos — implementado

Almacén de 10, tres ranuras manuales con temporizador, `BASE_OFFERING_TIME` (X, **provisional 3 h**): elementales X,
Primordial 3X, Celestial 5X. Detalles y pruebas en `docs/decisiones.md` y `tests/slots.test.ts`.

## 4. Conflicto: tablas de tropas por rareza (pendiente del usuario, NO implementado)

El nuevo encargo pide que las Ofrendas den **tropas por rareza** (común 61 %, poco común 25 %…; Celestial con legendaria
garantizada) sin repetir tropa dentro de una Ofrenda. Con el proyecto actual eso no se puede aplicar sin inventar reglas:

1. **No existen rarezas de tropas** ni tropas legendarias o míticas: solo 6 Guardianes. La garantía legendaria de la
   Celestial sería imposible de cumplir.
2. **Contradice el contenido ya aprobado** (fragmentos, oro, esencias, reliquias, cosméticos). El encargo dice "no
   sustituyas tablas existentes" y a la vez pide tablas nuevas.
3. **"Ofrendas comunes"** (solo tropas y oro): hoy no hay ninguna Ofrenda común; las elementales son "Especial".
4. Con 6 Guardianes, "sin repetir dentro de una Ofrenda" deja muy pocas tiradas posibles por Ofrenda.

Propuesta: (a) asignar rareza a cada Guardián (p. ej. Kaelo, Pira, Vey comunes; Nerea, Ombú poco comunes; Brontar raro)
y que "recibir una tropa" signifique **fragmentos de ese Guardián**; (b) hasta tener legendarios, la garantía de la
Celestial pasa a "la rareza más alta disponible para tu nivel de cuenta"; (c) el resto del contenido aprobado se
mantiene como tercera recompensa. Hace falta la decisión del usuario antes de tocar la economía.

## 5. Revisión final (estética y matchmaking)

- Avisos flotantes del menú: ahora abajo, sin tapar el contenido, y se borran al cambiar de pestaña.
- Ruta y Ofrendas comprobadas en móvil pequeño (375 × 667) y en ordenador (1366 × 768).
- Matchmaking: `matchQueue` compara todos con todos (O(n²) por ciclo). Vale para la base y para colas de cientos de
  jugadores; para miles por región, el servidor deberá agrupar por región y rango de rating antes de comparar.
