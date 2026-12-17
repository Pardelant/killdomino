Verificación: 48 afirmaciones comprobadas, 11 corregidas, 13 añadidas.

# Especificación de reglas: ciclo de partida (KILLDOMINO, rama `3d`, después de la Fase 1)

Esta spec solo lee el código; no se ha modificado nada. Las rutas son relativas a `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/`. Abreviaturas: gv = `data/global_variables.js`, gl = `scene_scripts/game_root_loader.js`, roundGains = `mechanics/roundGains.js`, turn = `mechanics/turn.js`, pieces = `mechanics/pieces_logic.js`, box_logic = `mechanics/box_logic.js`.

Cómo se marca cada cosa:
- **[R]** es una regla y va al modelo.
- **[P]** es presentación y solo genera un evento visual.
- **[M]** es una variable o mecánica muerta, sin efecto en las reglas.

---

## 0. Resumen en una frase

Una **partida** es una serie de **manos**. En cada mano el jugador recibe 7 fichas visibles y 3 ocultas que puede robar, y juega fichas sobre una mesa que nunca se vacía. Pulsa la campana para que la rata juegue de 1 a 5 fichas inventadas. La mano termina cuando el jugador se queda sin fichas visibles. Entonces se cobra `(puntos jugador − puntos rata) × betCombo`, multiplicado ×3 si no se tocó la campana. Si el dinero llega a 0 o menos, se pierde. Si el dinero es ≥ `maxBet`, se supera una apuesta: `maxBet ×= 50` y se elige un objeto. Al superar 3 apuestas se gana.

---

## 1. Variables de estado

Todas son globales de gv, salvo donde se indica otra cosa.

### 1.1 Variables de reglas

| Variable | Línea | Valor inicial | Significado | Escriben | Leen |
|---|---|---|---|---|---|
| `dadosBase` | gv:13-14 | 41 fichas (ver §2) | Plantilla de la bolsa. Nunca cambia | nadie | `randomizeHand` (gl:44) |
| `dados` | gv:16 | `[...dadosBase]` | Bolsa de la mano actual, barajada | `randomizeHand` (gl:44-50) | `randomizeHand` |
| `dadosSeleccionados` | gv:38 | `[]` | Las 10 fichas repartidas: índices 0-6 visibles y 7-9 ocultas | gl:53 | gl:63 (solo dentro de `randomizeHand`) |
| `dadosVisibles` | gv:34 | `[]` | **Mano visible**: ids de ficha como cadenas | gl:88 (push); hand_UI:85 (push al robar); turn:14 (`= []` en handReset); pieces (splice al jugar o quemar; además fuego, TNT y lastBurn la barajan en el sitio); box_logic (demonio :21-23, imán :49-53/:67-70, lastBurn :105-117) | pieces, box_logic |
| `dadosRestantes` | gv:36 | `7` | **Número de fichas visibles en la mano.** Cuando llega a ≤0 termina la mano | hand_UI:96 (+1 al robar); turn:8 (=7); pieces (−1 por jugar o quemar: :131, :182, :272, :335, :418, :469, :530, :613, :691, :743, :837); box_logic:127 | turn:27, box_logic:87, pieces:420/721, combo_logic:47 ([P]) |
| `dadoInvisible` | gv:55 | `8` | Número de la siguiente ficha oculta que se revelará (`#dado8`..`#dado10`). Siempre vale `11 − dadosInvisiblesRestantes` | hand_UI:90 (+1), turn:15 (=8) | hand_UI:71,78 |
| `dadosInvisiblesRestantes` | gv:57 | `3` | Fichas ocultas que quedan sin robar | hand_UI:97 (−1), turn:9 (=3) | turn:135-148, roundGains:142-155 |
| `caraNecesaria` | gv:53 | `""`; a ~1 s pasa a ser un número de 1 a 6 | **Extremo abierto** de la mesa. En la práctica siempre es un entero de 1 a 6 (ninguna ficha deja 0) | gl:163; pieces :92, :142, :218, :281, :367, :489, :561, :819; ia.js (`= segundaCaraFichaIA`) | pieces, ia (`switch` estricto 1..6), combo_logic:15 |
| `turno` | gv:64 | `0` | `0` = turno de la IA, jugada en curso o bloqueado; `1` = el jugador puede jugar o tocar la campana | gl:165 (=1); hand_UI:39 (=0); ia:28 (=0) y :702 (=1); pieces :85/:210 (=0), :132/:183/:202/:273/:336/:354/:467/:531/:548/:614/:632/:752/:838 (=1), **:851 (=1 siempre)**; box_logic:125 (=1) | hand_UI:33, pieces:83/206 |
| `damageCombo` | gv:90 | `0` | Puntos del jugador en la mano | combo_logic:15 (+=) y :35 (×2, muerto); turn:3/88; roundGains:139 (=0) | roundGains |
| `damageComboIA` | gv:92 | `0` | Puntos de la rata en la mano | ia.js (`+= caraNecesaria`, p. ej. :112); turn:4/89; roundGains:140 | roundGains |
| `bellTouched` | gv:135 | `false` | Si se ha pulsado la campana en esta mano. Si sigue en `false`, la mano es limpia (bonus ×3) | hand_UI:35 (=true), roundGains:73 (=false) | roundGains:50 |
| `betCombo` | gv:94 | `0.5` | Dinero por punto. Es constante | nadie | roundGains:62/78 |
| `playerHP` | gv:82 | `100` | **Dinero del jugador (CASH).** Es la vida | roundGains:63/79 (+=); turn:67 (=0 si <0); turn:115 (moneda); roundGains:126 (=0 si <0) | turn, lose, combo_logic ([P]), ia:708 |
| `moneyOptained` | gv:98 | `undefined` | Dinero ganado o perdido en la última mano | roundGains:62/78 | roundGains:93/120 ([P], texto) |
| `maxBet` | gv:84 | `100` | Apuesta actual que hay que superar | turn:175 (×50) | turn:156, turn:177 y start.js:1 ([P]) |
| `apuestasGanadas` | gv:86 | `0` | Apuestas superadas | turn:157 | turn:159 |
| `apuestasParaGanar` | gv:88 | `3` (const) | Apuestas que hay que superar para ganar | — | turn:159 |
| `loseTriggered` | lose.js:1 | `false` | Evita que la derrota se dispare dos veces | lose.js:5 | lose.js:4 |
| `blankUsed` | gv:145 | `false` | La ficha en blanco ya se usó (pensado para "en esta mano") | hand_UI:174; turn:151 y roundGains:158 (=false) | hand_UI:172 |
| `blankFace` | gv:147 | `false` | La siguiente ficha del jugador vale como comodín | hand_UI:197 (=true); pieces:133 y :184 (=false). **Solo lo consumen las fichas normales** (ver B8) | pieces |
| `coinEarnings`, `luck`, `mirrored`, `lustBurnSelected`, `magnetic` | gv:141-155 | `false` | Pasivos de objetos (detalle en el área de cajas) | `objectsLogic` (hand_UI:111-257); box_logic:473 (`lustBurnSelected = true`); turn:124 (`magnetic = false`); hand_UI:236 (`magnetic = true`) | turn:91/123, gl:44 (`mirrored`), ia:36 (`luck`), pieces:423/853 (`lustBurnSelected`), hand_UI:235 (`magnetic`) |
| `objetos` | gv:23 | `["luck","demon","coin","blank","lastBurn","mirror","magnetic","tedTalk"]` | Catálogo de objetos que puede ofrecer la caja | nadie | box_logic:181 |
| `localStorage['data']` | player_data_Script.js:1-7 | main_menu.js:33-35 lo pone a `0` (se guarda como la cadena `"0"`) si es `null` | Récord: dinero máximo | `guardarDatos` (turn:161, ia:709) | `leerDatos` (turn:160, ia:708, main_menu:37) |

### 1.2 Variables de presentación o muertas
- **[P]** `dadosMano` (gv:45, =10; turn:10; pieces −1): solo sirve para el `gridTemplateColumns` de la mano.
- **[P]** `dadosJugados` (gv:47): número de `<img>` en la mesa, para el grid.
- **[P]** `desplazamientoManoJugada`, `desplazamientoManoJugadaOld` (gv:49-51; screen_resolution.js:101-103): desplazamiento de la mesa.
- **[P]** `fichasContadas` (hand_UI:64, =3; turn:12): copia de `dadosInvisiblesRestantes` para el texto `"N/3"`.
- **[P]** `bipCounter`, `bipSOund`, `impactBass`, `screenX`/`screenY`/`minmax`, `pauseMenu`, `dadoSeleccionado`: presentación o temporales de la jugada.
- **[M]** `estadoFicha` (gv:96; pieces:75 = `clases[2]` de la ficha): desde la Fase 1 ninguna ficha recibe la clase `x2`. Vale `undefined`, o `"dadoApear"` durante los primeros 100 ms de una ficha recién repartida. Por eso la rama `x2` de combo_logic:26-38 (que **duplica todo `damageCombo` acumulado**) está muerta. Es una decisión de diseño pendiente del roadmap.
- **[M]** `comboNumber` (gv:80): se incrementa en combo_logic:14 e ia y vuelve a 0 en hand_UI:41, pero **nadie lo lee**.
- **[M]** `ronda`, `roundDamage`, `exedCash` (gv:68-72): solo se usan en bloques comentados (turn:54-60, ia:670-701).
- **[M]** `primerTurno` (gv:66, `true`): se lee en gl:131 y **nunca se pone a `false`**.
- **[M]** `turnObject` (gv:143): se incrementa en turn:150 y roundGains:157, pero nunca se lee.

---

## 2. Bolsa de fichas

**[R]** `dadosBase` (gv:13-14) tiene 41 entradas, en este orden:
- **Normales (21):** `11 12 13 14 15 16 22 23 24 25 26 33 34 35 36 44 45 46 55 56 66`.
- **Transparentes `t` (5):** `12t 23t 34t 56t 16t`.
- **Fuego `f` (6):** `01f 02f 03f 04f 05f 06f`.
- **Magnéticas (6):** `01n 02p 03n 04p 05n 06p` (`n` con segunda cara impar, `p` con segunda cara par).
- **TNT `e` (1):** `00e`.
- **Cerveza `c` (2):** `00c 00c`. Es la única ficha repetida.

El formato del id es: carácter 0 = cara 1, carácter 1 = cara 2, carácter 2 opcional = tipo. Las normales tienen longitud 2.

**[R] Filtro del espejo** (gl:44): si `mirrored == true`, la bolsa es `dadosBase` sin las fichas con `length === 2 && d[0] === d[1]`. Quita `11 22 33 44 55 66` y deja 35 fichas. `00e` y `00c` se conservan porque tienen longitud 3.

**[R]** La bolsa se **regenera entera en cada mano** desde `dadosBase`, y las fichas no repartidas se descartan. La rata no saca fichas de la bolsa: se las inventa. La ficha inicial de la mesa tampoco sale de la bolsa (ver §3.2), y la cerveza pone en la mesa una ficha `1X` inventada. Por eso una ficha puede estar en la mesa y en la mano a la vez.

---

## 3. Inicio de la partida

### 3.1 Carga
- `main_menu.js:19-21`: el botón JUGAR navega a `scenes/game.html`. Cada partida es una **recarga de página**, así que todas las globales vuelven a sus valores iniciales.
- Orden de los scripts (game.html:200-216): `global_variables` → `screen_resolution` → `ia` → `game_root_loader` → `pieces_logic` → `combo_logic` → `hand_UI` → `lose` → `turn` → `roundGains` → `box_logic` → `cards_logic` → `settings` → `player_data_Script` → `TTS` → `IA_response` → `start`.
- `start.js:1`: **[P]** pone el texto `"BET ${maxBet}$"`.
- `start.js:2`: llama a `randomizeHand()` (§4).
- gl:130: `setTimeout(…, 1000)` coloca la ficha inicial (§3.2). Se programa al cargar `game_root_loader`, antes de `start.js`, así que dispara justo antes de que empiece el reparto (que también espera 1000 ms).
- Evento visual: arranca la música (gl:12-34). La elección de pista es aleatoria y solo es [P].

### 3.2 Ficha inicial de la mesa (gl:128-168)
**[R]**
1. Solo ocurre **una vez por partida**, al cargar. `primerTurno` es siempre `true`, pero el `setTimeout` solo se ejecuta una vez.
2. `dadosN = [11,12,…,66]`: las 21 normales, como **números**. Se baraja con Fisher-Yates (gl:134-137) y se toma la primera (gl:140). Es **uniforme entre las 21 normales**, dobles incluidas, y **no tiene en cuenta el espejo**.
3. Se añade a la mesa. Evento visual: ficha colocada (`hdado{n}`).
4. `caraNecesaria = n % 10` (gl:161-163; `dadoSeleccionadoIA` es un array de un elemento que se convierte a número). El extremo abierto inicial es la **segunda cara**, un entero de 1 a 6. La primera cara no se usa.
5. `turno = 1` (gl:165). **El jugador empieza.** Ocurre a ~1 s, **antes** de que acabe el reparto (~3,7 s, ver §4), así que la campana ya funciona aunque el jugador aún no tenga fichas (ver B5).
- **[P]** `dadosJugados++`, desplazamiento y sonido.

### 3.3 Estado inicial de la partida
`playerHP=100`, `maxBet=100`, `apuestasGanadas=0`, `damageCombo=damageComboIA=0`, `bellTouched=false`, todos los pasivos a `false`, sin objeto (`#objectContainer` tiene solo la clase `objectContainer`), `turno=0` hasta que se coloca la ficha inicial y luego `1`, y mesa = [ficha inicial].

---

## 4. Reparto de la mano: `randomizeHand()` (gl:40-117)

**[R]**, en orden:
1. Evento visual: espera de 1000 ms (gl:42).
2. `dados` = bolsa, con o sin el filtro del espejo (§2), gl:44. Se lee `mirrored` **en este momento**.
3. Se baraja `dados` con Fisher-Yates (gl:46-50), que es uniforme.
4. `dadosSeleccionados = dados.slice(0, 10)` (gl:53): 10 fichas sin reemplazo.
5. Para cada índice de 0 a 9 (gl:63-111):
   - **Índices 0-6 (visibles):** se crea `#dado{index+1}` con clases `dado {id} dadoApear` y se hace `dadosVisibles.push(dado)` (gl:88). Evento visual: ficha aparece. Espera de 100 ms + 200 ms por ficha.
   - **Índices 7-9 (ocultas):** se crean `#dado8`, `#dado9` y `#dado10` con clases `dado {id}` y `display:none`. **No** entran en `dadosVisibles`. Espera de 200 ms por ficha.
6. Se llama a `hoverFunctions()` (**[P]**, solo texto informativo y sonido) y a `piecesLogic()` (gl:113-115), que **activa los clics** de todas las `.dado` del contenedor, ocultas incluidas (pieces:40-66). **Antes de este punto el jugador no puede jugar fichas** (aunque sí robar y tocar la campana).

Duración: ~1000 + 7×300 + 3×200 = **~3700 ms** desde la llamada hasta que se activan los clics.

Resultado para el modelo:
- `hand = dadosSeleccionados[0..6]`
- `hidden = dadosSeleccionados[7..9]`, una **cola ordenada** que se revela en este orden.
- `dadosRestantes = 7` y `dadosInvisiblesRestantes = 3`, que ya vienen del valor inicial o de `handReset`.

`randomizeHand` **no** reinicia los contadores: eso lo hace `handReset` (§9). Tampoco toca la mesa, `caraNecesaria` ni `turno`.

---

## 5. Acciones del jugador durante una mano

### 5.1 Robar una ficha oculta: doble clic en `#taptap` (hand_UI.js:69-104)
`#taptap` es un `div` que ocupa toda la pantalla (CSS `.taptapC`: 100vw × 100vh), es decir, "golpear la mesa".

**[R]**
- **Única condición:** `dadoInvisible <= 10` (hand_UI:71). **No se comprueba `turno`**, así que se puede robar durante el turno de la rata. Tampoco hay coste ni límite por turno.
- Evento visual: golpe en la mesa y espera de 1000 ms (hand_UI:72-74). **La condición se evalúa antes de la espera** (ver bug B6).
- La ficha revelada es la oculta `#dado{dadoInvisible}`. En orden, la primera vez es `dadosSeleccionados[7]`, luego `[8]` y luego `[9]`. Su id es la última clase CSS (hand_UI:80-83).
- Efectos:
  - `dadosVisibles.push(id)` (85)
  - `dadoInvisible++` (90)
  - `fichasContadas--` (92, [P] texto `"N/3"`)
  - `dadosRestantes++` (96)
  - `dadosInvisiblesRestantes--` (97)
- La ficha revelada **se puede jugar enseguida**: ya tenía el clic armado desde el reparto.
- Si `dadoInvisible > 10` no pasa nada: se registra "No puedes pillar mas fichas!" (101).
- Robar **no** termina el turno, **no** cambia `turno` y **no** marca `bellTouched`.
- Bloqueo: `#taptap` tiene `pointerEvents='none'` desde el inicio del fin de mano (turn:28) hasta `handReset` (turn:17). El menú de pausa lo vuelve a activar al cerrarse (ver B21).
- **Consecuencia táctica:** como la mano termina en cuanto `dadosRestantes` llega a 0 (§6), las ocultas hay que robarlas **antes** de jugar la última ficha visible. Las no robadas se pierden.

En el modelo: `drawPiece()` es válido si `hidden.length > 0` y la mano no ha terminado. Hace `hand.push(hidden.shift())`.

### 5.2 Pasar con la campana `#passB` (hand_UI.js:31-52)
**[R]**
- Condición: `turno == 1` (33).
- Efectos inmediatos:
  - `bellTouched = true` (35). La mano pierde el bonus ×3.
  - `turno = 0` (39)
  - `comboNumber = 0` (41, [M])
- Evento visual: la campana suena. Espera de 1000 ms en total (43-45). **Durante esa espera `#contenedor` sigue activo** (ver B22).
- Llama a `turnoIA()` (47), sin `await`. Resumen del turno de la rata (el detalle va en el área de la IA):
  - ia:28-30: `turno = 0` y desactiva los clics de la mano (`#contenedor`).
  - Número de fichas: `p = floor(random()*100)`, de 0 a 99 (ia:32-67).
    - Sin `luck`: `p<=50` → 1 (51 %), `51..70` → 2 (20 %), `71..80` → 3 (10 %), `81..90` → 4 (10 %), `91..99` → 5 (9 %).
    - Con `luck`: `p<=70` → 1 (71 %), `71..80` → 2 (10 %), `81..90` → 3 (10 %), `91..95` → 4 (5 %), `96..99` → 5 (4 %).
  - Por cada ficha (ia:73-668): `switch (caraNecesaria)` con casos 1..6 (comparación estricta; si no es un número de 1 a 6, la rata no juega esa ficha). Hace `damageComboIA += caraNecesaria` (el extremo **antes** de cambiarlo) y luego `caraNecesaria = nueva cara`, uniforme de 1 a 6. [P] espera de ~550 ms por ficha.
  - Al terminar (ia:702-711): `turno = 1`, `bipCounter = 1` [P], reactiva `#contenedor`, llama a `lose()` (redundante, ver B11) y actualiza el récord si `leerDatos() < playerHP`.
- **La rata solo juega cuando el jugador pulsa la campana.** No hay otro disparador de `turnoIA`. En consecuencia, si `bellTouched == false`, entonces `damageComboIA == 0` en esa mano (salvo B5).
- La rata **nunca** termina la mano ni cambia `dadosRestantes`.

### 5.3 Jugar ficha (resumen; las reglas por tipo van en el área de fichas)
Solo lo que afecta al ciclo:
- Cada `<img class="dado">` tiene un clic con **debounce de 160 ms** (pieces:32-38, 67, 857): el manejador corre 160 ms después del último clic sobre esa misma ficha. Varios clics seguidos sobre la misma ficha cuentan como uno.
- La ficha se identifica por `clases[1]` (pieces:73).
- Condición: `turno == 1` (pieces:83/206). Al empezar la jugada pone `turno = 0` (pieces:85/210), y al acabar pone `turno = 1`.
- **El jugador puede jugar varias fichas seguidas en su turno.** El turno solo pasa a la rata con la campana.
- Efecto en el ciclo según el tipo de ficha (detalle en el área de fichas):

| Tipo | Validez | Nuevo extremo | Puntúa (`damageCombo +=`) | Otros efectos |
|---|---|---|---|---|
| Normal `ab` | `a == extremo` o `blankFace` → extremo `b`; si no, `b == extremo` → extremo `a` | `b` o `a` | el extremo nuevo (pieces:136/187 → combo_logic:15) | `blankFace = false` |
| Transparente `abt` | `a == extremo` o `blankFace` → extremo `a`; si no, `b == extremo` → extremo `b` | sin cambios (salvo con comodín) | el extremo (sin cambios) | **no** consume `blankFace` |
| Fuego `0bf` | siempre válida | `b` | **solo si quema**: puntúa `b` después de quemar (pieces:475). Si era la última ficha visible, **no puntúa** | quema 1 ficha visible al azar (uniforme sobre `dadosVisibles`), que no puntúa; `dadosRestantes -= 2` en total |
| Imán `0bn` | extremo impar o `blankFace` | `b` | `b` | no consume `blankFace` |
| Imán `0bp` | extremo par o `blankFace` | `b` | `b` | no consume `blankFace` |
| TNT `00e` | siempre válida | sin cambios | el extremo actual (pieces:762) | quema `floor(R/2)` fichas visibles al azar, con R = `dadosRestantes` tras quitar la TNT (bucle pieces:721 con condición que se reevalúa; **no** "todas menos 1"). Las quemadas no puntúan. La TNT desaparece de la mesa (pieces:747) |
| Cerveza `00c` | siempre válida | `X`, uniforme de 1 a 6 (pieces:816-819) | `X` | la cerveza no va a la mesa: en su lugar se pone una ficha `1X` inventada |

- Una ficha inválida no cambia nada (evento visual: error) y deja `turno = 1`.
- Al final de **cada** manejador de clic, sea la ficha válida o no **e incluso si se ignoró porque `turno == 0`**, se ejecutan en este orden (pieces:849-855):
  1. `checkIfRoundWin()`, sin `await`.
  2. `turno = 1`. Por eso un clic en la mano con `turno == 0` **devuelve el turno al jugador** (ver B22).
  3. Si `lustBurnSelected`, `lustBurnLogic()`.
- **lastBurn** (`lustBurnLogic`, box_logic:86-131): solo actúa si `dadosRestantes == 1` en el momento de la llamada. Tras 2300 ms ([P] 1500 + 700 + 100) quema una ficha al azar de `dadosVisibles` (normalmente la única), que **no puntúa**. Después hace `turno = 1` y `dadosRestantes--`, y llama a `checkIfRoundWin()`, así que la mano termina. **No bloquea la mano durante la espera.** Se dispara tras cualquier clic, también los inválidos. Además se llama desde pieces:424 tras la quema del fuego.
- También llaman a `checkIfRoundWin()`: `burn()` del fuego (pieces:471) y `lustBurnLogic` (box_logic:128).
- **No existe comprobación de "sin jugadas posibles".** El jugador sin jugada válida puede robar o tocar la campana. Fuego, TNT y cerveza siempre son jugables.

---

## 6. Fin de mano: `checkIfRoundWin()` (turn.js:26-186)

**Disparo [R]:** solo hace algo si `dadosRestantes <= 0` (turn:27). Es decir, **la mano termina cuando el jugador se queda sin fichas visibles**. Las ocultas no robadas se descartan; no hay que robarlas. **No tiene protección contra reentrada** (ver bug B2).

Pasos, en el orden exacto:

1. **[R]** Bloquear la entrada: `#taptap` y `#contenedor` pasan a `pointerEvents='none'` (28-29). **La campana no se bloquea**, y `turno` queda en 1 (pieces:851), así que sigue siendo pulsable (ver B5).
2. **[P]** Restablecer música, `bipCounter = 1`, viñeta, temblor y filtro negativo (31-52). Evento visual: "reset de efectos de combo".
3. **[R]** `await gains()` (63), descrita en §7. **Importante:** `gains()` termina en cuanto **muestra** el botón NEXT, **sin esperar el clic** (roundGains:97-100).
4. **[R]** `if (playerHP < 0) playerHP = 0` (66-68). [P] texto CASH (69).
5. **[R] Derrota:** si `playerHP <= 0` (también con 0 exacto), se hace `await lose()` y **return** (72-75). Ver §8.
6. **[P]** Esperas de 200 ms y 1500 ms, y limpieza de los textos de combo (76-87). Son 1700 ms en total.
7. **[R]** `damageCombo = 0` y `damageComboIA = 0` (88-89).
8. **[R] Moneda** (91-121): si `coinEarnings`, se hace `playerHP += Math.floor(playerHP * 0.1)` (115). Se lee `playerHP` en la línea 115; el texto de la línea 106 muestra la misma cantidad salvo concurrencia (B2). Va **después** de la comprobación de derrota, así que no puede salvar de 0 (además, 10 % de 0 es 0). Con decimales: `150.5 → 150.5 + 15 = 165.5`. Evento visual: hucha y "+X$". [P] Espera de ~1700 ms.
9. **[R] Imán** (123-132): si `magnetic == true`, se hace `magnetic = false` y, tras 700 ms [P], `objectsLogic()` sin `await`, que **vuelve a armar** el clic del imán para la mano siguiente. Las fichas ya convertidas se descartan con la mano. Si el imán no se usó en la mano (`magnetic == false`), no se hace nada y su clic sigue armado. Evento visual: imán se apaga.
10. **[R] Descartar ocultas no robadas** (135-148): según `dadosInvisiblesRestantes` (3, 2 o 1) se borran `#dado8..10`, `#dado9..10` o `#dado10`. Si un elemento no existe, `.remove()` sobre `null` lanza `TypeError` y **aborta el resto de `checkIfRoundWin`** (ver B1 y B2). En el modelo basta con `hidden = []`.
11. **[R]** `turnObject++` ([M]) y `blankUsed = false` (150-151). **No** se reinicia `blankFace` (bug B8).
12. **[R] Apuesta** (156-182):
    - **Si `playerHP >= maxBet`** (se compara el dinero **después** de la moneda):
      - `apuestasGanadas++` (157).
      - **Victoria:** si `apuestasGanadas >= apuestasParaGanar` (3): si `leerDatos() < playerHP`, se hace `guardarDatos(playerHP)` (160-162). Después hay una espera de 2000 ms, `ipcRenderer.send('win')` (que carga `win.html`, con botón de vuelta al menú) y **return**.
      - Si no se ha ganado:
        - [P] ocultar el objeto actual (167-168).
        - Quitar los listeners `fixHandReset` que queden en `.objects` (170-174).
        - **`maxBet = maxBet * 50`** (175).
        - [P] texto BET.
        - `await boxLogic()` (178). Lo que hace, en orden:
          - **De forma síncrona**, sustituye `#objectContainer` por un `<img>` nuevo sin clases (box_logic:211-232). Así se pierden los clics del objeto activo anterior (demonio, blanco o imán). Los **pasivos** del anterior (variables globales) **siguen activos**.
          - Cae una caja; `boxLogic` devuelve a los ~2,4 s, cuando la caja ya se puede pulsar, **no** cuando se elige.
          - El jugador pulsa la caja y se ofrecen 3 objetos **distintos** de los 8 de `objetos` (box_logic:137-140, 181). El barajado es `sort(() => Math.random() - 0.5)`, que **no es uniforme**. Puede ofrecer el objeto que ya se tiene.
          - Solo se tiene **un objeto a la vez**: el elegido sustituye al anterior.
        - **La mano nueva solo se reparte cuando el jugador elige un objeto.** Cada objeto ofrecido tiene `click → fixHandReset` con `{once:true}` (box_logic:295), además del manejador que lo aplica (box_logic:297, también `once`).
        - Tiempos desde el clic en el objeto: la clase del objeto se añade al instante; `objectsLogic()` aplica pasivos y activos a los **~2000 ms** (400 + 200 + 100 + 1300); `handReset` empieza a los 1600 ms; `randomizeHand` lee `mirrored` a los **~3100 ms**. Excepción: con **tedTalk**, `objectsLogic()` se llama **antes** de añadir la clase (B18).
    - **Si no**, `fixHandReset()` (181): espera 1600 ms y llama a `handReset()` (§9).

Secuencia de `maxBet`: **100 → 5 000 → 250 000**. Con `apuestasParaGanar = 3`, se gana al superar la tercera apuesta, la de 250 000.

Solo se puede sumar **una apuesta por mano**, aunque el dinero supere varios umbrales a la vez (salvo el bug B2).

---

## 7. Ganancias: `gains()` (roundGains.js:1-161)

**[R] Fórmula exacta** (roundGains:50-88). Se evalúa unos 2,7 s después de entrar en `gains` (esperas de 500 + 500 + 1000 + 700 ms):

```
diff = damageCombo - damageComboIA
si bellTouched == false:            // mano limpia (roundGains:50)
    finalScore    = diff * 3
    moneyOptained = diff * 3 * betCombo     // = 1.5 * diff
si no:
    bellTouched   = false            // reinicio para la próxima mano (roundGains:73)
    finalScore    = diff
    moneyOptained = diff * betCombo         // = 0.5 * diff
playerHP += moneyOptained            // roundGains:63 / 79
```

- `betCombo = 0.5` es constante, así que `playerHP` puede tener **decimales .5** y puede quedar **negativo**. El recorte a 0 se hace en turn:66, no aquí.
- `bellTouched` vuelve a `false` en las dos ramas: en la limpia ya lo estaba. En el modelo equivale a "se reinicia al final de cada mano".
- `damageCombo >= 0` siempre, y en una mano limpia `damageComboIA == 0` (§5.2). Por tanto una mano limpia **nunca pierde dinero** y el ×3 nunca multiplica una pérdida. Las excepciones son los bugs B2 y B5. **Solo se puede perder dinero (y la partida) tocando la campana.**
- **[P]** `damageCombo > damageComboIA * 5` (roundGains:39) solo cambia una animación.
- **[P]** Texto mostrado: `"CASH EARNED: {finalScore} x {betCombo} = {moneyOptained}$"` (93). Otros eventos visuales: pantalla oscura (`#filterScreen`, a ~500 ms), bajada de volumen, panel de puntuación, "BONUS x3 FOR CLEAN HAND" y escritura letra a letra (130 ms por carácter).
- Al final se muestra el botón **NEXT** y se registra `click` con `{once:true}` (97-160). `gains()` **termina sin esperar ese clic.**

**Manejador de NEXT** (roundGains:100-160). Ninguna de sus acciones es necesaria en el modelo:
- [P] Oculta el panel y la pantalla oscura. Después espera 500 + 300 + 200 = **1000 ms** antes de tocar el estado.
- **[R duplicado]** Recorta `playerHP` a 0 si es negativo (125-127). Es redundante.
- **[R duplicado]** Pone a 0 `damageCombo` y `damageComboIA` (139-140).
- **[R duplicado y roto]** Repite el borrado de ocultas (142-155) leyendo `dadosInvisiblesRestantes` **en ese momento**, y luego `turnObject++` y `blankUsed = false` (157-158), que solo se ejecutan si el borrado no lanzó excepción. Ver bug B1.

En el modelo, NEXT debería ser solo un "acuse" de la vista, sin efectos en el estado.

---

## 8. Derrota, victoria y récord

### Derrota: `lose()` (scene_scripts/lose.js:1-10)
**[R]**
- Si `playerHP <= 0 && !loseTriggered`: `loseTriggered = true`, espera de 2000 ms y `ipcRenderer.send('lose')`, que carga `lose.html` (main.js:46-48).
- Se llama en dos sitios:
  - turn:73, tras las ganancias. Es la **única vía real de derrota**.
  - ia.js:705, tras el turno de la rata. La rata ya no quita dinero (el daño está comentado en ia:670-701), así que solo podría dispararse si la rata termina justo cuando `playerHP <= 0` durante un fin de mano (caso B5). Aun así sería redundante con turn:73, y `loseTriggered` evita el doble disparo.
- La derrota **no guarda el récord**.
- `lose.html` es un **callejón sin salida**: solo muestra `<h1>Has perdido...</h1>`, sin script ni botón.

### Victoria
Ver §6, paso 12. `win.html` tiene un enlace `MENU` a `main_menu.html`.

### Récord (player_data_Script.js:1-7)
**[R]**
- `guardarDatos(x)` hace `localStorage.setItem('data', JSON.stringify(x))`.
- `leerDatos()` devuelve una **cadena** (o `null`).
- Se compara con `<` contra un número, con coerción numérica (`null` y `"0"` valen 0).
- Se guarda **el dinero** (`playerHP`), no una puntuación:
  - al final de cada turno de la rata (ia.js:708-710), si es mayor. Así se recoge con retraso lo ganado en manos anteriores;
  - al ganar (turn:160-162).
- El menú lo muestra como `BEST SCORE` (main_menu:37) y lo inicializa a `0` si no existe (main_menu:33-35).

---

## 9. Reinicio de mano: `fixHandReset()` y `handReset()` (turn.js:1-24)

`fixHandReset` espera 1600 ms ([P]) y llama a `handReset`, sin `await`. `handReset` hace, en orden:
1. **[R]** `damageCombo = 0` y `damageComboIA = 0` (3-4).
2. **[P]** quitar `fadeOut` de los combos y esperar 500 ms.
3. **[R]**:
   - `dadosRestantes = 7`, `dadosInvisiblesRestantes = 3`, `dadosMano = 10` ([P]), `fichasContadas = 3` ([P], texto `3/3`)
   - `dadosVisibles = []`, `dadoInvisible = 8` (8-15)
4. **[R]** `randomizeHand()` (16), sin `await`.
5. **[R]** volver a activar `#taptap` y `#contenedor` (17-18). Ocurre **antes** del reparto, así que se puede robar mientras se reparte (las ocultas aún no existen; ver B6).

**No** se reinician:
- la **mesa** ni `caraNecesaria`: la mesa se acumula durante toda la partida y la mano nueva sigue la cadena desde el último extremo;
- `turno`: queda en 1 por pieces:851 (o por box_logic:125 / pieces:467), así que **el jugador siempre empieza cada mano**;
- `blankFace` (bug B8);
- `bellTouched`: ya se reinició en `gains`;
- los pasivos de objetos;
- `loseTriggered`, `apuestasGanadas`, `maxBet`, `playerHP`.

---

## 10. Máquinas de estados

### 10.1 Partida
```
MENU --JUGAR--> CARGA
CARGA: playerHP=100, maxBet=100, apuestasGanadas=0, mesa=[fichaInicial], caraNecesaria=fichaInicial%10, turno=1
       -> REPARTO
REPARTO (randomizeHand) -> MANO (turno=1, jugador)
MANO --dadosRestantes<=0--> FIN_MANO
FIN_MANO:
   gains (cobro) -> clamp(playerHP,0)
   si playerHP<=0           -> DERROTA (lose.html, final, sin salida)
   moneda, imán, descartar ocultas, blankUsed=false
   si playerHP>=maxBet:
        apuestasGanadas++
        si apuestasGanadas>=3 -> guardar récord -> VICTORIA (win.html -> MENU)
        si no: maxBet*=50 -> CAJA
   si no -> REINICIO_MANO
CAJA: pulsar caja -> elegir 1 de 3 objetos (distintos, de 8, barajado sesgado) -> aplicar objeto (sustituye al anterior) -> REINICIO_MANO
REINICIO_MANO (handReset) -> REPARTO
```

### 10.2 Mano
Subestados: `TURNO_JUGADOR` (`turno=1`), `RESOLVIENDO_JUGADA` (`turno=0`) y `TURNO_RATA` (`turno=0`).
```
TURNO_JUGADOR:
   jugar ficha válida -> RESOLVIENDO_JUGADA -> (dadosRestantes<=0 ? FIN_MANO : TURNO_JUGADOR)
       (si lastBurn y queda 1 ficha: a los 2,3 s se quema y -> FIN_MANO)
   jugar ficha inválida -> TURNO_JUGADOR (sin cambios; evento visual: error; puede disparar lastBurn)
   robar (si quedan ocultas) -> TURNO_JUGADOR (hand+1)
   campana -> bellTouched=true -> TURNO_RATA
TURNO_RATA:
   rata juega 1..5 fichas (damageComboIA += extremo, extremo = uniforme 1..6) -> TURNO_JUGADOR
   (robar también está permitido aquí en el código actual)
```

No hay límite de turnos ni de manos. La única presión es el dinero.

---

## 11. Ambigüedades y bugs que quedan

Cada punto lleva una recomendación pensada para el jugador, según la petición del usuario.

**B1. El manejador de NEXT borra las fichas ocultas de la mano siguiente o bloquea la partida.** (roundGains:142-155 frente a turn:135-148)

`gains()` no espera el clic. Tanto `checkIfRoundWin` como NEXT borran `#dado8..10`, y `.remove()` sobre `null` lanza `TypeError`. NEXT borra 1000 ms después del clic. Sea t0 el momento en que aparece NEXT. `checkIfRoundWin` borra en T = t0 + 1,7 s (+1,7 s si hay moneda, +0,7 s si hay imán). Hay cuatro casos:
- **NEXT antes de t0 + ~0,7 s** (T − 1 s), y quedaban ocultas sin robar: NEXT borra primero y luego `checkIfRoundWin` lanza `TypeError` en turn:138/143/147. No llega a la comprobación de apuesta ni a `fixHandReset`, y **la partida se queda bloqueada**.
- **NEXT con borrado entre T y T + 2,1 s:** NEXT lee el contador antiguo, los elementos ya no existen y el `TypeError` se queda dentro de NEXT. Sin efecto.
- **Borrado entre T + 2,1 s y T + 5,2 s:** `handReset` ya puso el contador a 3, pero `#dado8` todavía no existe. `TypeError`, sin efecto.
- **Borrado a partir de T + 5,2 s** (`#dado8` se crea en T+5,2 s, `#dado9` en T+5,4 s y `#dado10` en T+5,6 s): **se borran las ocultas nuevas** que ya existan. Después, robar falla siempre con `TypeError` en hand_UI:80 (`dadoInvisible` se queda en 8), así que **el jugador pierde sus 3 ocultas de esa mano**. Esto pasa si se pulsa NEXT ~5,9 s o más después de que aparezca (sin moneda ni imán), **haya o no ocultas sin robar en la mano anterior**. En la rama de la caja ocurre lo mismo si NEXT se pulsa ≥ ~4,2 s después de elegir objeto.

**Recomendación:** que NEXT no tenga lógica y que el fin de mano espere a NEXT (en el modelo, un evento de vista `ack`).

**B2. `checkIfRoundWin` no tiene protección contra reentrada, y eso puede cobrar dos veces.**

Si una ficha de fuego quema la última ficha, `burn()` llama a `checkIfRoundWin` (pieces:471) y después pieces:849 lo vuelve a llamar. Las dos ven `dadosRestantes <= 0` y ejecutan `gains()` casi a la vez:
- **Doble cobro.** Si se tocó la campana, la primera ejecución toma la rama "sucia" y pone `bellTouched = false`. La segunda lee ese `false` y cobra como **mano limpia**. Total: `diff × 0.5 + diff × 1.5`. En mano limpia: `diff × 1.5 × 2`.
- **Moneda doble**, compuesta (cada una lee `playerHP` ya actualizado).
- Si quedaban ocultas sin robar, la segunda ejecución aborta en el borrado de ocultas (`TypeError`): solo hay una apuesta y un reinicio.
- Si no quedaban ocultas, las dos siguen:
  - sin apuesta: dos `fixHandReset` → dos `handReset` → **dos repartos** (14 visibles y 6 ocultas con ids duplicados; `dadosRestantes = 7`);
  - con apuesta: la primera abre la caja (`maxBet ×= 50`) y la segunda normalmente compara con el `maxBet` nuevo y llama a `fixHandReset`, que **reparte sin haber elegido objeto**.

Algo parecido pasa con lastBurn: pieces:424 y 854 lanzan `lustBurnLogic` dos veces. La segunda encuentra `dadosVisibles` vacío y lanza `TypeError` sin efecto, salvo que el jugador robe durante los 2,3 s: entonces quema dos fichas y puede volver a llamar dos veces a `checkIfRoundWin`.

**Recomendación:** que `endRound` sea idempotente, con un estado `phase` en el modelo.

**B3. La primera apuesta es casi gratis.** El dinero inicial es 100 y `maxBet` es 100, con `>=` (turn:156). Cualquier primera mano con `diff >= 0` la supera, y una mano limpia siempre tiene `diff >= 0`. **Recomendación:** dejarlo así (da un objeto pronto, lo cual favorece al jugador) o definirlo a propósito. Es una decisión de diseño pendiente que ya está en el roadmap.

**B4. La mesa y `caraNecesaria` nunca se reinician entre manos,** y solo hay una ficha inicial por partida (`primerTurno` está muerto). Puede ser intencionado (una cadena continua), pero `dadosJugados` y el desplazamiento crecen sin límite. **Recomendación:** que el modelo guarde solo `openEnd` y la mesa como lista; decidir si cada mano empieza con una ficha nueva.

**B5. Campana fuera de la mano.** `turno == 1` durante todo el fin de mano (pieces:851) y entre manos, y `#passB` nunca se bloquea. Hay tres huecos:
- **En los primeros ~500 ms del fin de mano**, antes de que salga la pantalla oscura, la campana marca `bellTouched = true` **en la mano que se está cobrando**: pierde el ×3 y la rata suma puntos antes de que `gains` lea `damageComboIA` (a ~2,7 s).
- **Después de NEXT y antes del reparto**, `bellTouched = true` **pasa a la mano siguiente**, que pierde el ×3. Los puntos de la rata pueden colarse si su turno sigue después de `handReset`.
- **Al empezar la partida**, `turno = 1` a ~1 s y el reparto acaba a ~3,7 s.

Que `#filterScreen` (z-index 1) tape la campana depende del CSS. **Recomendación:** `phase` igual a "entre manos" hasta que acabe el reparto, y la campana solo en `TURNO_JUGADOR`.

**B6. Robo concurrente o fuera de tiempo.** La condición `dadoInvisible <= 10` se comprueba antes de una espera de 1000 ms:
- Dos dobles clics seguidos con `dadoInvisible == 10` provocan un `TypeError` en el segundo.
- Si la mano termina durante esa espera, la ficha se revela de todos modos: `dadosRestantes` pasa a 1 y `dadosInvisiblesRestantes` baja. Esa ficha no se borra en el paso 10 y se queda en el contenedor con id duplicado en la mano siguiente. Además tiene dos clics armados, y al robar en la mano nueva `getElementById` la devuelve a ella en vez de la oculta nueva.
- `handReset` reactiva `#taptap` antes del reparto: un doble clic en ese hueco intenta revelar un `#dado8` que aún no existe (`TypeError` si no se ha creado a tiempo).

**Recomendación:** `drawPiece` atómico y válido solo en `TURNO_JUGADOR`.

**B7. Se puede robar en el turno de la rata,** porque hand_UI:69 no comprueba `turno`. No se sabe si es intencionado. **Recomendación:** permitirlo solo en el turno del jugador; da igual para el jugador, porque robar es gratis.

**B8. `blankFace` solo lo consumen las fichas normales** (pieces:133/184). Las transparentes, imanes, fuego, TNT y cerveza no lo ponen a `false`. Tampoco se reinicia entre manos. Así, tras usar la ficha en blanco, los imanes y transparentes son válidos sin límite hasta que se juegue una ficha normal, y el comodín pasa a la mano siguiente si no se jugó ninguna normal. **Recomendación (a favor del jugador, pero acotado):** el comodín vale para la **siguiente ficha que se juegue, sea del tipo que sea**, y se pierde al final de la mano.

**B9. El récord se guarda a destiempo.** Se guarda tras el turno de la rata (cuando el dinero no cambia, recogiendo con retraso lo de manos anteriores) y al ganar, pero **no al final de cada mano**, que es cuando sube el dinero. Tampoco se guarda al perder. Además se llama "BEST SCORE" aunque es dinero. **Recomendación:** guardar `max(record, playerHP)` en cada `endRound` y en la victoria.

**B10. `lose.html` no tiene salida** (no hay botón de menú). **Recomendación:** añadir la vuelta al menú, como en `win.html`.

**B11. `lose()` tras el turno de la rata es redundante** (ia:705), porque la rata ya no hace daño. Solo coincidiría con el caso B5, que turn:73 ya cubre. El código comentado usaba `roundDamage * damageDealt`. **Recomendación:** quitarlo del modelo; la derrota solo ocurre en `endRound`.

**B12. Dinero con decimales y negativo.** `betCombo = 0.5` produce `.5`. La moneda usa `Math.floor(playerHP * 0.1)`. **Recomendación:** decidir si `playerHP` es entero, por ejemplo redondeando hacia arriba en favor del jugador.

**B13. Tipos mezclados en `caraNecesaria`.** Empieza como `""`, luego es un número y se compara con `==` contra caracteres (`"3" == 3`). En la IA se compara con `===` en el `switch`. **Recomendación:** en el modelo, entero 1-6 siempre.

**B14. Una sola apuesta por mano.** Aunque el dinero supere 5 000 y 250 000 a la vez, solo cuenta una (y una caja). No se sabe si es intencionado. **Recomendación (a favor del jugador):** contar todos los umbrales superados, con una caja por cada uno, o al menos documentarlo.

**B15. Listeners de objetos acumulados** (área de cajas):
- `boxLogic` añade `mouseenter` y `mouseleave` sin `once` a los mismos 3 `.objects` en cada caja.
- El manejador que aplica el objeto (box_logic:297, `once`) de los dos objetos no elegidos queda armado. turn:170-174 solo quita `fixHandReset`.
- En la caja siguiente, pulsar ese mismo elemento dispara el manejador viejo y el nuevo. El viejo añade la clase a un `#objectContainer` ya eliminado, pero llama a `objectsLogic()` sobre el actual. Resultado: `objectsLogic` se ejecuta dos veces y el demonio, el blanco o el imán quedan con **dos clics armados**. El demonio se ejecuta dos veces (mismo resultado); en el blanco y el imán el segundo no hace nada gracias a `blankUsed`/`magnetic`.

**Recomendación:** que `applyItem` sea una acción pura única.

**B16. Pasivos durante la caja.** Hasta que se aplica el objeto nuevo, unos 2 s después del clic, siguen activos los pasivos del anterior (los activos se pierden al sustituir `#objectContainer`). Hoy no tiene efecto, porque la mano no empieza hasta unos 3,1 s, pero depende de las esperas. **Recomendación:** que `applyItem` sea síncrono antes de `dealHand`.

**B17. `objectsLogic` usa `case "lastburn"`** (en minúsculas) porque box_logic añade la clase `lastburn`, y box_logic:473 además fuerza `lustBurnSelected = true`. Es coherente, pero frágil. En el modelo, el id del objeto es `"lastBurn"`.

**B18. tedTalk:** `objectsLogic()` se ejecuta **antes** de añadir la clase `tedtalk` (box_logic:549 frente a :566), así que cae en `default` y **anula los pasivos** coin, lastBurn, luck y mirror (no `magnetic`). tedTalk no tiene efecto (ya está en pendientes).

**B19. Partida sin fin.** No hay límite de manos ni de turnos. Con la campana, la rata suma de 1 a 5 fichas cada vez, y el jugador puede pasar sin fin. No es un bug, pero conviene fijar en el modelo una regla de terminación para los tests con `node --test`.

**B20. Dependencias raras del DOM en las reglas:**
- La identidad de la ficha es su `className`: `clases[1]` al jugar y la última clase al robar.
- Las ocultas se distinguen por `style.display == "none"`: así lo comprueban el demonio y el imán.
- El fuego, la TNT y lastBurn buscan la ficha quemada con `getElementsByClassName(id)`, y gana la primera en orden del DOM.
- `00c` está repetida, y el demonio produce varias `66`.
- `vidaJugador`, `hpLoss`, `combo`, `comboIA`, `negativeScreen`, `contenedor` y `taptap` se usan como globales implícitas por id.

En el modelo, cada ficha necesita un **id único de instancia** además de su tipo y caras.

**B21. El menú de pausa (Escape) desbloquea la entrada.** Al cerrarlo, settings.js:73-75 pone `#taptap`, `#contenedor` y `#passB` a `auto` sin mirar la fase. Eso permite robar o jugar durante el fin de mano o la caja (por ejemplo, el caso de B6). La pausa tampoco detiene los temporizadores: la rata y las animaciones siguen. También burn (pieces:473) y lastBurn (box_logic:129) reactivan `#contenedor` después de haber llamado a `checkIfRoundWin`. **Recomendación:** la pausa congela el modelo y la entrada depende solo de `phase`.

**B22. Clics que devuelven el turno.** pieces:849-851 ejecuta `turno = 1` aunque el clic se ignorase por `turno == 0`. Hay dos ventanas:
- **El segundo de la animación de la campana**, cuando `#contenedor` sigue activo. Un clic en cualquier ficha pone `turno = 1`: se puede volver a tocar la campana (dos `turnoIA` en paralelo) o jugar fichas mientras empieza el turno de la rata, y la jugada en curso reactivará `#contenedor` durante el turno de la rata.
- **Dos fichas distintas pulsadas en menos de 160 ms:** el manejador de la segunda corre durante la resolución de la primera y pone `turno = 1` antes de tiempo.

**Recomendación:** acciones serializadas; en el modelo, una acción inválida no cambia `turn`.

**B23. La ficha en blanco es de un solo uso por objeto, no por mano.** Su clic es `{once:true}` (hand_UI:200) y al usarla el objeto se oculta (hand_UI:176). Por eso reiniciar `blankUsed` en cada mano (turn:151) no tiene efecto, aunque el comentario de hand_UI:174 dice "una vez por ronda". Lo mismo con el demonio (hand_UI:152, box_logic:14). **Recomendación (a favor del jugador):** el blanco, una vez por mano, como dice el comentario; decidir lo mismo para el demonio.

**B24. El fuego como última ficha no puntúa.** `comboLogic` del fuego solo se llama dentro de `burn()` (pieces:475), y `burn` solo corre si quedan fichas visibles (pieces:420). **Recomendación (a favor del jugador):** que el fuego puntúe siempre su extremo nuevo y queme solo si hay algo que quemar.

**B25. La TNT no hace lo que dice su comentario** ("todas menos 1", pieces:719): quema `floor(R/2)`, porque la condición del bucle usa `dadosRestantes`, que decrece dentro del bucle. Hay que decidir cuál es la regla.

**B26. Los objetos ofrecidos no salen con la misma probabilidad** (`sort` con `random() − 0.5`, box_logic:138) y la caja puede ofrecer el objeto que ya se tiene. **Recomendación:** barajado Fisher-Yates y excluir el objeto actual.

### Mapeo sugerido al modelo (solo orientativo)
- `hand = dadosVisibles`, `hidden = dadosSeleccionados[7..9]` sin robar, `openEnd = caraNecesaria`, `board[]` = fichas de la mesa (la TNT sale de la mesa al explotar; la cerveza deja `1X`).
- `score.player = damageCombo`, `score.rat = damageComboIA`, `cleanHand = !bellTouched`.
- `cash = playerHP`, `bet = maxBet`, `betsWon = apuestasGanadas`, `item = objeto actual` (uno solo), `flags = {blankFace, blankUsed, magneticUsed}`.
- `phase ∈ {dealing, playerTurn, resolving, ratTurn, roundEnd, box, won, lost}`.
- `dadosRestantes` se deriva como `hand.length`, y `dadosInvisiblesRestantes` como `hidden.length`.
- Todo azar (barajado, quema, cerveza, rata, ficha inicial, caja) debe pasar por un `rng` inyectable para los tests.

Archivos leídos:
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/data/global_variables.js`
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/scene_scripts/game_root_loader.js`
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/mechanics/hand_UI.js`
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/mechanics/turn.js`
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/mechanics/roundGains.js`
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/mechanics/pieces_logic.js`
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/mechanics/combo_logic.js`
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/mechanics/box_logic.js`
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/mechanics/ia.js` (inicio, caso 1-2 y final)
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/scene_scripts/lose.js`
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/scene_scripts/settings.js`
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/scene_scripts/main_menu.js`
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/player_data_Script.js`
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/start.js`
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/main.js`
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/scenes/game.html`, `scenes/lose.html`, `scenes/win.html`, `CSS/game_scene.css` (capas)
- `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/ROADMAP_3D.md`
