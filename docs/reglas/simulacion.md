# Calibración de la economía por simulación (D3)

Las simulaciones usan `game/sim.js` y se ejecutan en el navegador. Las semillas son fijas, así que los resultados se pueden repetir.

## Estrategias
- **Voraz** (`greedyStrategy`): juega la ficha que más puntúa, roba cuando se atasca, usa los objetos cuando le ayudan y solo pasa como último recurso.
- **Casual**: juega una ficha legal al azar. En las variantes con "pasa X %", toca la campana ese porcentaje de veces aunque tenga jugada.

## Configuraciones probadas
Se juegan 25 partidas por configuración con la estrategia voraz, salvo donde se indica otra cosa.

| `initialBet` | `betMultiplier` | `betsToWin` | Apuestas | Victorias | Manos para ganar (mediana) |
|---|---|---|---|---|---|
| 200 | 2 | 3 | 200 → 400 → 800 | 100 % | 37 |
| 150 | 2 | 3 | 150 → 300 → 600 | 100 % | 26 |
| 150 | 1,75 | 3 | 150 → 262 → 459 | 100 % | 20 |
| **200** | **1,5** | **3** | **200 → 300 → 450** | **100 %** | **19** |

Con la configuración elegida, el jugador casual que pasa un 25 % o un 40 % de las veces pierde las 25 partidas de 25.

## Configuración elegida: 200 → 300 → 450 (×1,5, 3 apuestas)

| Estrategia | Partidas | Ganadas | Perdidas | Sin terminar* | Manos para ganar (p25 / mediana / p75) |
|---|---|---|---|---|---|
| Voraz | 100 | 100 | 0 | 0 | 15 / 19 / 23 |
| Casual, pasa 0 % | 60 | 58 | 2 | 0 | 16 / 21 / 26 |
| Casual, pasa 10 % | 60 | 27 | 28 | 5 | 39 / 59 / 80 |

\* Las partidas se cortan a las 1 500 acciones.

## Conclusiones
- **El riesgo está en la campana.** Una mano sin pasar nunca pierde dinero (la rata solo puntúa si pasas). Un jugador que juega bien y roba antes de pasar gana casi siempre, en unas 15-25 manos. El que pasa a la ligera pierde a menudo.
- **La primera apuesta ya no es gratis.** Antes se empezaba con 100 $ y la apuesta era 100 $ (B3). Ahora la primera apuesta es 200 $: hay que ganar 2-3 manos para abrir la primera caja.
- **Las apuestas se redondean hacia abajo** (`nextBet` en `game/round.js`) para que siempre sean enteras.

Para cambiar la dificultad basta con tocar estos tres valores en `game/config.js` y repetir la simulación.
