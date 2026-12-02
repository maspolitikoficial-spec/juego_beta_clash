# Simulación del emparejamiento (datos sintéticos, no de producción)

Generado con `npm run matchmaking`. 3.000 jugadores sintéticos, 18 h de cola simulada por modo (≈ 65 partidas por jugador), 3 llegadas a la cola por segundo.

## Partidas públicas

- Partidas: 96433 · sin rival a tiempo (irían contra la IA): 1487
- Espera: media 14.7 s · mediana 11 s · 95 % por debajo de 43 s
- Diferencia media de poder de mazo: 4.3 puntos (100 = mazo a nivel 1)
- Diferencia media de habilidad real: 119 Elo · partidas igualadas (40–60 % para cada uno): 38 %
- **Fase estable** (último tercio, ratings ya asentados): diferencia de fuerza real 97 Elo · partidas igualadas 45 %
- Ping medio: 49 ms
- El rating encuentra la habilidad real: correlación 0.80 (jugadores con ≥ 10 partidas)

| Perfil | Jugadores | Partidas medias | % victorias | Poder de mazo medio |
|---|---|---|---|---|
| principiante | 589 | 63.4 | 43 % | 115 |
| intermedio | 1004 | 64.6 | 49 % | 128 |
| avanzado | 771 | 65.2 | 53 % | 141 |
| experto | 431 | 63.4 | 58 % | 157 |
| cartas altas, poca habilidad | 205 | 63.9 | 45 % | 172 |

## Ranked

- Partidas: 96830 · sin rival a tiempo (irían contra la IA): 714
- Espera: media 6.2 s · mediana 1 s · 95 % por debajo de 28 s
- Diferencia media de poder de mazo: 2.2 puntos (100 = mazo a nivel 1)
- Diferencia media de habilidad real: 117 Elo · partidas igualadas (40–60 % para cada uno): 41 %
- **Fase estable** (último tercio, ratings ya asentados): diferencia de fuerza real 79 Elo · partidas igualadas 52 %
- Ping medio: 35 ms
- El rating encuentra la habilidad real: correlación 0.98 (jugadores con ≥ 10 partidas)

| Perfil | Jugadores | Partidas medias | % victorias | Rango medio |
|---|---|---|---|---|
| principiante | 582 | 63.6 | 43 % | Brasa 3 (40 pts) |
| intermedio | 1009 | 65.0 | 49 % | Llama 3 (346 pts) |
| avanzado | 766 | 65.2 | 53 % | Aurora 3 (924 pts) |
| experto | 446 | 63.9 | 58 % | Eclipse 1 (1522 pts) |
| cartas altas, poca habilidad | 197 | 64.0 | 46 % | Brasa 2 (129 pts) |

