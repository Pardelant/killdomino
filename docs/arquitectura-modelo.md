# Arquitectura del modelo puro (`game/`)

Es el contrato de la Fase 2. El modelo implementa las reglas de `docs/reglas/*.md` con los cambios de `docs/reglas/decisiones.md`.

**No toca el DOM, ni `window`, ni `document`, ni `localStorage`, ni temporizadores.** No hay esperas: el tiempo lo pone la vista.

## Formato
- **Módulos ES** (`import`/`export`) en `game/`, que tiene su propio `game/package.json` con `{"type":"module"}`. Así Node los trata como ESM sin cambiar el `package.json` raíz (el de Electron, en CommonJS). El navegador y Vite (Fase 4) los cargan sin tocar nada.
- **Sin dependencias.** JavaScript estándar (ES2020) que funciona igual en Node ≥ 18 y en Chromium.
- **Nombres en inglés en el código y comentarios en español.** El código viejo mezcla idiomas; el nuevo no.

## Archivos
| Archivo | Contenido |
|---|---|
| `game/config.js` | `DEFAULT_CONFIG`, que congela con `Object.freeze` **todos** los números y tablas: bolsa (`bag`), tamaño de mano, `betCombo`, `cleanHandMultiplier` (3), apuestas (`initialBet`, `betMultiplier`, `betsToWin`), `startingCash` (100), `x2Chance` (0.1), tablas de fichas de la rata (`ratCountTable`, `ratCountTableLuck` como umbrales sobre un entero de 0 a 99), catálogo de objetos (`itemCatalog`), `coinRate` (0.1) y `itemsOffered` (3). |
| `game/rng.js` | `createRng(seed)`: PRNG **mulberry32** con semilla, **serializable**. El estado es un entero que se guarda en `state.rngState`. Exporta funciones puras sobre `state`: `nextFloat(state)` (de 0 a 1), `randInt(state, min, max)` (inclusive), `pickIndex(state, n)` y `shuffle(state, array)`. Este último es un Fisher-Yates que devuelve un array nuevo. |
| `game/pieces.js` | `parsePiece(id)` devuelve `{kind, a, b}`, con `kind ∈ 'normal','t','f','n','p','e','c'`. También `makePiece(state, id, extra)`, que crea una instancia `{uid, id, kind, a, b, x2:false}` con `uid` incremental (`state.nextUid`). Y `fitsOpenEnd(piece, openEnd, wild)`. |
| `game/state.js` | `createGame({seed, config, record})` devuelve el estado inicial. Ver la forma más abajo. |
| `game/engine.js` | **API pública:** `dispatch(state, action)` devuelve `{state, events}`. Clona el estado de entrada con `structuredClone` (o un `JSON.parse(JSON.stringify())`, porque el estado es JSON puro) y **nunca muta la entrada**. Redirige a las acciones de los demás módulos. Exporta también `newGame(opts)`, que equivale a `createGame` + `dispatch({type:'start'})`. |
| `game/hand.js` | Reparto (`dealHand`), robar (`drawPiece`), jugar ficha (`playPiece` y efecto por tipo), comodín, x2, lastBurn y fuego/TNT/cerveza. |
| `game/rat.js` | `ratTurn(state, events)`: tablas de cuántas fichas juega e invención de cada ficha. |
| `game/round.js` | `endHand` (idempotente), ganancias, moneda, récord, apuestas, victoria y derrota, `ackRoundEnd`. |
| `game/items.js` | Oferta de la caja (`openBox`), `pickItem` y `useItem` (blank, demon, magnetic). Los pasivos se leen de `state.item`. |
| `game/index.js` | Reexporta la API pública: `newGame`, `dispatch`, `DEFAULT_CONFIG`, `legalPlays(state)` y `validActions(state)`. |
| `game/sim.js` | `simulate({seed, config, strategy, maxActions})` juega una partida automática y devuelve `{result:'won'|'lost'|'timeout', hands, cash, actions}`. También exporta `greedyStrategy(state)`: juega la ficha legal que más puntúa (desempata por el `uid` menor); si no hay ninguna, roba; si no puede robar, pasa. Usa el `blank` si se atasca y aún no lo ha usado, y el `demon` cuando no tiene jugada. |
| `game/test/harness.js` | Mini framework sin dependencias: `test(name, fn)`, `assert.equal/deepEqual/ok/throws` y `run()`, que devuelve `{passed, failed, results}`. |
| `game/test/*.test.js` | Tests por área (`pieces`, `hand`, `rat`, `round`, `items`, `engine`, `sim`). Cada archivo solo registra tests con `test()`. |
| `game/test/run.js` | Importa todos los `*.test.js` (lista explícita) y llama a `run()`. Con Node imprime el resumen y hace `process.exitCode = 1` si hay fallos. En el navegador lo usa `game/test/index.html` para pintar los resultados. |

Comando: `npm test`, que es `node game/test/run.js`, en el `package.json` raíz. Sin Node, abrir `game/test/index.html` con un servidor estático.

## Forma del estado (JSON puro, sin funciones ni clases)
```js
{
  config,                 // copia de la config usada
  rngState,               // entero: estado del PRNG
  nextUid,                // entero
  phase,                  // 'new' (antes de start) | 'playerTurn' | 'roundEnd' | 'box' | 'won' | 'lost'
  cash,                   // entero (playerHP)
  record,                 // entero (récord previo, se actualiza según D5)
  bet,                    // apuesta actual (maxBet)
  betsWon,                // apuestas superadas
  handNumber,             // empieza en 1
  hand: [piece],          // visibles, en orden
  hidden: [piece],        // cola de ocultas; drawPiece hace shift()
  board: [{id, owner:'player'|'rat'|'start'|'item', a, b, flipped, x2}],
  openEnd,                // entero de 1 a 6
  score: { player, rat }, // damageCombo / damageComboIA
  bellTouched,            // bool
  handClosed,             // bool: protección de endHand
  item,                   // null | 'luck'|'coin'|'mirror'|'lastBurn'|'magnetic'|'demon'|'blank'
  itemState: { blankUsedThisHand, magneticUsedThisHand, demonUsed },
  wild,                   // bool: comodín activo (blankFace)
  pendingBoxes,           // número de cajas pendientes (D4)
  boxOffer,               // null | [itemId, itemId, itemId]
  lastHandResult,         // null | {diff, clean, money, coinBonus, betsCrossed}
}
```

## Acciones (`action.type`)
| Acción | Fase | Efecto |
|---|---|---|
| `start` | (estado recién creado) | Ficha inicial (uniforme entre las 21 normales; `openEnd` = 2.ª cara) y reparto de la primera mano. Pasa a `playerTurn`. |
| `playPiece` `{uid, side?}` | `playerTurn` | Juega la ficha de la mano con ese `uid`. `side` (`'a'`/`'b'`) solo vale con comodín en `normal`/`t`. Si no encaja, emite `invalid`. Después: lastBurn (D18) y, si la mano queda vacía, `endHand`. |
| `drawPiece` | `playerTurn` | `hand.push(hidden.shift())`. Si no hay ocultas, emite `invalid`. |
| `pass` | `playerTurn` | `bellTouched = true` y `ratTurn` completo. Sigue en `playerTurn`. |
| `useItem` | `playerTurn` | Objeto activo equipado, si le quedan usos. |
| `ackRoundEnd` | `roundEnd` | Si hay `pendingBoxes > 0`, abre una caja y pasa a `box`. Si no, reparte la mano siguiente y pasa a `playerTurn`. |
| `pickItem` `{index}` | `box` | Equipa el objeto y aplica el pasivo al instante (antes del reparto). Si quedan cajas, abre otra; si no, reparte y pasa a `playerTurn`. |

**Al cerrar la mano** (`endHand`), en este orden:
1. ganancias con `ceil`;
2. recortar el dinero a ≥ 0;
3. derrota si es ≤ 0, y entonces `phase = 'lost'`;
4. moneda;
5. récord;
6. contar las apuestas superadas (aunque pasen de `betsToWin`): mientras `cash >= bet`, `betsWon++`, `pendingBoxes++` y `bet = floor(bet × betMultiplier)` (`nextBet`);
7. victoria si `betsWon >= betsToWin`, y entonces `phase = 'won'`; si no, `phase = 'roundEnd'`;
8. reiniciar el estado de la mano (puntos, `bellTouched`, `wild`, usos por mano y descartar `hidden`).

## Eventos (para la vista; el modelo no los usa)
Son objetos `{type, ...datos}` emitidos **en el orden en que ocurren**. La vista los anima en cola.

`handDealt {handNumber, uids, hiddenCount}`, `startPiece {id, openEnd}`, `piecePlayed {uid, id, flipped, x2, points, openEnd}`, `pieceDrawn {uid}`, `pieceBurned {uid, cause:'fire'|'tnt'|'lastBurn'}`, `tntRemoved {uid}`, `bottlePiece {id, flipped, openEnd}`, `wildUsed {uid}`, `bell`, `ratPiecePlayed {id, flipped, points, ratScore}`, `ratTurnEnd {count, ratScore}`, `handEnded {diff, clean, money}`, `coinBonus {amount}`, `recordUpdated {record}`, `betWon {bet, betsWon}`, `boxOpened {offer}`, `itemPicked {item}`, `itemUsed {item}`, `piecesTransformed {uids, cause:'magnetic'|'demon', openEnd?}` (el demonio incluye `openEnd: 6`), `won`, `lost` e `invalid {reason}`.

Las acciones inválidas devuelven **el mismo estado** (sin cambios, ni siquiera en el RNG) y un solo evento `invalid`.

## Reglas de implementación
- **Todo el azar pasa por `rng.js`, con el estado en `state.rngState`.** Misma semilla y mismas acciones dan los mismos resultados.
- **Orden de las llamadas al RNG** (documentado para tests reproducibles):
  - en el reparto: barajar la bolsa y, después, una tirada de `x2` por cada ficha normal repartida;
  - en `ratTurn`: una tirada para el número de fichas y luego una por ficha.
- **Sin `Math.random`, `Date`, `setTimeout`, `document` ni `window`** en `game/` (salvo los tests en `game/test/index.html`).
- **Funciones cortas.** Cero duplicación por cara o por tipo: el `switch` de 8 copias del código viejo se convierte en una tabla o en una función por tipo.
