# Decisiones de diseño (Fase 2)

Este documento recoge las reglas **definitivas** del modelo puro (`game/`) y en qué se apartan del código 2D original. Las especificaciones de las reglas originales están en `partida.md`, `fichas.md`, `ia.md` y `objetos.md`, en esta misma carpeta.

El criterio es **lo mejor para el jugador** sin romper la identidad del juego. Si una regla no aparece aquí, se mantiene tal y como la describen las specs.

Los valores numéricos viven en `game/config.js`. Los marcados con *(ajustado por simulación)* se calibraron con `game/sim.js` (ver el final del documento).

## Economía y partida

| # | Decisión | Antes | Por qué |
|---|---|---|---|
| D1 | **`x2` vuelve como bonus raro.** Cada ficha **normal** que recibe el jugador (al repartir) tiene un 10 % de probabilidad de ser `x2`. Al jugarla, **sus** puntos cuentan doble. No duplica el combo acumulado. | Todas las fichas eran `x2` y se duplicaba el combo de toda la mano (crecimiento exponencial). Tras la Fase 1, ninguna lo era. | Recupera la emoción de la mecánica sin romper la economía. |
| D2 | **El dinero es siempre entero.** Las ganancias de la mano se redondean con `Math.ceil`, así que las ganancias suben y las pérdidas se reducen. | Había decimales `.5`. | Favorece al jugador y evita números raros en pantalla. |
| D3 | **Apuestas 200 → 300 → 450:** `initialBet` 200, `betMultiplier` 1,5 (redondeando hacia abajo) y `betsToWin` 3, calibrados por simulación (ver `simulacion.md`). La primera apuesta ya no es gratis. | 100 → 5 000 → 250 000, pensado para la puntuación exponencial de `x2`. | Sin la puntuación exponencial, 250 000 era inalcanzable. |
| D4 | **Una caja por cada apuesta superada.** Si en una mano el dinero supera varios umbrales a la vez, cuenta todos y abre una caja por cada uno, en orden. | Solo contaba uno. | Favorece al jugador. |
| D5 | **Récord = `max(récord, dinero)`.** Se guarda al terminar cada mano, al ganar y al perder. | Se guardaba tras el turno de la rata y al ganar. | Antes se perdían récords. |
| D6 | **Se pierde con dinero ≤ 0 al cerrar la mano.** Es el único punto de derrota. | Además se comprobaba tras el turno de la rata, de forma redundante. | Simplifica. |
| D7 | **Moneda:** `+ceil(10 % del dinero)`, con un mínimo de +1 si el dinero es > 0. | `floor`: con menos de 10 $ sumaba 0. | Favorece al jugador. |
| D8 | **`lose.html` tiene botón de vuelta al menú**, como `win.html`. | No tenía salida. | Usabilidad. |
| D9 | **La mesa sigue siendo una cadena continua entre manos.** El extremo abierto pasa de una mano a la siguiente y solo hay una ficha inicial por partida. | Igual. | Es identidad del juego. La vista 3D puede mostrar solo las últimas N fichas. |

## Turnos y acciones

| # | Decisión | Antes |
|---|---|---|
| D10 | **Cada acción es atómica** y solo es válida en su fase:<br>• jugar, robar, pasar y usar objeto: solo en `playerTurn`;<br>• confirmar el resultado de la mano: en `roundEnd`;<br>• elegir objeto: en `box`.<br>Una acción inválida no cambia el estado: devuelve un evento `invalid` con el motivo. | Las carreras de tiempos permitían robar en el turno de la rata, lanzar dos turnos de la rata, cobrar dos veces, etc. (B1, B2, B5, B6, B7 y B22). |
| D11 | **El turno de la rata se resuelve entero dentro de `pass`.** Sus fichas salen como eventos que la vista anima. | La rata jugaba de forma asíncrona y otras acciones podían intercalarse. |
| D12 | **La mano se cierra una sola vez** (`endHand` idempotente), y el resultado espera a la confirmación (`ackRoundEnd`) antes de abrir la caja o repartir. | Había doble cobro y la partida podía bloquearse con NEXT. |

## Fichas

| # | Decisión | Antes |
|---|---|---|
| D13 | **El comodín (ficha blanca) lo consume la siguiente ficha que juegue el jugador, sea del tipo que sea, y caduca al terminar la mano.**<br>• Con una ficha normal o transparente, el jugador puede elegir qué cara queda abierta (`side`). Por defecto queda la mayor, porque puntúa más.<br>• Con imán `n`/`p`, la ficha encaja siempre. | Solo lo consumían las normales. Con otros tipos se quedaba pegado indefinidamente. |
| D14 | **El fuego puntúa siempre su cara (+X)**, también cuando era la última ficha. Si queda alguna, quema una al azar; la quemada no puntúa. | Como última ficha no puntuaba. |
| D15 | **La TNT quema `floor(R/2)` fichas al azar** (R = fichas en mano tras jugarla) y desaparece de la mesa. No cambia el extremo abierto y puntúa ese extremo. | Igual (era lo que se jugaba de verdad; solo el comentario decía "todas menos 1"). |
| D16 | **La cerveza pone en la mesa la ficha `cX`**, donde `c` es el extremo anterior y `X` es uniforme de 1 a 6. El extremo nuevo es `X` y puntúa +X. En el estado se guarda como id canónico (cara menor primero) más `flipped`, igual que las fichas de la rata. | Ponía `1X`, lo que rompía la cadena visual. |
| D17 | **Las fichas quemadas se eligen con un índice aleatorio de la mano**, sin reordenarla. | Barajaba la mano entera. |

## Objetos

| # | Decisión | Antes |
|---|---|---|
| D18 | **lastBurn** (pasivo) actúa al instante, sin espera: si tras una acción del jugador queda **exactamente 1 ficha en mano y no quedan fichas por robar**, esa ficha se quema (no puntúa) y la mano termina. | Actuaba tras 2,3 s aunque quedaran fichas por robar (se perdían) y se disparaba dos veces. |
| D19 | **Ficha blanca:** se puede usar **una vez por mano**. | En la práctica era de un solo uso por objeto, aunque el comentario decía "una vez por ronda". |
| D20 | **Demonio:** un solo uso por objeto obtenido (es muy fuerte). Convierte todas las fichas de la mano en `66` (sin `x2`, como el original) **y pone el extremo abierto en 6**, para que se puedan jugar al momento. | No tocaba el extremo, así que podía bloquear la mano. |
| D21 | **Imán:** una vez por mano. Invierte `n` ↔ `p` en las fichas de la mano en ese momento. El uso se gasta aunque no haya ninguna `n`/`p`, igual que en el original. | Igual. |
| D22 | **La caja ofrece 3 objetos distintos, sin el que ya tienes**, con un barajado justo (Fisher-Yates). | El barajado estaba sesgado y podía ofrecer el objeto que ya tenías. |
| D23 | **tedTalk sale del catálogo** hasta que tenga un diseño. Su sprite y su texto se conservan. | Era un objeto trampa: no hacía nada y te quitaba el pasivo anterior. |
| D24 | **Un solo objeto a la vez.** Elegir uno nuevo sustituye al anterior (y sus pasivos). | Igual. |

## Se mantienen igual a propósito
- **La rata se inventa sus fichas** y suma la cara de entrada (`ia.md` §4). Darle una mano real cambiaría mucho la dificultad, así que queda como mejora opcional.
- **Probabilidades de cuántas fichas juega la rata**, con y sin suerte (`ia.md` §3.1).
- **Fórmula de la mano:** `(puntos jugador − puntos rata) × betCombo`, ×3 si no se tocó la campana.
- **Espejo:** quita los dobles de la bolsa.
- **Mano de 7 visibles + 3 ocultas.**

## Calibración por simulación
`game/sim.js` juega partidas automáticas con una estrategia sencilla: juega la ficha que más puntúa, roba cuando se atasca y pasa como último recurso. Los parámetros de D3 se eligieron para que esa estrategia gane aproximadamente la mitad de las partidas en un número razonable de manos. Los resultados están en `docs/reglas/simulacion.md`.
