Verificación: 23 afirmaciones comprobadas, 6 corregidas, 12 añadidas.

# Especificación: turno de la rata (`mechanics/ia.js`)

Repo: `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino`, rama `3d`. Solo he leído código, no he cambiado nada.

Resumen: la rata no tiene mano. En cada turno decide al azar cuántas fichas pone (de 1 a 5). Cada ficha empieza por la cara que pide la mesa (`caraNecesaria`) y su otra cara sale de un dado de 6. Por cada ficha suma a su marcador la cara de entrada. **No toca `playerHP`.** Al terminar devuelve el turno al jugador, llama a `lose()` (en la práctica no hace nada) y guarda el récord si procede.

Correcciones respecto a la versión anterior:
- `hand_UI.js:202` **sí** funciona.
- `ia.js:28` no siempre es redundante.
- La carrera de `pieces_logic.js:132` no existe.
- `cards_logic.js:16` es código muerto.
- El récord empieza en `"0"`, no en `null`, si se pasó por el menú.
- La ficha de cerveza no respeta la cara abierta.

---

## 1. Variables de estado implicadas

| Global | Definida en | Valor inicial | Quién la lee | Quién la escribe |
|---|---|---|---|---|
| `turno` | `data/global_variables.js:64` | `0` (0 = rata, 1 = jugador). La campana no funciona hasta la ficha de apertura | `hand_UI.js:33` (campana), `pieces_logic.js:83,206` | `ia.js:28` (=0), `ia.js:702` (=1), `hand_UI.js:39` (=0), `game_root_loader.js:165` (=1), `pieces_logic.js:85,132,183,202,210,273,336,354,365,467,531,548,614,632,752,838,851`, `box_logic.js:125` |
| `caraNecesaria` | `global_variables.js:53` | `""`. Pasa a ser un número de 1 a 6 con la ficha de apertura (`game_root_loader.js:163`) | `ia.js:83` (switch estricto), `ia.js:112,165,216,272,322,378,428,485,535,592,642` (puntos), `combo_logic.js:15`, `pieces_logic.js:90,140…` | `ia.js:128,182,233,289,339,395,445,502,552,609,659`, `game_root_loader.js:163`, `pieces_logic.js:92,142,218,281,367,489,561,819` |
| `damageComboIA` | `global_variables.js:92` | `0` | `roundGains.js:39,42,46,60-62,76-78` | `ia.js:112…642` (+=). Se pone a 0 en `turn.js:4` (`handReset`), en `turn.js:89` (1500 ms después de `gains`) y en `roundGains.js:140` (dentro del clic en `nextStage`) |
| `luck` | `global_variables.js:153` | `false` | `ia.js:36`, **solo una vez al empezar el turno** | `hand_UI.js:223` (=true con el objeto luck). `hand_UI.js:145,155,161,205,211,232,252` (=false con cualquier otro objeto, también tedTalk, que cae en `default`) |
| `comboNumber` | `global_variables.js:80` | `0` | **Nadie** (estado muerto, comprobado con grep) | `ia.js:111,164,215,271,321,377,427,484,534,591,641` (++), `combo_logic.js:14` (++), `hand_UI.js:41` (=0) |
| `bellTouched` | `global_variables.js:135` | `false` | `roundGains.js:50` | `hand_UI.js:35` (=true), `roundGains.js:73` (=false, solo en la rama sin bonus) |
| `dadosJugados` | `global_variables.js:47` | `0` | Solo maquetación (`gridTemplateColumns`) | `ia.js:101,153,204,260,310,366,416,473,523,580,630` (++), `pieces_logic`, `hand_UI.js:196`, `game_root_loader.js:155` |
| `playerHP` | `global_variables.js:82` | `100` | `ia.js:708-709` (récord), `lose.js:4` | La rata no la modifica (el daño está comentado en `ia.js:670-701`) |
| `bipCounter` | `global_variables.js:102` | `1` | Presentación: elige el sonido `bip{n}` (`ia.js:105`). Además, `combo_logic.js:57-105` lo usa como nivel de intensidad | `ia.js:116-120` y sus copias (++ y vuelta a 1), `ia.js:703` (=1), `turn.js:36` (=1), `combo_logic.js:58…104` |
| `loseTriggered` | `scene_scripts/lose.js:1` | `false` | `lose.js:4` | `lose.js:5` |
| Récord (`localStorage['data']`) | `player_data_Script.js:1-7` | `null`; pero `main_menu.js:33-35` lo pone a `0` si es `null`, así que al jugar desde el menú vale `"0"` | `ia.js:708`, `turn.js:160`, `main_menu.js:37` | `ia.js:709`, `turn.js:161`, `main_menu.js:34` |
| `blankFace` | `global_variables.js:147` | `false` | La rata **no** la lee | `hand_UI.js:197` (=true), `pieces_logic.js:133…` (=false). La rata no la cambia |

Variables locales de `turnoIA` que **no se usan**:
- `damageDealt` (`ia.js:27`);
- `color` (`ia.js:71`);
- `hpLoss` (`ia.js:25`): solo aparece en el bloque comentado;
- `comboSound` (`ia.js:17-18`): se ajusta el volumen pero nunca suena.

Variables solo de maquetación (no son reglas): `desplazamientoManoJugada`, `desplazamientoManoJugadaOld`, `minmax`.

Rarezas del DOM:
- `contenedor` (`ia.js:30,704`) y `negativeScreen` (`ia.js:123…`) no son variables declaradas en el ámbito global. Funcionan porque el navegador expone como global todo elemento con `id`:
  - `game.html:190` (`id="contenedor"`);
  - `game.html:147` (`id="negativeScreen"`).
  - Las `let contenedor` de `game_root_loader.js:60` y `screen_resolution.js:16` son locales de sus funciones.
- `impactBass` sí es global (`global_variables.js:106`).

---

## 2. Cuándo se llama a `turnoIA`

Hay **un único llamador**: la campana `#passB`, en `mechanics/hand_UI.js:31-50`.

Condición: `turno == 1` (`hand_UI.js:33`).
- Pasar es gratis y se puede hacer las veces que se quiera.
- No depende de la mano, de `dadosRestantes` ni de la fase del juego.
- No hace falta haber jugado ninguna ficha.
- Antes de la ficha de apertura (los primeros 1000 ms), `turno = 0`, así que la campana no responde.

Orden de efectos al pulsar la campana:
1. `bellTouched = true` (`hand_UI.js:35`). Esa mano pierde el bonus x3 de "mano limpia" (`roundGains.js:50`).
2. `turno = 0` (`hand_UI.js:39`).
3. `comboNumber = 0` (`hand_UI.js:41`). Es estado muerto.
4. Evento visual: la campana se anima y suena "ding". Hay una espera de 100 + 900 ms (`hand_UI.js:42-46`).
   - **Durante esta espera la mano del jugador sigue clicable**: `contenedor.style.pointerEvents` no cambia hasta `ia.js:30`. Ver bug 5a.
5. `turnoIA()` se llama **sin `await`** (`hand_UI.js:47`).

**La campana no está bloqueada fuera de la mano.** Solo la tapa físicamente `#filterScreen`:
- `filterScreen` tiene `z-index: 1` (`CSS/game_scene.css:589`);
- `.passB` no tiene `z-index` (`CSS/game_scene.css:359-373`).
- Por tanto la campana se puede pulsar:
  - en los primeros ~500 ms de `gains()`, antes de `roundGains.js:24`;
  - durante la caída de la caja de objetos, antes de abrirla (`box_logic.js:143-168`; el filtro solo aparece en `box_logic.js:176`).
- Durante todo el periodo entre manos `turno == 1`, por `pieces_logic.js:851`.
- Ver bug 5b.

En el modelo puro equivale a una acción `pass(state)`: si es el turno del jugador **y la fase es "jugando una mano"**, marca `bellTouched` y ejecuta el turno de la rata.

---

## 3. Arranque del turno (`ia.js:15-67`)

- `turno = 0` (`ia.js:28`).
  - Suele ser redundante, porque la campana ya lo puso a 0.
  - Pero **no** lo es si durante la espera de 1 s algo volvió a poner `turno = 1` (bug 5a).
- Se bloquea la mano del jugador con `contenedor.style.pointerEvents = "none"` (`ia.js:30`).
  - En el modelo: el jugador no puede poner fichas mientras dura el turno de la rata.
  - Ojo: **no** se bloquean ni el robo de fichas (`taptap`, `hand_UI.js:69-104`) ni los objetos activos (blank, demon, magnetic en `hand_UI.js`). Ver bug 6.

### 3.1 Cuántas fichas juega la rata (`ia.js:32-67`)

`r = Math.floor(Math.random() * 100)`: un entero uniforme de **0 a 99**. El 100 nunca sale, así que los tramos `<= 100` en realidad acaban en 99.

**Sin luck** (`luck == false`, `ia.js:36-51`):

| Valores de `r` | Fichas | Probabilidad |
|---|---|---|
| 0–50 | 1 | 51 % |
| 51–70 | 2 | 20 % |
| 71–80 | 3 | 10 % |
| 81–90 | 4 | 10 % |
| 91–99 | 5 | 9 % |

Media: 2,06 fichas.

**Con luck** (`ia.js:52-67`):

| Valores de `r` | Fichas | Probabilidad |
|---|---|---|
| 0–70 | 1 | 71 % |
| 71–80 | 2 | 10 % |
| 81–90 | 3 | 10 % |
| 91–95 | 4 | 5 % |
| 96–99 | 5 | 4 % |

Media: 1,61 fichas.

- `luck` se lee una sola vez, al empezar el turno.
  - Vale `true` desde que se elige el objeto luck hasta que se elige otro objeto en la siguiente caja. Sigue activa entre manos y durante la caja.
- Ningún otro objeto ni estado influye: ni `mirrored`, ni `blankFace`, ni la ronda, ni `maxBet`, ni `apuestasGanadas`, ni el combo del jugador.
- La rata siempre juega **al menos 1 ficha**: los tramos cubren de 0 a 99 sin huecos, así que `fichasIAJugar` nunca queda `undefined`.

Orden de las llamadas a `Math.random` (importa si se usa un RNG con semilla):
1. Una llamada para el número de fichas.
2. Una llamada por ficha, en orden (`segunda`).
3. En una iteración de la rama `default` no se gasta ninguna llamada.

---

## 4. Cómo coloca cada ficha (bucle `ia.js:73-668`)

### 4.1 Código duplicado

El `switch (caraNecesaria)` (`ia.js:83`) contiene **11 copias casi idénticas** del mismo bloque "colocar ficha + sumar puntos":
- caso 1: `ia.js:84-132` (1 copia);
- casos 2 a 6: dos ramas cada uno, según `segunda < cara`:
  - caso 2: `ia.js:134-185` / `186-237`;
  - caso 3: `ia.js:240-292` / `293-343`;
  - caso 4: `ia.js:346-398` / `399-450`;
  - caso 5: `ia.js:453-505` / `506-557`;
  - caso 6: `ia.js:560-612` / `613-663`.

Entre copias **solo cambian** el cálculo de `fichaIAResultante` y si la ficha se dibuja volteada (`scaleX(-1)`).
- Rama "volteada": `fichaIAResultante = segunda*10 + cara` (`ia.js:243,349,456,563`).
- Rama normal: `cara*10 + segunda` (`ia.js:86,188,295,401,508,615`).
- En el caso 2, el valor fijo `fichaIAResultante = 12` (`ia.js:137`) coincide con la fórmula, porque `segunda < 2` implica `segunda = 1`.
- El caso 1 no tiene rama "volteada", porque `segunda >= 1` siempre.

Todas las copias se reducen a la regla única del apartado 4.2.

### 4.2 Regla común (se aplica una vez por ficha, de `i = 1` a `fichasIAJugar`)

Sea `cara = caraNecesaria` al evaluar el `switch` de esta ficha (debe ser un entero de 1 a 6).

1. **Segunda cara.** `segunda = floor(random() * 6) + 1`, uniforme de 1 a 6 (`ia.js:85,134,240,346,453,560`).
   - No depende de ninguna bolsa: ni `dadosBase`, ni `dados`, ni lo que ya hay en la mesa.
   - La rata **se inventa** la ficha. Puede repetir fichas, jugar dobles con el espejo activo (`mirrored`) y jugar fichas que el jugador tiene en la mano.
2. **Identidad de la ficha.**
   - `lo = min(cara, segunda)`, `hi = max(cara, segunda)`, `id = lo*10 + hi`. Es la ficha normal canónica `"lohi"` (11–66).
   - `invertida = segunda < cara`. Es **solo presentación** (`scale(2.1) scaleX(-1)` en `ia.js:143,250,356,463,570`): la ficha se pinta al revés para que la cara `cara` quede junto a la mesa.
   - En el DOM se guarda como `className = "dadoJugado h{id}"` y `src = hdado{id}.png`. Nadie relee esa clase para las reglas.
   - La rata **solo juega fichas normales**: nunca `t`, `f`, `n`, `p`, `e`, `c`, ni con estado `x2`.
3. **Mesa.** La ficha se añade al final: `#manoJugada.appendChild` y `dadosJugados++` (`ia.js:93,101` y sus copias). En el modelo: `board.push({id, owner:'rat', flipped})`.
4. **Estado muerto.** `comboNumber++` (`ia.js:111` y sus copias).
5. **Puntos.** `damageComboIA += caraNecesaria` (`ia.js:112` y sus copias).
   - Se suma la cara de **entrada**: el valor de `caraNecesaria` **antes** de actualizarlo, no la cara nueva.
   - Detalle: se relee la global **después** de `await esperar(200)` (`ia.js:97`). Normalmente coincide con `cara`. Si algo la cambiara en esos 200 ms (bug 5a), los puntos y la ficha no coincidirían.
6. **Nueva cara abierta.** `caraNecesaria = segunda` (`ia.js:128` y sus copias).
   - Si es doble (`segunda == cara`, probabilidad 1/6), `caraNecesaria` no cambia.
7. **Presentación**, en una línea cada una:
   - evento visual: sonido de colocar ficha y de arrastre (`sonidoSeleccion`, `dragSound`);
   - evento visual: la mesa se desplaza (`marginLeft`, `gridTemplateColumns`);
   - evento visual: contador `#comboIA` con el texto `"+" + damageComboIA` y la clase `comboAnimation`;
   - evento visual: sonido `bip{bipCounter}`, luego `bipCounter++`; si pasa de 7 vuelve a 1, y si queda en 7 se muestra `negativeScreen` y suena `impactBass` (`ia.js:105-126`). La rata empieza con el `bipCounter` que dejó el jugador;
   - esperas de 200 ms antes de `dadosJugados++` y 350 ms al final de cada ficha (unos 550 ms por ficha). Un turno completo dura 1000 ms de campana más `n × 550` ms. Son solo ritmo, no lógica.

**Rama `default`** (`ia.js:665-666`):
- Si `caraNecesaria` no es exactamente (`===`) un número del 1 al 6, no se hace nada en esa iteración.
- Como `caraNecesaria` no cambia, todas las iteraciones caen en `default`: la rata juega 0 fichas.
- Hoy no debería pasar (ver bug 8).

### 4.3 Fórmulas resultantes

Con `n` = número de fichas y `c0` = `caraNecesaria` al empezar el turno:
- Puntos que gana la rata en el turno: `c0 + s1 + s2 + … + s(n-1)`, donde cada `sk` es uniforme de 1 a 6.
  - La última cara, `sn`, **no puntúa** y pasa a ser la cara que el jugador tiene que cubrir.
- Puntos esperados: `c0 + 3,5·(E[n] − 1)`, es decir:
  - `c0 + 3,71` sin luck;
  - `c0 + 2,135` con luck.
- Después del turno, la `caraNecesaria` del jugador es uniforme de 1 a 6, sea cual sea su mano.

---

## 5. Fin del turno (`ia.js:670-712`)

1. **Bloque comentado.** `ia.js:670-701` está comentado entero. Era el sistema antiguo de daño directo, `playerHP -= roundDamage * damageDealt`. Por eso `roundDamage`, `exedCash` y `ronda` ya no influyen en nada (también está comentado `turn.js:54-60`).
2. `turno = 1` (`ia.js:702`).
3. `bipCounter = 1` (`ia.js:703`). Es presentación. Reinicia el nivel de intensidad del combo del jugador, aunque las clases `shake*` y la viñeta se quedan.
4. `contenedor.style.pointerEvents = "auto"` (`ia.js:704`): el jugador vuelve a poder pulsar sus fichas.
5. `lose()` (`ia.js:705`), **sin `await`**. Está definida en `scene_scripts/lose.js:3-10`:
   - si `playerHP <= 0 && !loseTriggered`, pone `loseTriggered = true`, espera 2000 ms y envía `ipcRenderer.send('lose')`;
   - entonces `main.js:46-47` carga `scenes/lose.html`.
   - Como la rata no toca `playerHP`, esto solo se activa si `playerHP` ya era ≤ 0 antes del turno.
   - En ese caso `turn.js:73` ya habrá llamado a `lose()` y `loseTriggered` será `true`, así que aquí no hace nada.
6. **Récord** (`ia.js:708-710`): `if (leerDatos() < playerHP) guardarDatos(playerHP)`.
   - `leerDatos()` devuelve `localStorage.getItem('data')`, que es un `string` o `null`. JS lo compara de forma laxa: `null` y `"0"` cuentan como 0, y `"150.5"` como 150.5.
   - `guardarDatos` guarda `JSON.stringify(playerHP)`: un número sin comillas.
   - El otro sitio donde se guarda el récord es al ganar la partida (`turn.js:160-161`). **Al perder no se guarda** (`turn.js:72-74` retorna antes).

La rata **no** hace nada de esto:
- no llama a `checkIfRoundWin`;
- no toca `dadosRestantes`, `dadosMano` ni `dadosVisibles`;
- no cambia `bellTouched`, `blankFace`, `luck`, `mirrored` ni ningún otro objeto.

---

## 6. Cómo afecta a `playerHP` (indirectamente)

`playerHP` solo cambia al final de la mano, en `gains()` (`roundGains.js:50-79`), con `betCombo = 0.5` (`global_variables.js:94`):
- `mult = bellTouched ? 1 : 3`;
- `finalScore = (damageCombo − damageComboIA) * mult`;
- `moneyOptained = finalScore * betCombo`;
- `playerHP += moneyOptained`. Puede ser negativo y puede tener decimales (.5).

Después (`turn.js:65-74`): si `playerHP < 0` se pone a 0, y si `playerHP <= 0` se llama a `await lose()` y se sale.

Cosas a tener en cuenta:
- Si la campana no se ha tocado, la rata no ha jugado en esa mano y `damageComboIA` vale 0 (salvo por las carreras del bug 5b). En la práctica el bonus x3 equivale a `damageCombo * 3 * 0.5`.
- `bellTouched` solo vuelve a `false` en la rama sin bonus (`roundGains.js:73`). No se reinicia en `handReset`.
- `damageCombo > damageComboIA * 5` solo dispara una animación (`roundGains.js:39-48`).
- `damageComboIA` se pone a 0 en tres sitios:
  - `turn.js:4` (`handReset`);
  - `turn.js:89` (1500 ms después de `gains`);
  - `roundGains.js:140` (al pulsar `nextStage`).
- El elemento `#hpLoss` solo se usa en `roundGains.js:118-133`; en `turnoIA` solo aparece dentro del bloque comentado.

---

## 7. Otras fichas que "pone la rata" fuera de `turnoIA` (útil para el modelo)

**Ficha de apertura** (`scene_scripts/game_root_loader.js:128-168`):
- Se ejecuta una vez, a los 1000 ms (`setTimeout`, `game_root_loader.js:130`), con `primerTurno == true`.
  - `primerTurno` nunca vuelve a `false`, pero el `setTimeout` solo se ejecuta una vez.
- Baraja `dadosN = [11,12,…,66]` (las 21 normales, dobles incluidos, **sin** filtro de espejo) con Fisher-Yates (`game_root_loader.js:134-137`) y coge la primera (`game_root_loader.js:140`).
- `caraNecesaria = id % 10` (`game_root_loader.js:161-163`), es decir, la **segunda cifra**. Así que la cara abierta nunca es la menor salvo en dobles.
- **No** suma a `damageComboIA` ni a `comboNumber`.
- Pone `turno = 1` (`game_root_loader.js:165`).
- Clase DOM: `dadoJugado {id}`, sin la `h` (`game_root_loader.js:149`).
- Gasta 20 llamadas a `Math.random`.
- Las manos siguientes (`handReset`, `turn.js:2-19`) y las apuestas siguientes **no** ponen ficha de apertura. La mesa y `caraNecesaria` siguen de una mano a otra.

**Ficha de cerveza del jugador** (`"00c"`, dos copias en `dadosBase`; `pieces_logic.js:764-842`):
- Se juega **con cualquier cara abierta**: no hay comprobación contra `caraNecesaria`.
- Tras ~2,8 s de animación inventa la ficha `1X`, con `X` uniforme de 1 a 6 (`pieces_logic.js:816-817`), y pone `caraNecesaria = X` (`pieces_logic.js:819`).
  - En la mesa queda siempre `11`–`16` sin voltear, aunque la cara anterior no fuera 1. Rompe la continuidad visual.
  - No es igual que el caso 1 de la rata, que solo se usa cuando la cara abierta es 1.
- Pertenece al turno del jugador: `dadosMano--`, `dadosRestantes--`, y llama a `comboLogic`, que suma `X` (la cara de salida) a `damageCombo`.
- Conviene reutilizar en el modelo el mismo generador de "ficha inventada".

---

## 8. `story/IA_response.js` y `mechanics/TTS.js`

- `iaTalk(number)` (`story/IA_response.js:1-20`) **no se llama desde ningún sitio**. No afecta a las reglas.
- `TTS(text)` (`mechanics/TTS.js:1-81`) es solo presentación.
  - Escribe el texto letra a letra en `#enemyText` (100 ms por carácter), hace sonar `ruido` en bucle, lo para y borra el texto a los 3000 ms.
  - Los blips aleatorios están comentados (`TTS.js:40-73`). No toca el estado del juego.
  - Llamadores reales:
    - `box_logic.js:168` ("Pick an item…"), sin `await`;
    - `cards_logic.js:16`, pero `cardsLogic()` **nunca se llama** (está comentado en `roundGains.js:116`);
    - `hand_UI.js:48`, comentado.
  - Una línea en el modelo: "evento visual: la rata habla (texto)".

---

## 9. Pseudocódigo puro equivalente (resumen para el implementador)

```
pass(state, rng):
  if state.turn != 'player' or state.phase != 'playingHand': return   // en el código solo se comprueba turno==1 (ver bugs 5b y 6)
  state.bellTouched = true
  ratTurn(state, rng)

ratTurn(state, rng):
  n = pickCount(rng.int(0,99), state.luck)     // tablas del apartado 3.1
  for k in 1..n:
    if state.openEnd not in 1..6: continue     // rama default (hoy no se da)
    cara = state.openEnd
    seg  = rng.int(1,6)
    id   = min(cara,seg)*10 + max(cara,seg)
    state.board.push({id, owner:'rat', flipped: seg<cara})
    state.ratScore += cara                     // cara de ENTRADA
    state.openEnd = seg
    events.push({type:'ratPiecePlayed', id, flipped, ratScore: state.ratScore})
  state.turn = 'player'
  // lose(): en la práctica no hace nada (la rata no cambia hp)
  if state.hp <= 0 && !state.lost: state.lost = true; events.push({type:'lose'})
  if state.hp > state.record: state.record = state.hp; events.push({type:'recordSaved'})
```

`ratTurn` debe ser **atómico**: mientras dura, ninguna otra acción del jugador (poner ficha, robar, usar objeto, pasar) puede tocar el estado.

---

## Ambigüedades y bugs restantes

1. **Puntos asimétricos.**
   - La rata suma la cara de **entrada** (`ia.js:112`, antes de `ia.js:128`).
   - El jugador, en `comboLogic`, suma `caraNecesaria` **después** de actualizarla, o sea la cara de **salida** (`pieces_logic.js:92/142` → `combo_logic.js:15`).
   - La media por ficha es parecida (3,5), pero la primera ficha de la rata puntúa `c0`, que viene de la última jugada del jugador. Hay que decidir si es intencionado.

2. **La rata se inventa las fichas** y no respeta la bolsa, el espejo ni la unicidad. `ROADMAP_3D.md:82` (2c) propone, como opcional, darle una mano real.

3. **`lose()` en `ia.js:705` no sirve.**
   - La rata ya no hace daño (bloque comentado `ia.js:670-701`), y si `playerHP <= 0`, `turn.js:73` ya disparó la derrota.
   - Además se llama sin `await`.
   - Se puede quitar y dejar la derrota solo en el cierre de mano.

4. **El récord se guarda en momentos raros.**
   - Solo al terminar cada turno de la rata (`ia.js:708`) y al ganar (`turn.js:160`).
   - Una mano limpia o la moneda (`turn.js:115`), que suben `playerHP`, no se registran hasta el siguiente pase. Al perder no se guarda.
   - La comparación mezcla `string` y número.
   - `main_menu.js:33-35` inicializa el récord a `0`.
   - `playerHP` puede tener decimales (`betCombo = 0.5`).
   - Propuesta: guardar el máximo al cerrar cada mano.

5. **Concurrencia de la campana.** Es el problema principal. En el modelo puro estas acciones deben ser atómicas y la campana solo debe aceptarse en la fase de juego.

   a. **Doble turno de la rata y fichas durante la espera de la campana.**
      - Tras pulsar la campana, `turno = 0`, pero la mano sigue clicable durante 1000 ms (`hand_UI.js:42-46`).
      - Si el jugador hace clic en una ficha, el manejador, tras el debounce de 160 ms (`pieces_logic.js:32-38,857`), no entra en ninguna rama porque `turno != 1`. Aun así llega a `pieces_logic.js:851` y pone `turno = 1` sin condición.
      - A partir de ahí el jugador puede:
        - poner fichas antes de que empiece la rata;
        - **pulsar la campana otra vez**, con lo que se lanzan dos `turnoIA` concurrentes que comparten `caraNecesaria` y `damageComboIA`.
      - Lo mismo pasa si el clic llega en los últimos 160 ms antes de `ia.js:28`: el manejador se ejecuta ya en el turno de la rata y pone `turno = 1` en mitad de su turno.
      - Si una ficha del jugador está a medio animar cuando empieza la rata, puede pasar esto:
        - el jugador fija `caraNecesaria` en `pieces_logic.js:92`;
        - la rata la cambia en `ia.js:128`;
        - `comboLogic` (`pieces_logic.js:136`) suma la cara que dejó la rata;
        - `pieces_logic.js:134` vuelve a habilitar la mano en mitad del turno de la rata.
      - Es la única razón por la que `ia.js:28` no es redundante.

   b. **Campana entre manos.**
      - `checkIfRoundWin` desactiva `contenedor` y `taptap`, pero **no la campana**, y `pieces_logic.js:851` deja `turno = 1`.
      - Pulsar en los primeros ~500 ms de `gains()`, antes de que `#filterScreen` la tape:
        - la rata puede sumar a `damageComboIA` antes de que se lea en `roundGains.js:39-78`, porque su primera ficha llega a ~1200 ms y la lectura ocurre a ~2000 ms;
        - `bellTouched = true` puede pasar a la mano siguiente y quitarle el bonus x3, si `gains` ya había entrado en la rama x3;
        - `ia.js:704` vuelve a habilitar la mano en mitad de la pantalla de ganancias.
      - Pulsar durante la caída de la caja de objetos (`box_logic.js:143-168`, antes de abrirla):
        - la rata pone fichas y **cambia `caraNecesaria` para la mano siguiente**;
        - deja `bellTouched = true`, así que la mano nueva nace sin bonus x3;
        - sus puntos se pierden en `handReset` (`turn.js:4`).

   c. **Carrera con la quema de la última ficha** (`box_logic.js:86-131`).
      - Tras la penúltima ficha, `lustBurnLogic` espera unos 2300 ms con `turno = 1`.
      - Si el jugador pasa en ese tiempo, la quema pone `turno = 1` y `pointerEvents = "auto"` en mitad del turno de la rata (`box_logic.js:125,129`).
      - Además, `dadosRestantes--` → `checkIfRoundWin` → `gains()` se ejecuta mientras la rata sigue poniendo fichas.

   d. **Carreras que no se dan en la práctica.**
      - La versión anterior señalaba `pieces_logic.js:132`, `467` y `752`. Ahí `comboLogic` lee `caraNecesaria` como mucho unos 480 ms después de poner `turno = 1`:
        - en `132` → `136` es síncrono;
        - en `467` → `475` hay 200 ms;
        - en `752` → `762` hay unos 300 + 18·N ms.
      - La campana tarda 1000 ms más 200 ms antes de la primera ficha de la rata, así que la rata no llega a tiempo salvo por la vía de 5a.
      - La fuente real del problema es `pieces_logic.js:851`.

6. **El turno de la rata no bloquea robar ni usar objetos.**
   - `taptap` (doble clic, `hand_UI.js:69-104`) no mira `turno`: el jugador puede robar fichas mientras juega la rata.
   - Los objetos activos tampoco miran `turno`: blank (`hand_UI.js:163-200`), demon (`hand_UI.js:148-152` → `box_logic.js:11-30`) y magnetic (`hand_UI.js:234-247`).
   - Blank pone su ficha en la mesa entre las de la rata y además hace `contenedor.style.pointerEvents = "auto"` (`hand_UI.js:198`), lo que reabre la mano en mitad del turno.
   - Hay que decidir si en el modelo estas acciones se permiten durante el turno de la rata. Recomendación: no, porque el turno es atómico.

7. **La rata ignora `blankFace`.**
   - Si el jugador usa la ficha en blanco y luego pasa, la rata juega sobre la `caraNecesaria` anterior. La ficha en blanco no la cambia.
   - `blankFace` sigue siendo `true`, así que la siguiente ficha del jugador encaja con cualquier cara.
   - Hay que decidir si la ficha en blanco debe afectar también a la rata.

8. **El `switch` es estricto (`===`)** sobre `caraNecesaria`.
   - Hoy siempre es un entero de 1 a 6 después de la apertura: `parseInt`, `% 10` y `Math.random` dan números, y `"00e"` no cambia `caraNecesaria`.
   - La campana no responde antes de la apertura (`turno = 0`), y las fichas del jugador no se pueden pulsar hasta que `randomizeHand` (≥1000 ms + animación) llama a `piecesLogic`.
   - Pero si alguna vez valiera `""`, `"3"`, 0 o `NaN`, la rata jugaría 0 fichas en silencio (rama `default`). En el modelo: validar o lanzar un error.

9. **Estado muerto.**
   - `comboNumber` (nadie lo lee).
   - En `ia.js`: `damageDealt`, `color`, `comboSound` y `hpLoss`.
   - `roundDamage`, `exedCash` y `ronda` (solo se usan en bloques comentados).
   - `primerTurno` (nunca vuelve a `false`).
   - `iaTalk`, y `cardsLogic` junto con su `TTS`.

10. **`bipCounter` es presentación, pero comparte variable con reglas visuales.**
    - La rata lo sube y luego lo pone a 1 (`ia.js:703`).
    - Es la misma variable que usa `combo_logic.js:57-105` como "nivel de intensidad" del combo del jugador. Así que pasar reinicia la escalada visual del jugador, aunque las clases `shake*` y la viñeta se quedan.
    - En el modelo debería ser estado de la capa visual.
    - `bipSound` se asigna sin declarar (`ia.js:105`, también `combo_logic.js:18`) y crea una global implícita. En `global_variables.js:104` está declarada como `bipSOund`, con otra mayúscula, y nunca se usa.

11. **`luck` solo reduce cuántas fichas juega la rata**, no cuánto puntúa cada una.
    - Se lee una vez por turno y sigue activa hasta que se elige otro objeto.
    - Se desactiva en `objectsLogic` con cualquier otro objeto (`hand_UI.js`).
    - Corrección respecto a la versión anterior: `hand_UI.js:202` compara con `"lastburn"`, y `box_logic.js:449` añade justo la clase `"lastburn"` en minúsculas. **Sí coinciden** y no cae en `default`. Además, `box_logic.js:473` vuelve a poner `lustBurnSelected = true`, lo que es redundante.
    - Rareza relacionada: en tedTalk, `box_logic.js:549` llama a `objectsLogic()` **antes** de `classList.add("tedtalk")` (`box_logic.js:566`). Por eso lee la clase `objectContainer` y cae en `default`. El resultado es el mismo: `luck = false`, `mirrored = false`, etc.

12. **La mesa nunca se vacía** entre manos ni entre apuestas, y `dadosJugados` crece sin límite. Ninguna regla usa su tamaño; solo afecta a la maquetación.

13. **Pasar no tiene límite ni coste propio**, aparte de perder el x3 y de los puntos que gana la rata. La mano solo termina cuando el jugador agota `dadosRestantes`; la rata nunca la cierra. Si el jugador no puede jugar, la única alternativa a pasar es robar (`taptap`, hasta 3 fichas por mano). Es una decisión de diseño que hay que mantener o cambiar de forma explícita en el modelo.
