Verificación: 34 afirmaciones comprobadas, 8 corregidas, 15 añadidas.

Correcciones principales:
- La TNT no siempre deja una ficha.
- `blankUsed` no bloquea nada en el flujo normal.
- `x2` ya no existe en las fichas de la mano.
- `object` en `box_logic.js:302` no es una global implícita.
- Los handlers duplicados de la caja tienen otros efectos.
- La columna "Leen" de `dadosVisibles` estaba vacía.

Añadidos principales:
- La primera caja puede caer tras la primera mano.
- La suerte solo actúa si tocas la campana.
- La moneda no da nada por debajo de 10 $.
- El fuego puede llamar dos veces a `checkIfRoundWin`.
- Un clic rápido en `nextStage` bloquea la partida.
- `turno = 1` tras cualquier clic.
- Carreras del imán y del demonio.
- Ventanas abiertas de lastBurn.
- Salida del bloqueo del demonio.

# Especificación: objetos y cajas (KILLDOMINO, rama `3d`, tras la Fase 1)

**Ámbito:**
- Completos: `mechanics/box_logic.js`, `mechanics/hand_UI.js` (`objectsLogic`, robar y campana) y `mechanics/cards_logic.js`.
- En parte, lo que lee o escribe estado de objetos: `turn.js`, `roundGains.js`, `pieces_logic.js`, `ia.js`, `scene_scripts/game_root_loader.js`, `data/global_variables.js`, `scenes/game.html` y `start.js`.

Solo lectura: no se ha modificado ningún archivo.

**Convención:** **REGLA** es lo que cambia el estado. "evento visual: X" marca lo que es solo presentación. Los tiempos en ms solo se citan cuando hoy actúan como regla (carreras).

---

## 1. Variables de estado implicadas

| Global | Inicial (archivo:línea) | Escriben | Leen | Significado real |
|---|---|---|---|---|
| `objetos` | `["luck","demon","coin","blank","lastBurn","mirror","magnetic","tedTalk"]` (`data/global_variables.js:23`) | nadie | `box_logic.js:181` | Catálogo de 8 ids únicos. No se filtra nunca. |
| *objeto equipado* | ninguno: `<img id="objectContainer" class="objectContainer">` sin src ni clase de objeto (`scenes/game.html:123`) | `classList.add(...)` en `box_logic.js:309/344/379/414/449/486/521/566`. `box_logic.js:211-232` borra el `<img>` y crea otro vacío. | `hand_UI.js:117`: `className.split(' ').pop()` | **El estado vive en el DOM:** el objeto equipado es la última clase de `#objectContainer`. Sin objeto, `pop()` devuelve `"objectContainer"`. Modelo: `heldItem: null \| id`. |
| `mirrored` | `false` (`:141`) | `true` en `hand_UI.js:124`; `false` en `hand_UI.js:156,162,206,212,226,233,253` | `game_root_loader.js:44` | Filtro de dobles al repartir. |
| `luck` | `false` (`:153`) | `true` en `hand_UI.js:223`; `false` en `hand_UI.js:145,155,161,205,211,232,252` | `ia.js:36` | Tabla de cuántas fichas juega la rata. |
| `coinEarnings` | `false` (`:151`) | `true` en `hand_UI.js:209`; `false` en `hand_UI.js:143,153,159,203,224,230,250` | `turn.js:91` | +10 % de dinero al final de cada mano. |
| `lustBurnSelected` | `false` (`:149`) | `true` en `box_logic.js:473` y `hand_UI.js:204`; `false` en `hand_UI.js:144,154,160,210,225,231,251` | `pieces_logic.js:423,853` | Activa la quema de la última ficha. |
| `magnetic` | `false` (`:155`) | `true` en `hand_UI.js:236`; `false` en `turn.js:124` | `hand_UI.js:235`, `turn.js:123` | El imán se ha usado en esta mano. |
| `blankUsed` | `false` (`:145`) | `true` en `hand_UI.js:174`; `false` en `turn.js:151` y `roundGains.js:158` | `hand_UI.js:172` | Pretende limitar la blanca a un uso por mano. En la práctica no bloquea nada (ver 4.7). |
| `blankFace` | `false` (`:147`) | `true` en `hand_UI.js:197`; `false` **solo** en `pieces_logic.js:133,184` (fichas normales) | `pieces_logic.js:90,140,216,279,487,560` | Comodín: la próxima ficha válida del jugador encaja sin mirar la cara. |
| `turnObject` | `0` (`:143`) | `++` en `turn.js:150` y `roundGains.js:157` | **nadie** | Código muerto. |
| `maxBet` | `100` (`:84`) | `*= 50` en `turn.js:175` | `turn.js:156`; texto en `start.js:1` y `turn.js:177` | Apuesta que hay que alcanzar (`>=`). |
| `apuestasGanadas` | `0` (`:86`) | `++` en `turn.js:157` | `turn.js:159` | Apuestas superadas. |
| `apuestasParaGanar` | `3`, const (`:88`) | — | `turn.js:159` | Apuestas para ganar. Provisional según el ROADMAP. |
| `playerHP` | `100` (`:82`) | `gains` (`roundGains.js:63`/`:79`), clamp a 0 (`turn.js:66-68`), moneda (`turn.js:115`) | `turn.js:72,106,115,156,160` | Dinero ("CASH"). Puede ser fraccionario porque `betCombo = 0.5`. |
| `dadosVisibles` | `[]` (`:34`) | reparto (`game_root_loader.js:88`), robar (`hand_UI.js:85`), demonio (`box_logic.js:21-24`), imán (`:49-53,67-71`), lastBurn (`:105-117`), fichas jugadas o quemadas (`pieces_logic.js`) | demonio, imán, lastBurn y quemas | Ids de las fichas visibles de la mano. Se mantiene a mano en paralelo al DOM y puede desincronizarse (ver 7). |
| `dadosRestantes` | `7` (`:36`); `handReset` lo pone a 7 (`turn.js:8`) | lastBurn `--` (`box_logic.js:127`); robar `++` (`hand_UI.js:96`); fichas `--` | lastBurn (`box_logic.js:87`), `checkIfRoundWin` (`turn.js:27`), `pieces_logic.js:420,721` | Fichas en la mano. La mano termina en `<= 0`. |
| `turno` | `0` (`:64`) | lastBurn `= 1` (`box_logic.js:125`); **`= 1` tras cualquier clic en una ficha (`pieces_logic.js:851`)**; campana `= 0` (`hand_UI.js:39`) | `pieces_logic.js:83,206`, campana | `1` = turno del jugador. |
| `caraNecesaria` | `""` (`:53`). Tras 1000 ms la rata pone la primera ficha y vale su 2.ª cifra (`game_root_loader.js:130-166`). | ningún objeto la toca | fichas, IA | Cara que hay que igualar. Persiste entre manos. |
| `dadosJugados` | `0` (`:47`) | blanca `++` (`hand_UI.js:196`) | maquetación | Solo afecta a la maquetación. |
| `dadoInvisible`, `dadosInvisiblesRestantes` | `8`, `3` | robar (`hand_UI.js:90,97`), `handReset` (`turn.js:9,15`) | robar, borrado de ocultas (`turn.js:135-148`, `roundGains.js:142-155`) | Puntero a la siguiente ficha oculta (`dado8..dado10`) y cuántas quedan. |

---

## 2. La caja de objetos (`boxLogic`)

### 2.1 Cuándo aparece: `checkIfRoundWin` (`turn.js:26-185`)
Solo al **final de una mano** (`dadosRestantes <= 0`, `turn.js:27`), en este orden exacto:

1. `await gains()` (`turn.js:63`) suma `moneyOptained` a `playerHP` (`roundGains.js:63` o `:79`).
   - `gains()` **vuelve sin esperar** al clic en `nextStage` (solo registra el listener en `roundGains.js:100`).
2. Si `playerHP < 0`, pasa a 0 (`turn.js:66-68`). Si `playerHP <= 0`: `await lose()` y `return` (`:72-75`). **La moneda no salva de la derrota.**
3. Espera de unos 1700 ms (`:77`, `:82`). Después, `damageCombo = damageComboIA = 0` (`:88-89`).
4. **Moneda:** si `coinEarnings`, `playerHP += Math.floor(playerHP * 0.1)` (`:91-121`; fórmula en `:106` y `:115`). Añade unos 1700 ms de espera. Evento visual: hucha y `+N$`.
5. **Recarga del imán:** si `magnetic`, `magnetic = false` y `objectsLogic()` rearma el clic (`:123-132`). Añade 700 ms. Evento visual: imán apagado.
6. Se borran del DOM las fichas ocultas que no se robaron (`dado8..10` según `dadosInvisiblesRestantes`, `:135-148`).
7. `turnObject++` y `blankUsed = false` (`:150-151`).
8. Si `playerHP >= maxBet` (`:156`):
   - `apuestasGanadas++` (`:157`).
   - Si `apuestasGanadas >= apuestasParaGanar`: se guarda el récord si `leerDatos() < playerHP`, espera 2000 ms y `ipcRenderer.send('win')` (`:159-166`). **No hay caja.**
   - Si no:
     - se oculta `#objectContainer` (`:167-168`);
     - se quita `fixHandReset` de los `.objects` (`:170-174`);
     - `maxBet = maxBet * 50` (`:175`);
     - `await boxLogic()` (`:178`).
   - La mano siguiente empieza al elegir el objeto (2.4).
9. Si no se alcanza la apuesta: `fixHandReset()` (`:181`). `handReset` se ejecuta a +1600 ms.

**Consecuencias:**
- **Solo se compara una apuesta por mano**, aunque el dinero supere varias.
- La moneda se aplica **antes** de comparar, así que puede servir para alcanzar la apuesta.
- Secuencia de `maxBet`: 100, 5000 y 250000. La caja cae al alcanzar la 1.ª y la 2.ª apuesta, y la 3.ª da la victoria. **Hay como mucho `apuestasParaGanar - 1` = 2 cajas por partida.**
- **(Añadido) La 1.ª caja puede caer tras la primera mano.** `playerHP` empieza en 100 = `maxBet` y la comparación es `>=`. Basta con que `moneyOptained >= 0`, es decir, `damageCombo >= damageComboIA`.
- La partida empieza **sin objeto**. `objectsLogic` solo se llama desde `box_logic.js` y `turn.js:131`.

### 2.2 Secuencia de `boxLogic()` (`box_logic.js:143-587`)
1. Evento visual: la mano jugada se desplaza, la caja cae y suena. Espera de 1110+1000+300 = 2410 ms (`:146-167`). TTS "Pick an item..." (`:168`).
2. Se registra **un único** clic en `#objectBox` (`:169-208`, `{once:true}`). Al pulsarlo:
   - evento visual: la caja se abre y aparece el filtro (1200+500 ms);
   - **REGLA:** `selectedObjects = obtenerTresAleatorios(objetos)` (`:181`). Es una variable local de ese closure;
   - a cada uno de los 3 `<img class="objects">` (`game.html:111-113`, ids iniciales `object1..3`) se le asigna `object.id = selectedObjects[n]` (`:191-204`). **El `id` del elemento pasa a ser el id del objeto** y es lo que lee el `switch` de la elección. Evento visual: aparecen uno a uno cada 500 ms;
   - `objectBox.removeEventListener("click", () => {})` (`:206`) no hace nada.
3. **Justo después de registrar ese clic**, sin esperar a que se abra la caja, se **borra** `#objectContainer` y se crea otro `<img id="objectContainer" class="objectContainer">` vacío (`:211-232`).
   - El objeto anterior pierde sus listeners, incluido un imán, demonio o blanca sin usar.
   - Sus banderas pasivas (`coinEarnings`, `luck`, `mirrored`, `lustBurnSelected`) siguen activas hasta que el nuevo objeto ejecuta `objectsLogic`. Es inocuo, porque nadie las lee mientras tanto: no hay mano ni turno de la rata.
4. En cada `.objects` se registran (`:234-586`):
   - `mouseenter` y `mouseleave`: descripción (evento visual, textos en 2.5);
   - `click` → `fixHandReset`, `{once:true}` (`:295`). **La mano nueva arranca con el clic de elección;**
   - `click` → elección, función anónima con `{once:true}` (`:297-585`). Es un closure sobre **este** `objectContainer` (la variable local de `:224`).
   - Estos listeners se registran antes de abrir la caja. No se pueden pulsar porque `#objectsContainer` está oculto hasta `:179`.

### 2.3 Cuántos objetos ofrece y cómo se eligen
- `obtenerTresAleatorios(arr)` (`box_logic.js:137-140`): `[...arr].sort(() => Math.random() - 0.5).slice(0, 3)`.
- Ofrece **3 objetos distintos** de los 8. Ninguno se repite porque el catálogo no tiene duplicados.
- **Puede ofrecer el objeto que ya tienes**: el catálogo no se filtra.
- El barajado con `sort` y comparador aleatorio está **sesgado**. Modelo: Fisher-Yates con RNG inyectable y tomar 3.
- Elegir es **obligatorio**: no hay "saltar". Sin elección, la partida no avanza.

### 2.4 Qué pasa al elegir (`box_logic.js:297-585`)
Patrón común en luck, demon, coin, blank, lastBurn, mirror y magnetic:
1. Se ocultan los 3 `.objects`.
   - `selectedObjects = []` asigna una global implícita sin efecto.
   - En `luck` el bucle es `for (object of objects)` (`:302`). **No es una global:** reasigna la variable `object` del `for (let object ...)` de `:236` que envuelve el closure. Es inocuo.
2. **REGLA:** `objectContainer.classList.add(<clase>)` equipa el objeto. Clases: `luck`, `demon`, `coin`, `blank`, **`lastburn`** (minúsculas, `:449`), `mirror` y `magnetic`.
3. Evento visual: sprite, el filtro desaparece y la caja se destruye. Esperas de 400+200+100+1300 ms.
4. **REGLA:** `objectsLogic()` se ejecuta **unos 2000 ms después del clic** (`:325,360,395,430,465,502,537`).
5. Evento visual: la mano jugada vuelve a su sitio.

**Particularidades:**
- `lastBurn`: además, `lustBurnSelected = true` (`:473`). Es redundante con `objectsLogic`.
- **`tedTalk`** (`:546-580`): `objectsLogic()` se llama **de inmediato** (`:549`), antes de `classList.add("tedtalk")` (`:566`). Lee la clase `"objectContainer"` y cae en `default`. Aunque fuera después, `"tedtalk"` no tiene `case` y también caería en `default`.
- `default` (`:581-583`) no hace nada, aunque `fixHandReset` se dispara igualmente.

**Tiempos que hoy funcionan como regla:**
- `fixHandReset` → `handReset` a +1600 ms (`turn.js:21-24`). `handReset` espera 500 ms (`turn.js:7`):
  - pone `dadosRestantes=7`, `dadosInvisiblesRestantes=3`, `dadosVisibles=[]` y `dadoInvisible=8`;
  - **no** toca `blankFace`, `magnetic`, `caraNecesaria` ni `turno`;
  - llama a `randomizeHand`, que espera 1000 ms (`game_root_loader.js:42`) y **entonces** lee `mirrored` (`:44`), a unos +3100 ms del clic.
- `objectsLogic` se ejecuta a +2000 ms, así que el efecto ya está activo al repartir.
- Modelo: **equipar y aplicar las banderas de forma atómica al elegir, antes de repartir.**

### 2.5 Textos de descripción (datos para la interfaz, `box_logic.js:242-286`)
| id | Texto mostrado |
|---|---|
| `luck` | "You are lucky! (Pasive)" |
| `demon` | "Six steps ahead. (Active)" |
| `coin` | "STONKS! (Pasive)" |
| `blank` | "You thought we havent white pieces huh. (Active)" |
| `lastBurn` | "Burn the lust idiot. (Pasive)" |
| `mirror` | "The reflections are gone... (Pasive)" |
| `magnetic` | "Change the polarity. (Active)" |
| `tedTalk` | "A very strange piece... (Pasive)" |

---

## 3. `objectsLogic()` (`hand_UI.js:111-257`)
- Lee el objeto: `objectContainer.className.split(' ').pop()` (`:117`).
- Es `async`, pero su cuerpo es síncrono.
- Los listeners se añaden con `{once:true}` sobre el `#objectContainer` **actual**.

| `case` | Banderas | Listener |
|---|---|---|
| `mirror` (`:122-146`) | `mirrored=true`; `coinEarnings`, `lustBurnSelected` y `luck` a `false` | `mouseenter`: solo evento visual (el espejo se rompe) |
| `demon` (`:147-157`) | `coin`, `lust`, `luck` y `mirrored` a `false` | `click` → `demonLogic()`, sin `await` |
| `blank` (`:158-201`) | `coin`, `lust`, `luck` y `mirrored` a `false` | `click` → lógica de la blanca (`:163-200`) |
| `lastburn` (`:202-207`) | `lustBurnSelected=true`; `coin`, `luck` y `mirrored` a `false` | — |
| `coin` (`:208-213`) | `coinEarnings=true`; `lust`, `luck` y `mirrored` a `false` | — |
| `luck` (`:214-228`) | `luck=true`; `coin`, `lust` y `mirrored` a `false` | `mouseenter`: solo evento visual |
| `magnetic` (`:229-248`) | `coin`, `lust`, `luck` y `mirrored` a `false` (Fase 1) | `click` → imán (`:234-247`) |
| `default` (`:249-254`): `tedtalk`, sin objeto | `coin`, `lust`, `luck` y `mirrored` a `false` | — |

Ningún caso toca `magnetic`, `blankUsed` ni `blankFace`. `isHovered` (`:119`) es solo presentación.

---

## 4. Ficha por objeto

### 4.1 `luck` (Suerte): pasivo
**Efecto:** `luck = true`. En `turnoIA` (`ia.js:32-67`), `p = Math.floor(Math.random()*100)` (de 0 a 99) y la rata juega `fichasIAJugar` fichas:

| Fichas | Sin suerte (`ia.js:37-51`) | Con suerte (`ia.js:53-66`) |
|---|---|---|
| 1 | p ≤ 50 (51 %) | p ≤ 70 (71 %) |
| 2 | 51–70 (20 %) | 71–80 (10 %) |
| 3 | 71–80 (10 %) | 81–90 (10 %) |
| 4 | 81–90 (10 %) | 91–95 (5 %) |
| 5 | 91–99 (9 %) | 96–99 (4 %) |
| Esperanza | 2,06 | 1,61 |

- **Cada ficha de la rata suma a `damageComboIA`** (`ia.js:112` y siguientes). Menos fichas significa más `moneyOptained`.
- **(Añadido) Solo actúa cuando el jugador toca la campana.** `turnoIA` solo se llama desde `#passB` (`hand_UI.js:47`). La primera ficha de la partida (`game_root_loader.js:130`) no pasa por la tabla.
- **Duración:** en todas las manos mientras siga equipado. No tiene usos.
- **Interacciones:** cualquier objeto nuevo la anula.

### 4.2 `coin` (Moneda): pasivo
- **Efecto:** al final de **cada** mano, después de `gains`, del redondeo a 0 y de la comprobación de derrota, `playerHP += Math.floor(playerHP * 0.1)` (`turn.js:106,115`).
- **(Añadido)** Si `playerHP < 10`, suma 0. Con `playerHP` fraccionario, el resultado conserva la fracción. Ejemplo: 100.5 → 110.5.
- **Orden:** antes de la recarga del imán y antes de comparar con `maxBet`.
- **Duración:** permanente mientras siga equipado.
- **Interacciones:** cualquier objeto nuevo lo anula.

### 4.3 `mirror` (Espejo): pasivo
- **Efecto:** `mirrored = true`. En cada reparto (`game_root_loader.js:44`), `dados = dadosBase.filter(d => !(d.length === 2 && d[0] === d[1]))`.
  - Quita `11, 22, 33, 44, 55, 66`.
  - `00e` y `00c` se quedan porque tienen 3 caracteres.
  - La bolsa pasa de 41 a 35 fichas. `dadosBase` contiene `00c` dos veces (`global_variables.js:13-14`).
- Luego se baraja con Fisher-Yates y se toman 10: 7 visibles (`dado1..7`) y 3 ocultas para robar (`dado8..10`).
- **Duración:** desde la mano siguiente a la elección y en todas las demás, mientras siga equipado.
- **Interacciones:**
  - Cualquier objeto nuevo lo anula, también el imán desde la Fase 1.
  - No afecta a la rata, que se inventa las fichas.
  - No puede coexistir con el demonio.

### 4.4 `lastBurn` (clase `lastburn`): pasivo
**Efecto:** `lustBurnSelected = true`.

**Disparo:** `lustBurnLogic()` (`box_logic.js:86-131`) se llama en dos sitios:
- (a) Al final de **cada** clic sobre una ficha de la mano (`pieces_logic.js:853-855`):
  - da igual que sea válido, inválido o con `turno == 0`;
  - el handler tiene debounce de 160 ms (`pieces_logic.js:32-38,67`);
  - se ejecuta después de toda la colocación y después de `checkIfRoundWin()` (`:849`).
- (b) Dentro de la ficha de fuego `f`, tras `await burn()` (`pieces_logic.js:420-426`), solo si `dadosRestantes >= 1 && dadosVisibles.length >= 1` se cumplía **antes** de quemar.

**REGLA:** si `dadosRestantes == 1` en el momento de la llamada (comprobación síncrona):
1. espera 1500+700+100 = 2300 ms (evento visual: fuego);
2. baraja `dadosVisibles` en su sitio con Fisher-Yates y quema `dadosVisibles[0]`: lo quita de la lista y borra el primer elemento de `#contenedor` con esa clase;
3. `turno = 1`, `dadosRestantes--`, `checkIfRoundWin()` y `contenedor.style.pointerEvents="auto"`;
4. la ficha quemada **no** puntúa (no llama a `comboLogic`). `dadosMano` no cambia (solo afecta a la maquetación). No toca `caraNecesaria` ni `blankFace`.

**Efecto práctico:**
- Al quedarte con una ficha, unos 2,3 s después se quema y la mano termina sin jugarla.
- Si en esos 2,3 s robas, se quema **una de las dos** al azar y la mano sigue con 1. Cualquier clic posterior vuelve a disparar la quema.

**Combinaciones (corregido):**
- **TNT `e`** (`pieces_logic.js:691,721-745`). Tras jugarla queda `R = dadosRestantes`. El bucle `for (i=0; i < dadosRestantes-1; i++)` decrementa `dadosRestantes` dentro, así que quema `floor(R/2)` fichas y deja `ceil(R/2)`. Ejemplos: 5 → 3, 4 → 2, 3 → 2, 2 → 1. **Solo con R ≤ 2 deja 1 ficha** y dispara lastBurn. El comentario dice "todas menos 1", y eso es un bug de fichas (ver 7).
- **Fuego `f` que deja 1 ficha** tras su quema: lastBurn se lanza dos veces (ver 7.7).

**Usos:** ilimitados mientras siga equipado. **Interacciones:** cualquier objeto nuevo lo anula.

### 4.5 `magnetic` (Imán): activo, una vez por mano
- **Uso:** clic en `#objectContainer` (`hand_UI.js:234-247`, `{once}`). Si `magnetic == false`: `magnetic = true`, espera 520 ms y `magneticLogic()` sin `await`.
- **`magneticLogic()`** (`box_logic.js:33-84`) recorre los `<img class="dado">` con `style.display != "none"`:
  - quedan fuera las 3 ocultas no robadas y las de la mesa (clase `dadoJugado`);
  - toma la **última** clase como id;
  - si el id tiene 3 o más caracteres y el 3.º es `n` → `XYp`; si es `p` → `XYn`;
  - actualiza `dadosVisibles[indexOf(id)]` de inmediato y el DOM (`className = "dado XYp|XYn"`) 250 ms después, ficha a ficha;
  - las demás fichas (`t`, `f`, `e`, `c` y normales) no cambian.
- **Qué significa en las reglas:**
  - `n` es jugable si `parseInt(caraNecesaria) % 2 != 0` (`pieces_logic.js:487`) y `p` si `% 2 == 0` (`:560`). En ambos casos, `caraNecesaria = cifra2`. El imán invierte esa condición en las fichas de la mano.
  - Con `caraNecesaria = ""` o `NaN`, `NaN % 2 != 0` es `true`: las `n` son jugables y las `p` no.
- **Clases reales (corregido):**
  - Desde la Fase 1 ninguna ficha recibe `x2`.
  - La última clase solo deja de ser el id en estos casos:
    - durante los primeros 100 ms tras el reparto (`dadoApear`, `game_root_loader.js:70-75`);
    - 500 ms tras un clic inválido (`vibrar`);
    - durante la animación de la TNT (`vibrate-effect` en todo `#contenedor img`, `pieces_logic.js:712-759`).
  - En esos momentos el imán se salta la ficha.
- **Persistencia:** las fichas convertidas siguen así el resto de la mano (la mano siguiente se reparte de cero). Las robadas después conservan su polaridad.
- **Recarga:**
  - Al final de la mano, si `magnetic`, se pone `false` y `objectsLogic()` rearma el clic (`turn.js:123-132`).
  - Si no se usó, el listener `{once}` sigue armado de una mano a otra.
  - Resultado: **como máximo un uso por mano**.
- **(Añadido) Uso tardío:** si se pulsa después del paso 5 de `checkIfRoundWin` (pantalla de resultados), `magnetic` queda `true` sin efecto útil. La mano siguiente no lo puede usar, porque el listener ya se consumió y `magnetic` es `true` hasta el final de esa mano. Depende de que el overlay deje pulsarlo.
- **No comprueba el turno.**
- **Interacciones:**
  - Al elegirlo se anulan los pasivos (Fase 1).
  - `magnetic` siempre vale `false` al elegir un objeto nuevo, porque se reinicia en el mismo `checkIfRoundWin`, antes de la caja.

### 4.6 `demon` (Demonio): activo, un solo uso
- **Uso:** clic en `#objectContainer` (`hand_UI.js:148-152`, `{once}`) → `demonLogic()` (`box_logic.js:11-30`).
- **REGLA:**
  - el contenedor se oculta (`display:none`);
  - cada `<img class="dado">` visible pasa a **`66`**: `dadosVisibles[indexOf(classList[1])] = "66"` (si se encuentra) y `className = "dado 66"`, con 350 ms entre fichas;
  - afecta a todos los tipos (`t`, `f`, `n`, `p`, `e`, `c` y normales), porque `classList[1]` es siempre el id;
  - las 3 ocultas no robadas no cambian;
  - no toca `caraNecesaria`, `dadosRestantes` ni `turno`.
- **Efecto práctico:**
  - Toda la mano son dobles seis, que se juegan por la rama normal.
  - Solo se puede jugar si `caraNecesaria == 6` (comparación laxa `"6" == 6`) o si hay `blankFace`.
  - Tras jugar un `66`, `caraNecesaria = 6` y se encadena toda la mano.
- **(Añadido) Salidas si `caraNecesaria != 6`:**
  - robar (las ocultas no cambiaron);
  - un `blankFace` que siga pegado de una blanca anterior (ver 4.7);
  - tocar la campana: la rata deja `caraNecesaria` igual a la 2.ª cara de su última ficha, más o menos aleatoria entre 1 y 6 (`ia.js:83-667`), y se pierde el bonus x3 (`roundGains.js:50`).
- **Recarga:** ninguna. El listener se consume y el contenedor queda oculto hasta la siguiente caja.
- **No comprueba el turno ni tiene bandera de uso.**
- **Interacciones:** al elegirlo se anulan los pasivos.

### 4.7 `blank` (Ficha blanca): activo, un solo uso por objeto obtenido
- **Uso:** clic en `#objectContainer` (`hand_UI.js:163-200`, `{once}`). Si `blankUsed == false`:
  - `blankUsed = true` y el contenedor se **oculta**;
  - `contenedor.pointerEvents = "none"`;
  - se añade a la mesa una imagen `dadoJugado blank`;
  - 200 ms después: `dadosJugados++` (maquetación), **REGLA `blankFace = true`** y `contenedor.pointerEvents = "auto"`.
  - No llama a `comboLogic`. No cambia `caraNecesaria`, `turno`, `dadosRestantes` ni `dadosVisibles`. La rata no la "ve".
- **Efecto de `blankFace`** en la siguiente ficha que coloque el jugador:
  - Normal: entra siempre por la 1.ª rama, `caraNecesaria = cifra2` (`pieces_logic.js:90-92`), y `blankFace=false` (`:133`).
  - `t`: 1.ª rama, `caraNecesaria = cifra1` (`:216-218`). **No** reinicia `blankFace`.
  - `n` y `p`: siempre jugables, `caraNecesaria = cifra2` (`:487-489`, `:560-561`). **No** reinician `blankFace`.
  - `f`, `e` y `c`: no consultan ni reinician `blankFace`.
- **Recarga (corregido):**
  - `blankUsed=false` se pone al final de cada mano (`turn.js:151` y, con un clic en `nextStage`, `roundGains.js:158`).
  - El listener `{once}` **no se rearma** y el contenedor sigue oculto. **En la práctica es de un solo uso por objeto obtenido.**
  - `blankUsed` nunca vale `true` en el flujo normal: si vuelves a obtener la blanca, ya se reinició antes de la caja. Solo bloquea el 2.º listener duplicado de 7.3.
- **Interacciones:**
  - `blankFace` **sobrevive** al cambio de objeto y entre manos (`handReset` no lo toca) hasta que se juegue una ficha normal.
  - No comprueba el turno, y al terminar pone `pointerEvents="auto"` aunque sea el turno de la rata (ver 7.9).

### 4.8 `tedTalk` (clase `tedtalk`): sin efecto
- `objectsLogic` cae en `default`: anula `coin`, `lust`, `luck` y `mirrored`.
- **Es un objeto trampa:** te quita el pasivo que tenías.
- La descripción sugiere una ficha. Decisión pendiente en `ROADMAP_3D.md`.

### 4.9 Cuántos objetos a la vez
- **Uno.** Elegir **sustituye** al anterior: su `<img>` se borra con sus listeners y el nuevo `objectsLogic` reescribe los 4 pasivos.
- **Qué puede quedar del anterior:**
  - `blankFace`, si se usó la blanca y aún no se ha jugado una ficha normal;
  - `blankUsed` y `magnetic` no, porque se reinician antes de la caja.
- **Pasivos** (aplican banderas al equiparse): `luck`, `coin`, `mirror`, `lastBurn` y `tedTalk` (nulo).
- **Activos** (clic en el objeto): `magnetic` (uno por mano), `demon` (un solo uso) y `blank` (un solo uso).
- `turnObject` no se lee nunca.

---

## 5. `cardsLogic` (`mechanics/cards_logic.js:7-40`)
- **No se usa.** La única llamada está comentada (`roundGains.js:116`). Se carga en `game.html:211`.
- **Contenido:** solo presentación.
  - Desplaza la mano jugada, espera 700 ms, TTS "Pick a card fool.", espera 700 ms.
  - Muestra `#cardsContainer` y las 3 `.card` (`game.html:128-130`) cada 500 ms.
- No registra clics ni efectos. La vuelta de la mano está comentada (`:34-39`).
- **No hay reglas que portar.** Como mucho, un evento `cardsOffered` vacío.

---

## 6. Otras partes relacionadas
- **Robar** (`#taptap`, doble clic, `hand_UI.js:69-104`). Si `dadoInvisible <= 10`, tras 1000 ms:
  - revela `dado{dadoInvisible}` y hace `dadosVisibles.push(última clase)`;
  - `dadoInvisible++`, `fichasContadas--`, `dadosRestantes++`, `dadosInvisiblesRestantes--`;
  - **no comprueba el turno**.
  - Las fichas robadas después del imán o del demonio no cambian. Robar con una quema de lastBurn pendiente cambia qué ficha se quema y deja la mano en 1.
- **Campana** (`#passB`, `hand_UI.js:31-52`). Si `turno==1`: `bellTouched=true`, `turno=0`, `comboNumber=0` y, tras unos 1000 ms, `turnoIA()`.
  - Es el **único** disparador del turno de la rata, y por tanto de la suerte.
  - `turnoIA` termina con `turno=1` y `lose()` (`ia.js:702-705`).
- **(Añadido) `turno = 1` tras cualquier clic en una ficha** (`pieces_logic.js:851`), incluso si `turno` era 0. Normalmente lo impide `contenedor.pointerEvents="none"` durante el turno de la rata (`ia.js:30`). La blanca (`hand_UI.js:198`) y lastBurn (`box_logic.js:129`) lo ponen a `"auto"` (ver 7.9).

---

## 7. Ambigüedades y bugs restantes (con recomendación orientada al jugador)

1. **La blanca y el demonio no se recargan.**
   - `blankUsed` se reinicia, pero el listener no se rearma y el contenedor queda oculto (`hand_UI.js:176`, `box_logic.js:14`).
   - Recomendación:
     - blanca: **1 uso por mano**, que es lo que dice el comentario de `hand_UI.js:174`;
     - demonio: 1 uso por objeto (es muy fuerte) o 1 por mano. Por el jugador, 1 por mano en ambos.
2. **`blankFace` se queda pegado.**
   - Solo lo reinician las fichas normales (`pieces_logic.js:133,184`). Con `t`, `n` o `p` sigue activo.
   - Tampoco se reinicia entre manos ni al cambiar de objeto.
   - Recomendación: que lo consuma **cualquier** ficha que coloque el jugador y que se reinicie al empezar cada mano.
3. **Los handlers de elección se acumulan (corregido).**
   - Cada `boxLogic` añade un handler anónimo `{once}` a los 3 `.objects` persistentes. `turn.js:172-174` solo quita `fixHandReset`.
   - En la caja n.º 2, los 2 elementos que no se pulsaron en la n.º 1 conservan el handler viejo. Al pulsar uno se ejecutan los dos, con el mismo `this.id`.
   - El handler viejo añade la clase a un `#objectContainer` **ya desconectado del DOM** (su closure de `:224`). Lo único que duplica es `objectsLogic()` sobre el contenedor nuevo, que registra dos listeners:
     - imán y blanca: el 2.º no hace nada (`magnetic` o `blankUsed` ya son `true`) y se consume;
     - demonio: se ejecuta `demonLogic` dos veces a la vez, lo que es idempotente (todo acaba en `66`);
     - espejo y suerte: solo animaciones dobles.
   - Modelo: acción única `pickItem(index)`, válida solo con una caja abierta.
4. **Se ofrece el objeto que ya tienes.** Recomendación: excluir el equipado de la oferta.
5. **El barajado está sesgado** (`box_logic.js:138`). Recomendación: Fisher-Yates con RNG inyectable.
6. **tedTalk no tiene efecto y te quita el pasivo.** Recomendación: quitarlo del catálogo hasta que tenga diseño, o darle un efecto.
7. **lastBurn se dispara dos veces con el fuego.**
   - `pieces_logic.js:424` y `:854` se ejecutan seguidas, ambas con `dadosRestantes == 1`.
   - La 1.ª quema y deja 0. La 2.ª encuentra `dadosVisibles` vacío: `getElementsByClassName("")` y `TypeError` en `box_logic.js:123`, antes de `dadosRestantes--`. No hay doble decremento.
   - **Pasa lo mismo** si:
     - el jugador hace varios clics separados más de 160 ms con 1 ficha;
     - juega la última ficha de forma válida durante los 2,3 s de espera.
   - Recomendación: una única comprobación síncrona después de cada cambio de `dadosRestantes` del jugador.
8. **lastBurn se lanza en la cola de cualquier clic y con espera.**
   - Durante los 2,3 s el jugador puede tocar la campana. La quema pone entonces `turno=1` y llama a `checkIfRoundWin()` **en mitad del turno de la rata**.
   - Si roba, se quema una de dos al azar y la mano sigue.
   - Recomendación: quemar en el instante en que la mano pasa a 1 ficha, sin espera lógica. La animación va en la cola de eventos.
9. **Los objetos activos no comprueban el turno y reabren la mano.**
   - Imán, demonio y blanca se pueden usar en el turno de la rata o durante animaciones.
   - La blanca (y la quema de lastBurn) ponen `contenedor.pointerEvents="auto"`. Con `pieces_logic.js:851` (`turno=1` tras cualquier clic), un clic sin efecto en una ficha durante el turno de la rata devuelve el turno al jugador, y el siguiente clic juega en mitad del turno de la rata.
   - Recomendación: `useItem` solo con `turno==1`, la mano activa y sin animación lógica en curso.
10. **El imán y el demonio dependen de las clases del DOM.**
    - El imán lee la **última** clase (`box_logic.js:39`) y se salta fichas con `dadoApear`, `vibrar` o `vibrate-effect`.
    - Si `indexOf` falla, se cambia el DOM pero no `dadosVisibles` (`:55`, `:72`).
    - Modelo: fichas `{id, value, type}`. El imán solo cambia `type` n↔p; el demonio cambia `value` a 6|6 y `type` a normal.
11. **Los cambios del imán y del demonio no son atómicos.**
    - Hay 250 o 350 ms por ficha, y la mano se puede jugar a medio convertir.
    - El imán actualiza `dadosVisibles` 250 ms antes que el DOM. Si en ese hueco se juega la ficha, el clic busca el id viejo (`indexOf` falla) y queda en `dadosVisibles` un id fantasma.
    - Ese fantasma hace fallar luego una quema de fuego, TNT o lastBurn (`TypeError` al no encontrar el elemento).
    - Modelo: aplicar de golpe.
12. **Los efectos del objeto elegido dependen de una carrera de tiempos.**
    - `objectsLogic` se ejecuta a unos +2000 ms y el reparto lee `mirrored` a unos +3100 ms. Hoy funciona por margen.
    - Modelo: aplicar al elegir, antes del reparto.
13. **`gains()` no espera a `nextStage` y su handler duplica el final de mano.**
    - `roundGains.js:142-158` repite el borrado de `dado8..10` y `blankUsed=false`.
    - **(Añadido, grave)** Si el jugador pulsa `nextStage` rápido, su borrado (clic +1000 ms) va antes que el de `turn.js:135-148`. Pasa con un clic en menos de unos 700 ms tras aparecer el botón, unos 2400 ms con moneda y 700 ms más con la recarga del imán.
      - Entonces `document.getElementById('dado8')` es `null` y `turn.js:138` lanza un `TypeError`.
      - **`checkIfRoundWin` aborta:** no hay comprobación de apuesta, ni caja, ni `fixHandReset`, y la **partida se bloquea**.
      - Solo pasa si quedan ocultas sin robar.
    - Si lo pulsa tarde (tras `handReset`, con `dadosInvisiblesRestantes=3`), borra las ocultas de la mano **nueva** y robar falla.
    - La caja puede caer con la pantalla de resultados abierta.
    - Recomendación: un solo `endHand()` en el modelo y la caja después de confirmar los resultados.
14. **(Añadido, grave) Doble `checkIfRoundWin` con el fuego.**
    - Si el fuego `f` deja 1 ficha y la quema la deja en 0, `burn()` llama a `checkIfRoundWin()` (`pieces_logic.js:471`) y la cola del clic lo vuelve a llamar (`:849`). No hay protección contra la reentrada.
    - Las dos ejecuciones corren a la vez:
      - `gains()` dos veces, con el doble de `moneyOptained`;
      - moneda dos veces;
      - `apuestasGanadas++` dos veces, que puede dar **dos cajas simultáneas** o una victoria adelantada;
      - o `fixHandReset` dos veces, con doble reparto.
    - Es un bug del área de fichas y rondas, pero rompe la cadencia de las cajas.
    - Modelo: `endHand()` idempotente y llamado una sola vez.
15. **TNT no deja 1 ficha.**
    - El bucle de `pieces_logic.js:721` compara con `dadosRestantes`, que decrece dentro del bucle. Quema `floor(R/2)` en vez de `R-1`.
    - Afecta a cuándo se dispara lastBurn.
    - Recomendación: fijar el número de quemas antes del bucle (`R-1`), que es lo que dice el comentario.
16. **Variables muertas y globales implícitas.**
    - `turnObject` no se lee nunca.
    - Globales implícitas: `selectedObjects` en los `case` (`box_logic.js:307` y siguientes), `index` (`box_logic.js:114`) y `object` (`turn.js:172`).
    - `infoBoxObjects` (`box_logic.js:290`) y `objectsContainer` (`:324`) se resuelven por acceso con nombre del `id` en `window`.
    - `objectBox.removeEventListener("click", () => {})` (`:206`) no hace nada.
17. **Distintas mayúsculas y nombres.**
    - Catálogo `lastBurn` frente a clase `lastburn` (`box_logic.js:449`, `hand_UI.js:202`).
    - Catálogo `tedTalk` frente a clase `tedtalk`.
    - `lustBurnSelected` y `lustBurnLogic` dicen "lust" en vez de "last".
    - Modelo: un id único por objeto.
18. **Decisión de la Fase 1, ya aplicada:** el imán anula los pasivos anteriores. Con un solo objeto a la vez no hay acumulación.
19. **Equilibrado del demonio.**
    - Convertir toda la mano en `66` te bloquea si `caraNecesaria != 6`. Las salidas están en 4.6, y la campana cuesta el bonus x3.
    - Recomendación para el jugador: que al usarlo también ponga `caraNecesaria = 6`, o que solo convierta las fichas normales.
20. **Elección de la ficha quemada.**
    - `lustBurnLogic`, `burn()` y la TNT barajan todo `dadosVisibles` en su sitio para elegir una. Equivale a una elección uniforme, pero **reordena** `dadosVisibles`.
    - Borran el **primer** elemento de `#contenedor` con esa clase. Si hay un duplicado oculto (dos `00c`, o un `66` oculto tras el demonio), es la visible solo porque `dado1..7` va antes en el DOM.
    - Modelo: índice aleatorio sobre `hand[]`, sin reordenar.
21. **La moneda no hace nada por debajo de 10 $** (`Math.floor`). Por el jugador: redondear hacia arriba o fijar un mínimo de +1.
22. **La primera apuesta se cumple de salida** (`playerHP = maxBet = 100`, comparación `>=`). La primera caja es casi gratis tras la primera mano. Hay que decidir si es intencionado o si `maxBet` debería empezar por encima de 100.
