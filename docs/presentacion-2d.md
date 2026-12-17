# Presentación del 2D viejo (referencia para view/dom/)

Extraído del código de mechanics/ y scene_scripts/ antes de la Fase 3. Las líneas citadas son de ese código.

# ÁREA escena

# Informe de presentación: estructura de la escena y arranque

Raíz: `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino`. No he editado ningún archivo. Las referencias de línea son de los archivos actuales.

---

## 1. Flujo de escenas e IPC (`main.js`)

- **Ventana** (`main.js:4-15`): 1920x1080, `fullscreen:true`, `frame:false`, `nodeIntegration:true`, `contextIsolation:false`. Carga `scenes/main_menu.html` (`main.js:16`).
- **Mensajes de main a la página:**
  - `screen-resolution {width,height}`: se envía en cada `did-finish-load`, con el tamaño de `screen.getPrimaryDisplay().size` (`main.js:27-32`). Llega también al cargar `game.html`.
  - `window-resized {width,height}`: se envía en `resize`, con `mainWindow.getSize()` (`main.js:35-38`).
  - `trigger-pause`: sale de un **`globalShortcut` Escape** (`main.js:52-56`). Es un atajo de todo el sistema, así que salta aunque la ventana no tenga el foco. En el menú principal nadie lo escucha.
- **Mensajes de la página a main:**
  - `win` carga `scenes/win.html` (`main.js:41-43`).
  - `lose` carga `scenes/lose.html` (`main.js:46-48`).
  - `close-app` llama a `app.quit()` (`main.js:59-61`).
- **Menú principal → juego:** `scene_scripts/main_menu.js:19-21` hace `window.location.href='../scenes/game.html'` (botón `#playButton` "START"). El menú pone `atmos` a volumen 0.1 en bucle (`main_menu.js:4-8`). Si no hay `localStorage.data`, lo inicializa a 0 (`main_menu.js:33-35`). Muestra `BEST SCORE ${leerDatos()}` en `#score` (`main_menu.js:37`). El HTML inicial de `#score` es "SCORE 0" (`scenes/main_menu.html:57`).
- **win.html / lose.html** (7 líneas cada uno): sin `<html>`/`<head>`, sin CRT, con `../CSS/main_menu.css`.
  - Texto `<h1 class="logo">`: "Has ganado!" o "Has perdido...".
  - Un `<a class="button" href="main_menu.html">MENU</a>` (`scenes/win.html:3-5`, `scenes/lose.html:3-5`).

---

## 2. Estructura de `scenes/game.html`

- **CSP** `default-src 'self'; script-src 'self'` (`game.html:10`): **no se permite script inline**. La vista nueva debe ir en archivos `.js`.
- **Elementos fuera de `<body>`:** `<div class="crt">` (`:16`) y un `<svg>` con `filter#wave` (`:18-26`). El parser los mete al principio del body.
  - El svg tiene `display:none` (`CSS/game_scene.css:8-10`).
  - `#wave` (feTurbulence con `baseFrequency=0`) **no hace nada**. En `body`, `filter:url(#wave)` queda pisado por `filter:saturate(1.5)` en la línea siguiente (`css:91-92`), y ningún JS anima `turbulence`.
  - **Sí hay que conservar** el CRT y la saturación 1.5 del body.
- **Layout del body** (`css:78-102`): `display:flex; justify-content:center; align-items:flex-end; background:black; overflow:hidden; cursor:none; image-rendering:pixelated; font-family:'PixelFont'` (`fonts/Sonic_Advanced_2.ttf`, `css:1-6`) y `user-select/user-drag: none`.
  - **Clave:** casi todo es `position:absolute` **sin top/left**. Su posición estática es "centrado abajo" por el flex, y se colocan con `margin-bottom`/`margin-left`.
  - Con el elemento centrado, cambiar `margin-left` en Δ lo mueve Δ/2. Esto importa para la mesa (ver §5).
  - En el flujo normal, abajo y centrados en orden DOM, solo quedan `#vidaJugador`, `#contenedor` (la mano) y `#contadorFichas`. `#testJson` es un h1 vacío.

### Elementos en orden DOM (`game.html`)

| Línea | Elemento | Notas / estado inicial |
|---|---|---|
| 31-88 | 55 `<audio>` | Tabla en §9 |
| 92 | `img#cursor.cursor` src `../sprites/UI/cursors/Cursor.png` | Cursor propio, z 1000, 32x32, `pointer-events:none` (`css:127-137`) |
| 96 | `h1#testJson.testJson` | Vacío y sin uso: su CSS está comentado (`css:753-764`) y el JS también (`player_data_Script.js:10-13`). Eliminar. |
| 100-104 | `div#pauseMenu.pauseMenu` > `h1.PAUSE` "PAUSE", `button#settingsButton` "SETTINGS", `button#exitButton` "EXIT" | Ver §8 |
| 108 | `img#objectBox.objectsBox` src="" | Caja (área de objetos), z 1, 1920x1080, `display:none` |
| 110-114 | `div#objectsContainer` > `img#object1..3.objects` | src iniciales de relleno (`dado66.png`, `dado00c.gif`, `dado00e.gif`); z 4, `scale:300%`, `top:30vh` |
| 118 | `div#enemyText.enemyText` | Diálogo de la rata (§7) |
| 119 | `img#ratSiluete` src `../sprites/rat/rat_siluete.gif` | **Nunca se muestra** (`display:none`, `css:806-815`; ningún JS la toca) |
| 123 | `img#objectContainer.objectContainer` | Objeto equipado; z 4, `top:35vh`, `margin-left:60vw`, `scale:200%`, `fadeIn 1.5s` |
| 127-131 | `div#cardsContainer` > `img#card1..3.card` (`../sprites/cards/carta.png`) | **Código muerto**: `cardsLogic` solo se llama desde una línea comentada (`roundGains.js:116`) |
| 135 | `div#blackScreen.blackScreen` | Cortina negra z 5, 100vw x 100vh. Se oculta al terminar el reescalado (§3) |
| 139 | `div#filterScreen.filterScreen` | Oscurecido z 1 (pantalla de ganancias y caja); `subirOpacidad 0.5s` de rgba(0,0,0,0) a 0.842 |
| 143 | `div#vignetteScreen.vignetteScreen` | z 101; `radial-gradient(circle, transparent 20%, rgba(0,0,0,.7) 70%)`; empieza con `opacity:0` y la sube el combo |
| 147 | `div#negativeScreen.negativeScreen` | z 100; `backdrop-filter:invert(1)`; `expandCircle 3s` (clip-path círculo de 0% a 150%) |
| 151-157 | `div#gainsContainer.roundGainsContainer` > `h3#scoreContainer.scoreText`, `h3#bonusContainer.bonusText`, `h3#finalScoreContainer.fScoreText`, `h3#nextStageContainer.damageText`, `button#nextStage` "NEXT" | Pantalla de fin de mano (otra área) |
| 161 | `img#background.background` src `../sprites/UI/backgrounds/tapete.png` | z -1, 1920x1080, aspect 16/9 |
| 164 | `div#taptap.taptapC` | Capa de 100vw x 100vh; su doble clic roba ficha |
| 167 | `div#ratHp.rathp` "BET 100$" | Apuesta; arriba a la derecha (`margin-bottom:900px; margin-left:1600px`) |
| 170 | `div#combo.contadorCombo` | Combo del jugador (fondo azul rgba(86,111,255,.555)) |
| 173 | `div#manoJugada` | Mesa (cadena horizontal) |
| 176 | `div#comboIA.contadorComboIA` | Combo de la rata (fondo rgba(162,35,77,.555)) |
| 179-180 | `div#hpLoss.hpLoss`, `div#hpGain.hpGain` | Pérdida y ganancia flotantes. `hpGain` solo lo usa la moneda (`turn.js:~106`) |
| 181 | `div#vidaJugador.vidaJugador` "CASH 100$" | Dinero; color rgb(235,229,171), 3rem, animación `bounce 0.5s infinite` |
| 184 | `div#infoBox.infobox` | Tooltip de fichas (§6) |
| 187 | `div#infoBoxObjects.infoboxObjects` | Tooltip de objetos (otra área) |
| 190 | `div#contenedor` | Mano: grid `repeat(10,1fr)`, 1000x100, gap/padding 10, `drop-shadow(10px 15px 10px rgba(0,0,0,.397))`, `transition: filter .1s` |
| 193 | `h1#contadorFichas.fichasRestantes` "3/3" | 2rem, blanco, sombra 2px |
| 196 | `img#passB.passB` src `../sprites/UI/buttons/timbre.png` | Campana para pasar; al pulsar cambia a `timbre.gif` (`hand_UI.js:42-46`) |
| 200-216 | 17 `<script>` | Orden: `global_variables`, `screen_resolution`, `ia`, `game_root_loader`, `pieces_logic`, `combo_logic`, `hand_UI`, `lose`, `turn`, `roundGains`, `box_logic`, `cards_logic`, `settings`, `player_data_Script`, `TTS`, `IA_response`, `start` |

### Mapa de z-index

background -1 · filterScreen 1 · objectBox 1 · gainsContainer 2 · pauseMenu 3 · objectContainer 4 · objectsContainer 4 · cardsContainer 4 · blackScreen 5 · ratSiluete 5 · enemyText 6 · infoBoxObjects 9 · CRT (::before/::after) 10 · negativeScreen 100 · vignetteScreen 101 · cursor 1000.

### Efecto CRT (`css:12-75`)

- `.crt::before`: fijo a pantalla completa. Scanlines `linear-gradient(rgba(18,16,16,0) 50%, rgba(0,0,0,.144) 50%)` con `background-size 100% 5px`, más franjas RGB `linear-gradient(90deg, rgba(255,0,0,.06), rgba(0,255,0,.02), rgba(0,0,255,.06))` de `2px 100%`.
- `.crt::after`: velo `rgba(18,16,16,.1)` con `animation: flicker 0.1s infinite` (opacidades 0.10-0.35).
- Ambos con `pointer-events:none` y z 10.

---

## 3. `screen_resolution.js`: qué reescala y qué debe hacer la vista nueva

**Disparo:** al recibir `screen-resolution` (`:113-118`) o `window-resized` (`:123-128`) se llama a `screen(x,y)`. Esta espera **500 ms** (`:6`) y escala con `k = screenX/1920`. Casi todo usa **screenX, incluso para alturas y `top`**.

**Estilos inline que aplica:**

| Elemento | Qué pone |
|---|---|
| `#background` (`:12-14`) | `width=screenX`, `height=screenY` |
| `#contenedor` (`:16-20`) | `width 1000k`, `height 100k`, `gap 10k`, `padding 10k` |
| `#manoJugada` (`:22-24`) | `style = "top: 500k; margin-left: screenX*(-500)/1080"` (ojo: **/1080**, un error) y `width 300k` |
| `#contadorFichas` (`:26-28`) | `margin-bottom 20k`, `width 50k` |
| `#comboIA` (`:30-31`) | `margin-bottom 650k`, `margin-left -1100k` (el CSS dice -600, así que manda el JS) |
| `#combo` (`:34-35`) | `margin-bottom 420k`, `margin-left -1100k` |
| `#vidaJugador` (`:38-40`) | `padding 20k`, `margin-left -250k`, `margin-right 100k`, `transform: scale(k*100%)`. Este `transform` inline anula el `bounce` del CSS, que también usa `transform`. |
| `#hpLoss`, `#hpGain` (`:42-48`) | `margin-bottom 60k`, `margin-left -1350k`, `scale(k)` |
| `#ratHp` (`:50-52`) | `margin-bottom screenY*900/1080`, `margin-left 1600k`, `scale(k)` |
| `#filterScreen` (`:54-55`) | `width screenX`, `height screenY` |

**Reglas de CSS que reescribe** (recorre `document.styleSheets`, `:59-96`):

- **`.dado`:** `width 33k`, `height 82k`. Intenta `transform = scale(260k%) !important`, pero esa asignación es **inválida y se ignora**. En la práctica manda la propiedad CSS `scale:260%` y `top:-40px` (`css:153-176`).
- **`.passB`:** **sustituye la regla entera** (`rule.style = "..."`):
  - `position:absolute; margin-bottom 82*screenY/1080; margin-right -130k; margin-left 1500k; width 94k; height 63k; transform: scale(390%)`, más `user-select/drag:none`.
  - Desaparecen `cursor:pointer` e `image-rendering` del CSS original.
- **`.dadoJugado`:** también **sustituye la regla entera**:
  - `width 73k; height 39k; margin-left -60k; transform: scale(210%)`, más `user-select/drag:none`.
  - Desaparece `scale:225%` del CSS (`css:325-348`). El tamaño visual real de una ficha en la mesa es 73x39 x2.1, con `margin-left` de -60 (no los -20 del CSS).

**Variables globales de la mesa** (`:100-103`):
- `minmax = floor(218k)`: ancho mínimo de columna de la mesa.
- `desplazamientoManoJugadaOld = floor(screenX*450/1980)` (≈436 a 1920).
- `desplazamientoManoJugada = -ese valor`.

**Al final** oculta `#blackScreen` de golpe, sin fundido (`:106-107`). Esa es la "pantalla de carga": negro durante unos 500 ms más lo que tarde el IPC.

**Errores que no hay que copiar:**
- `window-resized` reinicia `desplazamientoManoJugada` y pierde el desplazamiento de las fichas ya jugadas.
- El primer `setTimeout` de la ficha inicial (1000 ms) puede adelantarse a `screen()` y usar `minmax` sin definir.
- `.dado` pierde su escala real si cambia la resolución.

**Qué debería hacer la vista nueva:**
1. Un **escenario fijo de 1920x1080** con todas las coordenadas del CSS original.
2. Escalarlo entero con `transform: scale(min(innerWidth/1920, innerHeight/1080))` (o `k = innerWidth/1920` si se quiere replicar el original), escuchando `resize` de `window`. Así no hacen falta el IPC ni la reescritura de reglas.
3. Usar como valores de referencia a 1920 los "efectivos" de arriba: `.dadoJugado` 73x39 con `scale(210%)` y `margin-left -60`; `.passB` con `scale(390%)` y `margin-left 1500`; `combo`/`comboIA` con `margin-left -1100`; `manoJugada` con `top 500`.
4. Mantener la cortina negra hasta que la escena esté lista y luego quitarla (`display:none`, sin transición).

---

## 4. Arranque de la partida: secuencia temporal

Todo empieza cuando se parsean los scripts (t=0):

1. **`data/global_variables.js`**:
   - `ipcRenderer` (`:8`); `dadosBase` (`:13-14`); `playerHP=100` (`:82`); `maxBet=100` (`:84`); `apuestasParaGanar=3` (`:88`).
   - `impactBass` como global (`:106`); `esperar(ms)` (`:113-115`); `pauseMenu=0` (`:121`).
   - `dadoInvisible=8` (`:55`) y `dadosInvisiblesRestantes=3` (`:57`).
2. **Música** (`game_root_loader.js:12-34`), sin esperas:
   - `n = random 1|2`. Se elige `bmusic{n}` (`../music/b_music.flac` o `b_music2.flac`) con `loop`, volumen **0.3**.
   - Su pista paralela `bmusic{n}_effect` (`b_music_effect.flac` / `b_music2_effect.flac`) va con `loop` y volumen **0**. Es una capa sincronizada que el combo sube (§10).
   - `atmos` (`../music/atmos/crowded_bar.mp3`) con `loop` y volumen **0.03**.
   - Las tres hacen `play()` a la vez.
3. **`sonidoSeleccion.volume = 0.35`** (`game_root_loader.js:124-126`).
4. **`start.js:1`**: `#ratHp.innerText = \`BET ${maxBet}$\``, es decir "BET 100$".
   - **Con el modelo debe ser `BET ${state.bet}$`.** `initialBet` vale 200 por D3, así que se verá "BET 200$".
   - `#vidaJugador` arranca con el texto del HTML "CASH 100$". Formato: `CASH ${cash}$`, que reescribe `turn.js:68`.
5. **`start.js:2`**: `randomizeHand()`.
6. **t≈500 ms + IPC**: `screen()` quita `#blackScreen`.
7. **t=1000 ms: ficha inicial** (`game_root_loader.js:130-168`, `setTimeout 1000`). Evento del modelo: **`startPiece {id, openEnd}`**.
   - Se crea `<img>` con src `../sprites/dados_h/hdado${id}.png`, siempre `.png` y **sin girar**: es una de las 21 normales y `openEnd` = 2.ª cifra.
   - `className = "dadoJugado ${id}"`, añadido a `#manoJugada`.
   - `manoJugada.style.gridTemplateColumns = repeat(1, minmax(${minmax}px, 1fr))` y `manoJugada.style.marginLeft = ${desplazamientoManoJugada}px` (≈-436). Después `desplazamientoManoJugada -= Old` (§5).
   - Suena `sonidoSeleccion` (`currentTime=0`, volumen 0.35).
   - No hay animación propia: solo la `transition: margin-left 0.5s ease` de `#manoJugada` (`css:321`).
8. **t=1000 ms: reparto** (`randomizeHand`, `game_root_loader.js:40-117`), en paralelo con la ficha inicial. Evento: **`handDealt {handNumber, uids, hiddenCount}`**. La vista saca `id` y `x2` de `state.hand` y `state.hidden`.
   - `await esperar(1000)` (`:42`). Se cogen 10 fichas (`:53`): índices 0-6 visibles y 7-9 ocultas.
   - **Cada ficha visible** (`:66-88`), en el orden de `state.hand`:
     - `<img>` con src `../sprites/dados/dado${id}.png` si `id.length < 3` (normales) o `.gif` si no (especiales `t f n p e c`: `12t`, `01f`, `02p`, `00e`, `00c`…).
     - `alt=id`, `className="dado ${id} dadoApear"`, `id="dado${index+1}"` (dado1…dado7), `draggable=false`, añadido a `#contenedor`.
     - `await 100`, luego **se quita `dadoApear`**. La clase lanza `@keyframes ascender 0.1s ease-out forwards`: `translateY(100px)` y `opacity 0` → `translateY(0)` y `opacity 1` (`css:178-180, 248-262`).
     - Después del `await 100` suena `sonidoCreacionDados` (`../sounds/dominoCreated.wav`, volumen 0.5, `currentTime=0`).
   - **Cada ficha oculta** (`:89-107`):
     - Mismo src y `className = "dado ${id}"` (sin `dadoApear`), `id="dado8".."dado10"`, `style.display="none"`, añadida a `#contenedor`.
     - Sin sonido.
   - **Tras cada ficha**, visible u oculta, hay `await esperar(200)` (`:110`).
   - **Duración total:** 1000 + 7×(100+200) + 3×200 = **3700 ms**. Solo entonces se llama a `hoverFunctions()` y `piecesLogic()` (`:113-115`). Antes de eso **las fichas no responden al clic ni al hover**: la vista debe bloquear el input hasta que termine la animación del reparto.
   - **x2** (D1): antes de la Fase 1 las normales x2 llevaban la clase extra `x2` (`className="dado ${id} dadoApear x2"`, commit de30fba). Esa clase da `animation: rainbow 0.5s infinite linear`, con `hue-rotate` de 0 a 360° y `saturate(2)` (`css:993-1028`). En hover hace rainbow y `flotar` a la vez (`css:1008-1011`).
     - Ojo: por orden de fuente, la animación de `.x2` pisa la de `.dadoApear` (la ficha x2 no "asciende"). En la vista nueva conviene aplicar `x2` cuando termine la entrada.
     - En la mesa la x2 usa `x2h` (`pieces_logic.js:100`).
   - **Espejo:** el modelo ya filtra los dobles (`game/hand.js:11-14`). La vista no hace nada.
9. **Contador `#contadorFichas`:** texto `${n}/3`, inicial "3/3" (`game.html:193`).
   - Al robar: `${fichasContadas}/3` (`hand_UI.js:94`).
   - Al reiniciar la mano: "3/3" (`turn.js:11`).
   - Con el modelo: `${state.hidden.length}/${config.hiddenSize}`. El viejo tiene el 3 fijo.
10. **Robar** (evento `pieceDrawn {uid}`, input: **doble clic en `#taptap`**, `hand_UI.js:69-104`):
    - Suena `taptapTable` (volumen 0.8).
    - `await 1000`; suena `sonidoSeleccion`.
    - La siguiente oculta (`#dado8`, luego 9 y 10) pasa a `style="display:block !important"`. Aparece de golpe, sin animación.
    - Se actualiza el contador.

**Orden de eventos:** el modelo emite `startPiece` y luego `handDealt`. El viejo los anima a la vez. La vista puede encadenarlos: ficha inicial a los 1000 ms y reparto, o solaparlos para imitar el original.

**Tras el cursor de apertura** no hay diálogo de la rata: `iaTalk` está muerto (§7).

---

## 5. Mesa `#manoJugada`: geometría que fija el arranque

- **CSS** (`css:312-323`): `position:absolute; top:500px; display:grid; grid-auto-flow:dense; width:300px; transition: margin-left 0.5s ease; filter: drop-shadow(-5px 2px 5px rgba(0,0,0,.397))`.
- **Por cada ficha nueva** (la inicial, las del jugador y las de la rata):
  - `gridTemplateColumns = repeat(N, minmax(${minmax}px, 1fr))`, con N = fichas en mesa y `minmax` ≈ 218 a 1920.
  - `marginLeft = desplazamientoManoJugada` y luego `desplazamientoManoJugada -= 436`. Valores: -436, -872, -1308…
  - Como el elemento está centrado por el flex, cada -436 de margen lo mueve **-218 px = una columna**.
  - **Efecto visual:** la tira se desliza a la izquierda una ficha, en 0.5 s ease, y **la ficha más nueva aparece siempre en la misma x**: una columna que empieza en ≈592 px a 1920, con `top` 500.
- **Caja:** `box_logic.js:149` saca la mesa de pantalla con `marginLeft = desplazamiento - screenX` y el sonido `dragSound`. Después la devuelve.
- **D9:** la cadena sigue entre manos (la mesa no se vacía).

---

## 6. Hover de fichas de la mano e `infoBox` (`game_root_loader.js:174-275`)

Lo dispara el input `mouseenter`/`mouseleave` en cada `.dado`.

- **`mouseenter`:**
  - `#infoBox.style.display="block"`, `left = rect.left - 30`, `top = rect.top - 100` (coordenadas de `getBoundingClientRect`).
  - Suena `sonidoHoverDado` (`../sounds/dominoHover.mp3`, `currentTime=0`, volumen por defecto 1).
  - Según el tipo (3.er carácter del id; el viejo lee la **última clase**, por eso una ficha `x2` no muestra texto):

| Tipo | Sonido | Texto de `infoBox` | `left` |
|---|---|---|---|
| `f` | `fireHover`, volumen .6, **loop**, `currentTime 0` | "It burns!" | rect.left-30 |
| `n` | `magneticHover`, volumen .4, sin loop | "It attracts odd stuff..." | -60 |
| `p` | `magneticHover`, volumen .3 | "Even you can use it..." | -60 |
| `t` | — | "It seems to not exist..." | -60 |
| `e` | `tntHover`, volumen .3 | "It explodes!" | -60 |
| `c` | — | "Hell yeah!" | -60 |
| normal | — | (nada: sigue con `opacity` 0) | — |

  - En las especiales pone `opacity="1"`.
  - `.infobox` (`css:542-555`): absoluto, blanco, `text-shadow 4px 4px 0 #000`, `padding 10`, `border-radius 2`, `3rem`, `pointer-events:none`, fondo rgba(0,0,0,.432), **`transition: opacity 3s step-end`**.
  - **Detalle que se pierde fácil:** el texto aparece de golpe **3 s después** de empezar el hover (es un tooltip retardado).
- **`mouseleave`** (`:264-273`): pausa `fireHover`, `magneticHover` y `tntHover`; pone `opacity 0` y `display:none` al instante.
- **CSS de hover** de `.dado`: `animation: flotar 0.6s ease-in-out infinite` (`translateY` 0 / -10px / 0, `css:291-308`) y `transition: transform .1s`.
- **No copiar:** `hoverFunctions()` se vuelve a llamar en cada reparto y añade listeners duplicados.
- **Cursor** (`hand_UI.js:12-23`):
  - `#cursor` sigue `pageX/pageY` (`left/top`).
  - En **cualquier clic** cambia a `../sprites/UI/cursors/click.gif` y, tras **400 ms**, vuelve a `Cursor.png`.
  - El body tiene `cursor:none`.

---

## 7. La rata habla: `mechanics/TTS.js` y `story/IA_response.js`

**`TTS(text)`** (`TTS.js:1-81`):
1. Si `#enemyText` tiene texto, lo vacía (`:5-7`).
2. Pone a volumen 0.1 los 7 bips `beeep`, `peeppop`, `tantantun`, `tiiun`, `tintintun`, `tuun` y `tuuntuun` (`:9-22`). **No se reproducen**: el bloque aleatorio está comentado (`:40-73`).
3. `ruido` (`../sounds/TTS/ruido.wav`): `loop=true`, volumen **1**, `currentTime 0`, `play()` (`:24-28`).
4. `enemyText.style = "display:block !important"` (`:30`).
5. **Máquina de escribir:**
   - Por cada carácter: si es espacio añade `&nbsp;` **sin esperar** (`:34-38`); si no, añade el carácter y espera **100 ms** (`:74-75`).
   - Al terminar: `ruido.pause()`, espera **3000 ms**, vacía el texto y pone `display:none !important` (`:77-80`).
   - **No hay cancelación.** Dos `TTS` a la vez entremezclan las letras.

**Estilo `.enemyText`** (`css:795-804`): absoluto con `top:10px` y centrado horizontal por el flex (banner arriba en el centro), fondo negro, color **#a1234d**, 2.5rem, `padding 10`, z 6.

**Quién la llama (lo que dice la rata):**
- `box_logic.js:168`: **"Pick an item..."**. Es la **única frase activa**. Suena al aparecer la caja (evento **`boxOpened`**):
  1. se desliza la mesa con `dragSound`;
  2. aparece `caixacaendo.png`;
  3. +1110 ms: `boxFall` (volumen .6) y `boxFall2` (volumen .4);
  4. +1000 ms: `caixa19.png`;
  5. +300 ms: la caja se vuelve clicable y empieza el TTS.
- `cards_logic.js:16`: "Pick a card fool.". **Muerto** (`cardsLogic` no se llama).
- `hand_UI.js:48`: comentado.
- **`iaTalk(number)`** (`IA_response.js:1-19`): **nunca se llama**.
  - Caso 1: +1000 "Hello dear friend...", +5000 "We are gonna play a game of dice", +6000 "I hope you are ready, becouse is gonna be a lot of fun".
  - Caso 2: +1000 "I see you know how to play this game".
  - Por defecto: "Algo ha salido mal".
  - Se pueden conservar como guion opcional (intro en `startPiece`/`handNumber==1`).

---

## 8. Menú de pausa (`scene_scripts/settings.js`)

Input: Escape → `globalShortcut` → `trigger-pause` → `pause()` (`settings.js:2-4`). Alterna según `pauseMenu` (0/1).

**Al abrir** (`:10-52`):
1. Grayscale progresivo: 10 pasos de **50 ms** (500 ms), de 10% a 100%.
   - Se aplica con `el.style = 'filter: grayscale(N%) !important;'` a `#contenedor`, `#background`, `#passB`, `#vidaJugador`, `#ratHp` y `#manoJugada`.
   - **Error:** asignar `style` entero **borra el estilo inline de geometría** de `screen()` y de la mesa (`gridTemplateColumns`, `marginLeft`).
2. Después, sin `await`, baja el volumen de **todo `<audio>` que suene salvo `atmos`**: 0.5, 0.4, 0.3, 0.2, 0.1, cada **200 ms** (`:23-37`).
3. `pauseMenu++`. Pone `pointer-events:none` en `#taptap`, `#contenedor` y `#passB`.
4. `#pauseMenu.style = 'display:block !important'`.
   - Estilo (`css:685-701`): 30vw x 50vh, fondo rgba(0,0,0,.938), z 3, `margin-bottom:20vh`, sombra, 3rem, color rgb(235,229,171), centrado.
   - Animación **`aparecerElastico 0.5s`**: escala 0 → 1.2 (60%, opacidad 1) → 0.9 (80%) → 1 (`css:703-725`).
   - `h1.PAUSE`: color rgb(69,130,130), sombra 4px rgba(69,130,130,.493).
   - Botones: PixelFont 3rem, blancos, sin borde ni fondo; hover rgb(235,229,171) (`css:727-743`).
5. Listener de `#exitButton` → `ipcRenderer.send('close-app')`. **Se acumula uno por cada pausa.** **SETTINGS no hace nada.**

**Al cerrar** (`:53-81`):
1. Grayscale de 90% a 0% en 10×50 ms.
2. Todo audio que suene salvo `atmos` pasa a volumen **0.5**.
   - **Error:** `bmusic` estaba a 0.3 y la capa `_effect` a 0, así que tras una pausa la capa de efectos se oye a 0.5.
3. `pointer-events:auto` en `#taptap`, `#contenedor` y `#passB` (**error:** se puede jugar durante el turno de la rata).
4. Oculta el menú.

**La pausa no detiene nada:** timers, turno de la rata y animaciones siguen.

**Para la vista nueva:** pausar la cola de animaciones y el input; guardar y restaurar los volúmenes reales; hacer el grayscale con una clase y no pisando `style`.

---

## 9. Tabla completa de `<audio>` (`scenes/game.html:31-88`)

| id | archivo | uso aparente (archivo:línea) |
|---|---|---|
| sonidoHoverDado | ../sounds/dominoHover.mp3 | Hover sobre una ficha de la mano (game_root_loader.js:197) |
| sonidoSeleccion | ../sounds/dominoSelect.mp3 | Volumen .35. Cualquier ficha que llega a la mesa: inicial (game_root_loader.js:158), del jugador, de la rata (ia.js:94…), blank (hand_UI.js:187) y robar (hand_UI.js:76) |
| sonidoCreacionDados | ../sounds/dominoCreated.wav | Volumen .5. Cada ficha visible repartida (game_root_loader.js:55-87) |
| sonidoErrorDado | ../sounds/errorSelected.mp3 | Volumen .2. Ficha que no encaja, evento `invalid` (pieces_logic.js:48,195…) |
| atmos | ../music/atmos/crowded_bar.mp3 | Ambiente de bar en bucle: .03 en partida y .1 en el menú |
| bmusic1 | ../music/b_music.flac | Música base (50%), bucle .3 |
| bmusic1_effect | ../music/b_music_effect.flac | Capa sincronizada de bmusic1, volumen 0, sube con el combo |
| bmusic2 | ../music/b_music2.flac | Música base alternativa |
| bmusic2_effect | ../music/b_music2_effect.flac | Capa de bmusic2 |
| fireHover | ../sounds/Especial_Pieces/fireHover.mp3 | Hover sobre fuego (bucle, .6); se pausa al jugarla (pieces_logic.js:361) |
| fireBurn | ../sounds/Especial_Pieces/fireBurn.mp3 | Quemar ficha: fuego (pieces_logic.js:437) y lastBurn (box_logic.js:91) |
| comboSound | ../sounds/effects/comboSound.mp3 | Volumen .7 en ia.js:18, **nunca se reproduce** |
| loseHP | ../sounds/effects/loseHP.mp3 | Fin del turno de la rata (ia.js:685) y pérdida al cerrar la mano (roundGains.js:123) |
| magneticHover | ../sounds/Especial_Pieces/magneticHover.mp3 | Hover sobre n (.4) o p (.3); al jugar el imán (pieces_logic.js:483,555) |
| taptapTable | ../sounds/taptapTable.wav | Volumen .8. Doble clic para robar (hand_UI.js:72) |
| ding | ../sounds/timbre.wav | Campana para pasar, evento `bell`; 100 ms después del cambio a timbre.gif (hand_UI.js:44) |
| dragSound | ../sounds/dragSound.mp3 | Volumen .5. La mesa sale o vuelve de pantalla (box_logic.js:147, 328…) y desplazamientos de la rata |
| tntHover | ../sounds/Especial_Pieces/tntHover.wav | Hover sobre TNT (.3); jugada de TNT (pieces_logic.js:639,694) |
| tntBurn | ../sounds/effects/tntExplosion.wav | Explosión de TNT (pieces_logic.js:699,720) |
| drink | ../sounds/Especial_Pieces/drink.mp3 | Cerveza `c` (pieces_logic.js:804) |
| corkPop | ../sounds/Especial_Pieces/corkPop.wav | Cerveza (pieces_logic.js:794) |
| bottleDing | ../sounds/Especial_Pieces/bottleDing.wav | Cerveza (pieces_logic.js:769) |
| singleCoinSound | ../sounds/effects/singleCoinSound.wav | Bonus de la moneda, `coinBonus` (turn.js:112) |
| mechanicalSound | ../sounds/effects/mechanicalKey1.wav | Teclas de la pantalla de ganancias (roundGains.js:33-83) |
| demonChange | ../sounds/Objects/demon_6_change.wav | Demonio convierte fichas, `piecesTransformed` con `cause:'demon'` (box_logic.js:13-19) |
| objectApear | ../sounds/Objects/object_apear.wav | Aparecen los 3 objetos tras abrir la caja (box_logic.js:199) |
| beeep | ../sounds/TTS/beeep.wav | Bip de TTS; **reproducción comentada** |
| peeppop | ../sounds/TTS/peeppop.wav | Ídem |
| tantantun | ../sounds/TTS/tantantun.wav | Ídem |
| tiiun | ../sounds/TTS/tiiun.wav | Ídem |
| tintintun | ../sounds/TTS/tintintun.wav | Ídem |
| tuun | ../sounds/TTS/tuun.wav | Ídem |
| tuuntuun | ../sounds/TTS/tuuntuun.wav | Ídem |
| ruido | ../sounds/TTS/ruido.wav | Ruido en bucle (volumen 1) mientras la rata escribe (TTS.js:24-28,77) |
| boxOpen | ../sounds/Objects/box/box_open.wav | Clic en la caja (box_logic.js:172) |
| boxFall | ../sounds/Objects/box/box_fall.wav | Caída de la caja, .6 (box_logic.js:162) |
| boxFall2 | ../sounds/Objects/box/box_fall2.wav | Caída de la caja, .4 (box_logic.js:163) |
| boxFallRetro | ../sounds/Objects/box/box_fall_retro.aiff | **Sin uso** |
| boxDestroyed | ../sounds/Objects/box/box_destroyed.wav | Elegir objeto, `itemPicked` (box_logic.js:317…) |
| openClick | ../sprites/objects/sounds/open_click.mp3 | Hover sobre el espejo equipado: se abre (hand_UI.js:130) |
| brokenGlass | ../sprites/objects/sounds/broken_glass.mp3 | El espejo se rompe en la animación de hover (hand_UI.js:138) |
| moneyPig | ../sprites/objects/sounds/money_pig.mp3 | Moneda: animación de la hucha (turn.js:99) |
| turnOn | ../sprites/objects/sounds/turn_on.mp3 | Activar el imán, `itemUsed` (hand_UI.js:239) |
| turnOnE | ../sprites/objects/sounds/turn_on_e.wav | Cada ficha n↔p que cambia el imán (box_logic.js:59-77) |
| magnet | ../sprites/objects/sounds/magnet.wav | Imán encendido, .02 (hand_UI.js:241); se apaga en turn.js:126 |
| bip1 … bip7 | ../sounds/effects/bips/Bip.mp3, Bip2 … Bip7.mp3 | Escala ascendente al subir el combo: `bip${bipCounter}`, volumen .2 (combo_logic.js:18-21) |
| impactBass | ../sounds/effects/bips/impact_bass.wav | Combo máximo con pantalla negativa (combo_logic.js:111; ia.js:124…) |
| x2effect | ../sounds/effects/state_effects/x2_sound.wav | Jugar una x2 (combo_logic.js:30) |
| bonusAudio | ../sounds/effects/bonus.wav | Bonus de mano limpia en la pantalla de ganancias (roundGains.js:53) |

En `music/` hay dos archivos sin uso: "Im not done yet.flac" y "kill the rat.flac".

---

## 10. Música durante la partida (resumen para el gestor de audio)

- **Al cargar:** `bmusic` a .3 y `bmusic_effect` a 0, ambas en bucle y sincronizadas; `atmos` a .03.
- **Combo creciente** (`combo_logic.js:57-118`; lo detalla otra área):

| Nivel | Clase en `body` | `bmusic` | `_effect` | Viñeta |
|---|---|---|---|---|
| 2-3 | `shake2`, `shake3` | — | — | — |
| 4 | `shake4` | .10 | .15 | 0 → .3, pasos de .05 cada 100 ms |
| 5 | `shake5` | .15 | .30 | .3 → .5 |
| 6 | `shake6` | .05 | .5 | .5 → .7 |
| 7 | `shake7` | 0 | .7 | .7 → 1, más `negativeScreen` e `impactBass` 3700 ms |

  - `shakeN` son `@keyframes` en `css:914-990`: `translate` de ±0.5 a ±3.5 px y `rotate` de ±0.2° a ±1.5°, 0.5 s en bucle.
- **Fin de mano** (`turn.js:31-52`): `bmusic` .3, `_effect` 0, viñeta 0, quita `shake1-7` del body y `negativeScreen` a `display:none`.
- **Pantalla de ganancias** (`roundGains.js:12-21` y `:108-112`): baja `bmusic1`/`bmusic2` de .5 a .1 en 5×200 ms y al salir los pone a **.5** (el viejo no vuelve a .3, inconsistencia).

---

## 11. Récord y fin de partida

- **`player_data_Script.js`:**
  - `guardarDatos(d)` hace `localStorage.setItem('data', JSON.stringify(d))`.
  - `leerDatos()` hace `localStorage.getItem('data')` y devuelve una cadena.
  - El viejo compara cadena con número por coerción (`ia.js:708`, `turn.js:160`).
- **Con el modelo:**
  - Al crear: `createGame({record: Number(localStorage.getItem('data')) || 0})`.
  - Con el evento **`recordUpdated {record}`**, la vista guarda `localStorage.setItem('data', JSON.stringify(record))`.
  - Clave `'data'`: la lee el menú.
- **Derrota** (evento **`lost`**):
  - `lose()` (`scene_scripts/lose.js:1-10`): protegido por `loseTriggered`, espera **2000 ms** y hace `ipcRenderer.send('lose')`.
  - Antes, `turn.js:65-73` deja `#vidaJugador` en `CASH ${max(0,cash)}$`.
- **Victoria** (evento **`won`**): `turn.js:157-165` guarda el récord, espera **2000 ms** y hace `ipcRenderer.send('win')`.

---

## 12. Lista de comprobación para `view/dom/` (área de arranque)

1. **HTML:** el mismo DOM, sin `testJson`, `ratSiluete`, `cardsContainer` ni el `svg#wave` (inertes). Mantener `.crt`, `saturate(1.5)`, la fuente PixelFont, el cursor propio y la CSP (scripts externos).
2. **Escalado:** escenario de 1920x1080 escalado con `transform`, más la cortina `#blackScreen` hasta que esté listo.
3. **Música:** al iniciar, `bmusic{1|2}` + `_effect` + `atmos` con los volúmenes indicados. Sugerencia: usar el RNG de la vista y no el del modelo.
4. **Textos:** `BET ${bet}$`, `CASH ${cash}$`, `${hidden.length}/3`.
5. **`startPiece`:** `hdado{id}.png` en `#manoJugada`, columna nueva con desplazamiento de mesa (transición 0.5 s) y `sonidoSeleccion`.
6. **`handDealt`:** 1000 ms de espera; luego cada visible con `dadoApear` (100 ms), sonido `sonidoCreacionDados` y 200 ms entre fichas; ocultas en `display:none` (o solo en el estado). Activar el input al final.
7. **Hover:** tooltip `infoBox` con retardo de 3 s y los textos y sonidos de la tabla de §6.
8. **Pausa:** debe detener de verdad la cola y el input, y restaurar volúmenes, sin los errores de `settings.js`.
9. **TTS** con cola propia, que no se pisen los textos. "Pick an item..." en `boxOpened`.
10. **`won`/`lost`:** 2000 ms y luego IPC. **`recordUpdated`:** guardar en `localStorage`.

---

# ÁREA jugador

# Informe: cómo se presenta en el código viejo la jugada de una ficha del jugador

Fuentes leídas: `mechanics/pieces_logic.js` (entero), `mechanics/combo_logic.js` (entero), `CSS/game_scene.css`, `screen_resolution.js`, `scene_scripts/game_root_loader.js` (reparto, ficha inicial y hover), `mechanics/turn.js`, `mechanics/box_logic.js` (lastBurn), `scenes/game.html` y `game/hand.js` y `game/pieces.js` (para relacionar con los eventos). No he editado ningún archivo.

---

## 0. Correspondencia con los eventos del modelo (léelo primero)

Para `playPiece`, `game/hand.js` emite los eventos en este orden:

| Tipo | Eventos (en orden) | Qué hacía el 2D viejo |
|---|---|---|
| normal, `t`, `n`, `p` | `[wildUsed]` → `piecePlayed{uid,id,flipped,x2,points,openEnd}` | Pone la ficha en la mesa y actualiza el combo. |
| `f` fuego | `[wildUsed]` → `piecePlayed` → `pieceBurned{cause:'fire'}` (si queda mano) | Pone la ficha y luego quema una de la mano. El combo se actualizaba **después** de la quema. |
| `e` TNT | `[wildUsed]` → `piecePlayed{flipped:false}` → N × `pieceBurned{cause:'tnt'}` → `tntRemoved{uid}` | La TNT **sí se ponía en la mesa** (`hdado00e.gif`), explotaba y se quitaba. |
| `c` cerveza | `[wildUsed]` → `piecePlayed{id:'00c'}` → `bottlePiece{id,flipped,openEnd}` | La cerveza **nunca va a la mesa**: solo sale de la mano. La ficha que aparece en la mesa es la de `bottlePiece`. |
| después, cualquiera | posible `pieceBurned{cause:'lastBurn'}`, luego `handEnded`… | Ver §8. |
| no encaja | `invalid{reason:'doesNotFit'}` | Feedback de error (§1.4). |

**Consecuencia para la vista:** al recibir `piecePlayed`, saca el tipo del `id` (tercer carácter; `parsePiece`).
- **No crees ficha en la mesa** si es `c`.
- Si es `e`, créala y quítala en `tntRemoved`.

`flipped` ya viene resuelto por el modelo (`game/pieces.js:87-111`):
- normal: volteada si entra por la cara b;
- `t`: volteada si entra por la cara b;
- `f`, `n`, `p` y `e`: nunca volteadas.

Coincide con el viejo: solo las ramas "segunda cara" de normal y `t` aplicaban `scaleX(-1)`.

---

## 1. Jugada normal (y tronco común de todas las fichas que van a la mesa)

### 1.1 Input
- **Disparador:** clic en un `<img class="dado ...">` de `#contenedor` (`pieces_logic.js:66-67`).
- **Debounce:** de **160 ms** (`pieces_logic.js:32-38`, `:857`). La jugada se resuelve 160 ms después del último clic.
- **Cerrojos:** `turno` y `contenedor.style.pointerEvents = "none"` durante la animación (`:93`); vuelve a `"auto"` al final (`:134`).
- **En la vista nueva:** bloquea el input de la mano mientras se procese la cola de eventos.

### 1.2 Identidad de la ficha en la mano (contexto)
Hand img (`game_root_loader.js:66-104`):
- **Fichas visibles:**
  - `src = ../sprites/dados/dado{id}.png` si `id.length < 3`, si no `.gif`;
  - `className = "dado {id} dadoApear"`, y `dadoApear` se quita a los 100 ms;
  - `id = "dado{(index%10)+1}"`, `draggable=false`, `alt = id`.
- **Fichas ocultas:** el mismo `<img>` con `style.display="none"`, también dentro de `#contenedor`.
- **Clase `x2` en la mano:** el `className` tenía hueco para `"dado 34 x2"`, pero **nadie añade ya `x2`** a la mano (tras la Fase 1). Existe CSS `.x2` (`game_scene.css:993-996`: `animation: rainbow 0.5s infinite linear`) y `.x2:hover` (rainbow + `flotar`, `:1008-1011`). La vista nueva debería añadir la clase `x2` al `<img>` de mano cuando `piece.x2`.

### 1.3 Secuencia temporal (ficha que encaja), `pieces_logic.js:90-136` (primera cara) y `:140-187` (segunda cara)

**t = 0 (tras el debounce):**
1. Crea `img`:
   - `src = ../sprites/dados_h/hdado{id}.png`; las normales son siempre `.png` (`:95`, `:145`);
   - `className = "dadoJugado {id}"`, o `"dadoJugado {id} x2h"` si x2 (`:98-106`).
2. **Si `flipped`:** `style.transform = "scale(2.1) scaleX(-1)"` inline (`:157`). Si no, nada inline; el `scale(210%)` viene de la regla CSS.
3. `#manoJugada.appendChild(img)` (`:108`).
4. **Se quita la ficha de la mano al instante, sin animación:** `this.remove()` (`:110`).
5. Sonido `sonidoSeleccion`: `currentTime=0`, `play()`; volumen **0.35** (fijado en `game_root_loader.js:126`).
6. `#contenedor.style.gridTemplateColumns = repeat({dadosMano-1}, 1fr)` (`:122`).
   - `dadosMano` cuenta visibles + ocultas: empieza en 10 (`turn.js:10`), y el reset pone `repeat(10, 1fr)` (`turn.js:13`).
   - Por eso la mano queda alineada a la izquierda con columnas vacías.
   - Equivalente nuevo: `hand.length + hidden.length`.
7. `#manoJugada.style.gridTemplateColumns = repeat({nFichasMesa}, minmax({minmax}px, 1fr))` (`:123`), con `nFichasMesa` = fichas ya en mesa + 1.

**t = 200 ms** (`await esperar(200)`, `:124`):
- `dragSound`: `currentTime=0`, `play()`, **volumen 0.5** (`:50-51`).
- `#manoJugada.style.marginLeft = {desplazamiento}px`: la mesa se desliza con `transition: margin-left 0.5s ease` (`game_scene.css:312-323`).
- Fórmula en §9.

**Justo después:** `comboLogic(estadoFicha)` (`:136`), llamado **sin `await`** (§7).

**Al final de la jugada:** `checkIfRoundWin()` (`:849`) y lastBurn (`:853-855`).

### 1.4 Ficha que no encaja → evento `invalid`
`pieces_logic.js:189-203` (igual en `t`, `n` y `p`: `:341-355`, `:536-549`, `:619-633`).
- **Sobre el `<img>` de la mano:**
  - `style.filter = "sepia(1) saturate(5) hue-rotate(-60deg)"` (tinte rojo);
  - clase `vibrar`, que da `animation: vibrar 0.1s infinite !important; margin-top: -10px` (`game_scene.css:264-288`, keyframes con `translateX` 0/-5/+5/-5/0 px).
- **Sonido:** `sonidoErrorDado` (`../sounds/errorSelected.mp3`), **volumen 0.2** (`:46-48`). Hace `play()` sin reiniciar `currentTime`.
- **A los 500 ms** (`setTimeout`): `filter="none"` y se quita `vibrar`.
- `f`, `e` y `c` nunca son inválidas.

---

## 2. Transparente (`t`)

`pieces_logic.js:212-356`.
- Igual que la normal, pero con **`.gif`**: `../sprites/dados_h/hdado{id}.gif`. Existen `hdado12t`, `16t`, `23t`, `34t` y `56t` (`:221`, `:284`).
- **Volteo:**
  - entra por la cara a: sin volteo;
  - entra por la cara b: `style.transform = "scale(2.1) scaleX(-1)"` (`:297`).
- El extremo abierto **no cambia**: el modelo ya lo resuelve (`placeTransparent`).

**Extras respecto a la normal**, comunes a `t`, `f`, `p` y `e`; **no** a la normal ni a `n`:
1. **Relanzar la pantalla negativa:** si el nivel de intensidad `bipCounter == 7`, `#negativeScreen.style.display="block"` e `impactBass.currentTime=0; play()` (`:238-246`, `:302-310`, `:385-393`, `:580-588`, `:657-665`). Ver §7.
2. **Ocultar el infoBox:** `infoBox.style.opacity="0"; infoBox.style.display="none"` (`:250-251`), porque el hover lo había mostrado. Lo hacen `t`, `f`, `n`, `p`, `e` y `c`.

Después: `sonidoSeleccion`, 200 ms, `dragSound` y `marginLeft`, igual que la normal.

---

## 3. Fuego (`f`): `pieces_logic.js:357-478`

- **Sprite en mesa:** `../sprites/dados_h/hdado0{X}f.gif` (`hdado01f` a `06f`), nunca volteado (`:369`).
- **Al empezar:** `fireHover.pause()` (`:361`). Corta el loop del hover.
- **Tronco común:** append, `this.remove()`, `negativeScreen` si nivel 7, infoBox oculto, `sonidoSeleccion` y columnas (`:383-410`).
- **t+200:** `dragSound` y `marginLeft` (`:411-417`).

**Quema** (`burn()`, `:431-476`), solo si queda alguna ficha en mano (`:420`). Evento `pieceBurned{cause:'fire'}`:
1. `await esperar(1200)` (`:434`).
2. `fireBurn` (`../sounds/Especial_Pieces/fireBurn.mp3`): `currentTime=0`, **volumen 0.4**, `play()` (`:436-439`).
3. `await esperar(100)` (`:440`).
4. Elige al azar una ficha visible; en la vista nueva será el `uid` del evento.
5. En el `<img>` de la mano: `classList.add('burn-effect')` (`:461`).
   - `transition: filter 0.45s ease-in-out, clip-path 0.45s ease-in-out; clip-path: circle(100% at center)` (`game_scene.css:183-187`).
6. `await esperar(50)` y luego `classList.add('burn-effect-active')` (`:462-463`).
   - `filter: brightness(0.3) saturate(0.2) sepia(1) hue-rotate(-30deg); clip-path: circle(0% at center)` (`game_scene.css:190-194`).
   - La ficha se oscurece y se encoge en un círculo hasta desaparecer en 0.45 s.
7. `await esperar(700)` y `img.remove()` (`:464-465`).
8. `await esperar(200)` (`:470`), luego `checkIfRoundWin()` y `pointerEvents auto`.
9. **Solo aquí** se llama `comboLogic` (`:475`). En el viejo, el combo del fuego aparece unos 2,25 s después de colocar la ficha.

Notas:
- En la vista nueva se puede actualizar el combo en `piecePlayed`, pero el orden "colocar → combo → quemar" cambia la sensación. Si se busca fidelidad, retrasa el combo del fuego hasta después del `pieceBurned`.
- Viejo: si el fuego era la última ficha, no había `comboLogic` y no puntuaba. Era un bug, arreglado en D14; **no reproducir**.

---

## 4. Imanes (`n` impar, `p` par)

`n` en `pieces_logic.js:479-550` y `p` en `:551-634`.
- **Al empezar:** `magneticHover.pause()` (`:483`, `:555`).
- **Sprite:** `../sprites/dados_h/hdado0{X}{n|p}.gif`, nunca volteado (`:491`, `:563`).
- Clases y resto: igual que el tronco común.
- **Diferencia:** `n` **no** tiene el bloque `bipCounter==7` (negativeScreen e impactBass); `p` sí (`:580-588`). Es una incoherencia del viejo y se puede unificar.
- El error de encaje (paridad) usa el feedback de §1.4.

---

## 5. TNT (`e`): `pieces_logic.js:635-763`

Corresponde a `piecePlayed` → N × `pieceBurned{cause:'tnt'}` → `tntRemoved`.

**t=0:**
- `tntHover.pause()` (`:639`).
- `img.src = ../sprites/dados_h/hdado00e.gif`, clase `dadoJugado 00e` (+`x2h`), sin volteo.
- Append a `#manoJugada` (`:641-655`), bloque nivel 7 (`:657-665`), `this.remove()`, infoBox oculto, `sonidoSeleccion` y columnas de ambas grids.

**t+200:** `dragSound` y `marginLeft`. La mesa avanza una ficha (`:684-690`).

**Mecha:** `tntHover` (`../sounds/Especial_Pieces/tntHover.wav`) con **volumen 1**, `currentTime=0`, `play()` (`:694-696`). El mismo audio del hover se reutiliza como chisporroteo.

**+2500 ms** (`:697`):
- Se prepara `tntBurn` (`../sounds/effects/tntExplosion.wav`) con **volumen 0.4**.
- La ficha TNT **de la mesa** recibe `burn-effect`; a los 50 ms, `burn-effect-active` (`:703-706`).

**+100 ms:** `tntHover.pause()` (`:707-708`).

**Temblor de la mano:** cada `#contenedor img` recibe la clase `vibrate-effect`, **escalonada 18 ms** por ficha (`:712-717`).
- CSS: `animation: vibrate 1.5s ease-out forwards`, un `translateX` amortiguado de ±5 a ±1 px (`game_scene.css:196-246`).

**Explosión:**
- `tntBurn.play()` (`:720`).
- Las fichas quemadas se **eliminan al instante con `remove()`, sin animación de quemado** (`:721-745`).
- El viejo quitaba "todas menos 1"; el modelo quema `floor(R/2)` (D15), con un `pieceBurned` por ficha.

**+500 ms:** `dadoQuemado[0].remove()` quita la TNT de la mesa (`:746-747`); corresponde a `tntRemoved`.
- `#manoJugada.gridTemplateColumns = repeat(n-1, ...)`.
- `marginLeft` se recalcula para "deshacer" el avance (`:748-750`).

**+300 ms:** se quita `vibrate-effect` de cada ficha de la mano, escalonado 18 ms (`:755-759`). Después, `pointerEvents auto` y `comboLogic` (`:760-762`).

**Cuidado con el scroll al quitar la TNT** (no reproducir):
- La fórmula del viejo deja `marginLeft` **igual** que al colocar la TNT, así que la mesa no retrocede y queda un hueco de una columna hasta la siguiente ficha.
- Además `dadosJugados` no se decrementa, lo que deja una columna fantasma en la grid.
- **Vista nueva:** al recibir `tntRemoved`, recoloca la mesa con `board.length` fichas (§9).

---

## 6. Cerveza (`c`): `pieces_logic.js:764-842`

`piecePlayed{id:'00c'}` no crea ficha en mesa. `bottlePiece{id,flipped,openEnd}` crea la ficha inventada.

**t=0:**
- `bottleDing` (`../sounds/Especial_Pieces/bottleDing.wav`): **volumen 0.6**, `currentTime=0`, `play()` (`:768-771`).
- `pointerEvents none` y `this.remove()` de la mano (`:773-775`).
- Columnas de `#contenedor` y infoBox oculto (`:777-780`).
- No hay `sonidoSeleccion` ni bloque nivel 7.

**+1000 ms:** `corkPop` (`corkPop.wav`), **volumen 0.2** (`:789-796`).

**+600 ms:** `drink` (`drink.mp3`), **volumen 0.6** (`:798-806`).

**+1200 ms:** ficha nueva en la mesa (`:808-825`).
- Viejo: `src = ../sprites/dados_h/hdado1{X}.png`, `className = "dadoJugado h1{X}"`, sin volteo. Ponía siempre `1X`; arreglado en D16.
- **Vista nueva:** `hdado{bottlePiece.id}.png`, con `scale(2.1) scaleX(-1)` si `flipped`. El id es canónico: la cara menor va primero.
- Va **sin** clase `x2h`.
- Luego `sonidoSeleccion` y columnas de `#manoJugada` (`:826-828`).

**+200 ms:** `dragSound` y `marginLeft` (`:829-834`). Después, `comboLogic` (`:841`): el combo suma la cara nueva.

Duración total: unos 3 s.

---

## 7. Combo y "juice": `combo_logic.js`

Se ejecuta tras cada ficha que puntúa. En el viejo no se esperaba: corre en paralelo con lo que venga después.

### 7.1 `#combo` (`<div id="combo" class="contadorCombo">`, `game.html:170`)
- **Texto:** `"+" + damageCombo`, el total acumulado de la mano. Ejemplos: `"+7"`, `"+23"` (`combo_logic.js:40`).
- **Clase:** `comboAnimation` (`:41`) = `animation: subirYFadeIn 0.6s ease-out forwards, vibrarCombo 0.2s infinite` (`game_scene.css:405-407`, keyframes `:429-460`).
  - Se añade una vez y no se quita hasta el final de la mano.
  - En la práctica: aparece con fade-in y subida de 20 px en la primera ficha, y luego tiembla ±2 px sin parar.
  - Como `vibrarCombo` va después y también usa `transform`, domina sobre la subida; el fade de opacidad sí se ve.
- **Estilo base** `.contadorCombo` (`game_scene.css:378-390`):
  - `font-size: 3rem`, blanco, `text-shadow: 4px 4px 0 #000`;
  - fondo `rgba(86,111,255,0.555)`, `padding 0 10px`, `box-shadow rgba(0,0,0,.582) 0 3px 2px`;
  - posición: `screen_resolution.js:34-35` (`margin-bottom: X*420/1920`, `margin-left: X*-1100/1920`).
- **Fuente:** `PixelFont` (`Sonic_Advanced_2.ttf`), definida en `body`.

### 7.2 x2 (`combo_logic.js:26-38`): `piecePlayed.x2 === true`
1. `"+" + total` y `comboAnimation`.
2. **+400 ms:** sonido `x2effect` (`../sounds/effects/state_effects/x2_sound.wav`), `currentTime=0`, sin tocar el volumen.
   - Texto `"x2"` y clase `x2text` (`font-weight bold; animation: rainbowText 0.2s infinite linear`; colores red→violet; `game_scene.css:1003-1006`, `:1030-…`).
3. **+300 ms:** muestra el total nuevo `"+" + total` y quita `x2text`.
- El viejo duplicaba **todo** el combo. Con D1 solo se duplica la ficha: muestra primero `+(total - points/2)` y después `+total`, usando `points` del evento.
- **Ficha x2 en mesa:** clase `x2h` = `animation: rainbow 0.5s infinite linear` (hue-rotate 0→360° con `saturate(2)`, `game_scene.css:998-1001`, `:1013-1028`).

### 7.3 Bip por ficha
- `bip{bipCounter}` (`bip1`…`bip7`, `../sounds/effects/bips/Bip.mp3`, `Bip2.mp3`…`Bip7.mp3`): **volumen 0.2**, `currentTime=0` (`combo_logic.js:18-21`).
- Suena el nivel **anterior** a la subida de esta jugada, así que el tono sube con la intensidad.

### 7.4 Niveles de intensidad (`combo_logic.js:47-121`)
- Solo se evalúa si a la mano le queda más de 1 ficha (`dadosRestantes > 1`). En el modelo: `hand.length + hidden.length > 1` después de jugar.
- **Fórmula:** `estimate = score.player * betCombo` (`betCombo` = 0.5, `config.betCombo`), comparado con `cash` (`playerHP`).
- Los `if` van encadenados, así que en una sola jugada se pueden subir varios niveles, en orden, con sus esperas.

| Umbral (`estimate >`) | Nivel | Clase en `<body>` | Música | Viñeta `#vignetteScreen.style.opacity` |
|---|---|---|---|---|
| 10 % cash | 1→2 | `shake2` | – | – |
| 20 % | 2→3 | `shake3` | – | – |
| 30 % | 3→4 | `shake4` | `bmusic` 0.10, `bmusic_effects` 0.15 | 0 → 0.25 en pasos de 0.05 cada **100 ms** |
| 40 % | 4→5 | `shake5` | 0.15 / 0.30 | 0.3 → 0.45, 100 ms por paso |
| 50 % | 5→6 | `shake6` | 0.05 / 0.5 | 0.5 → 0.65, 100 ms por paso |
| 60 % | 6→7 | `shake7` | 0 / 0.7 | 0.7 → 0.95, 100 ms por paso; luego **3700 ms** y `impactBass.pause()` |

- **Nivel 7, además:**
  - `#negativeScreen.style.display="block"`;
  - `impactBass` (`../sounds/effects/bips/impact_bass.wav`) con `currentTime=0`, `play()`.
- **`.negativeScreen`** (`game_scene.css:878-890`, `:903-912`):
  - `backdrop-filter: invert(1)`, `z-index 100`, `1980×1080`;
  - `animation: expandCircle 3s ease-out forwards`: un `clip-path circle` de 0 % a 150 % desde el centro;
  - es decir, un círculo de negativo que se expande.
- **`.vignetteScreen`** (`:892-901`): `radial-gradient(circle, transparent 20%, rgba(0,0,0,.7) 70%)`, `z-index 101`, `opacity 0` inicial.
- **Shakes** (`:914-990`):
  - `shakeN` = `animation: shakeN 0.5s infinite`, con `translateX ±(0.5·N)px` y `rotate ±(0.2…1.5)deg`;
  - shake2: ±1 px / 0.4°; shake7: ±3.5 px / 1.5°;
  - las clases **se acumulan** en `body`; gana la de número más alto porque está después en el CSS;
  - `shake1` nunca se usa.
- **Música:**
  - `bmusic` = `bmusic1` o `bmusic2`, y `bmusic_effects` = `bmusic{n}_effect` (elegida al azar, `game_root_loader.js:16-33`);
  - base: `bmusic` 0.3 y `effects` 0, ambas en loop.
  - Es un crossfade a la versión "con efectos" de la misma pista.
- **Reset al cerrar la mano** (`turn.js:26-50`, en `handEnded`):
  - `bmusic` 0.3 y `effects` 0, `bipCounter=1`, viñeta a opacidad 0;
  - quitar `shake1..7` de `body` y `negativeScreen.display="none"`;
  - después (`turn.js:83-87`): `combo.innerText=""` y quitar `comboAnimation`;
  - antes, `gains()` añade `fadeOut` a `#combo` (`roundGains.js:4`).

---

## 8. lastBurn (`pieceBurned{cause:'lastBurn'}`), `box_logic.js:86-130`

Si queda exactamente 1 ficha:
1. **+1500 ms:** `fireBurn` con volumen 0.4.
2. `#objectContainer.src = ../sprites/objects/rompendose.png`.
3. **+700 ms:** vuelve a `../sprites/objects/lastBurn.png`.
4. **+100 ms:** quita la ficha de la mano con `remove()`, sin animación de quemado.

---

## 9. Posición de la cadena en la mesa (fórmula visual)

### Constantes
Se calculan con `screenX` = ancho de pantalla (`screen_resolution.js:100-103`):
- `minmax = floor(screenX*218/1920)`, que son 218 px a 1920;
- `D = floor(screenX*450/1980)`, que son 436 px a 1920.

### `#manoJugada`
- **Base** (`game_scene.css:312-323`):
  - `position:absolute; display:grid; grid-auto-flow:dense`;
  - `transition: margin-left 0.5s ease`;
  - `filter: drop-shadow(-5px 2px 5px rgba(0,0,0,.397))`.
- **Escalado** (`screen_resolution.js:22-24`):
  - `top = X*500/1920`;
  - `margin-left = X*(-500)/1080`; el `/1080` es una errata del original;
  - `width = X*300/1920`.
- **Padre:** `body`, que es flex con `justify-content:center; align-items:flex-end` (`game_scene.css:76-90`).
  - Al ser absoluto, su posición estática queda centrada.
  - Por eso cada `-D` de `margin-left` mueve la mesa unos **D/2 ≈ 218 px**, es decir, una columna.

### `.dadoJugado` efectivo
La regla CSS se reescribe entera en `screen_resolution.js:81-93`:
- `width X*73/1920`, `height X*39/1920`, `margin-left X*(-60)/1920`;
- `transform: scale(210%)`, `image-rendering: pixelated`;
- sin selección ni arrastre.

El `scale: 225%` de `game_scene.css:325` se pierde al reescribir la regla. Por eso el volteo inline es `scale(2.1) scaleX(-1)`: repite el escalado y añade el espejo.

### Al añadir la ficha k-ésima a la mesa
La ficha inicial es k=1 (`game_root_loader.js:148-156`).
- `gridTemplateColumns = repeat(k, minmax({minmax}px, 1fr))` (al momento);
- tras 200 ms (la ficha inicial lo hace al momento): `marginLeft = -k·D` px.
- Resultado: la cadena crece hacia la derecha en columnas de ~218 px que se solapan un poco por el `margin-left` negativo. La mesa se desliza a la izquierda una columna por ficha (0.5 s ease), así que la última ficha queda siempre en el mismo punto de la pantalla.

**Vista nueva:**
- Deriva `k = board.length` tras cada evento que cambie la mesa: `startPiece`, `piecePlayed` (salvo `c`), `bottlePiece`, `ratPiecePlayed` y `tntRemoved`.
- Aplica las dos propiedades.
- El scroll fuera de pantalla antes de la caja usa `marginLeft = -k·D - screenX` (`box_logic.js:149`); es de otra área.

### Ficha inicial (`startPiece`)
`game_root_loader.js:135-170`, 1000 ms tras cargar:
- `hdado{id}.png`, clase `dadoJugado {id}`, sin volteo;
- `sonidoSeleccion` y desplazamiento inmediato.

---

## 10. Sprites: resumen

- **Mano (vertical):** `../sprites/dados/dado{id}.png` si es normal (`id` de 2 caracteres), si no `.gif`.
  - Existen `dado00c.gif` y `dado00e.gif`, `dado0{1-6}{f,n,p}.gif` y `dado{12,16,23,34,56}t.gif`.
- **Mesa (horizontal):** `../sprites/dados_h/hdado{id}.png` si es normal, si no `.gif`.
  - **No existe `hdado00c`**: la cerveza nunca va a la mesa.
  - Existe `hdado00e.gif`.
- **Volteo:** solo con `transform: scale(2.1) scaleX(-1)` inline. No hay rotaciones.

## 11. Hover e infoBox (contexto; se ocultan al jugar)

Definido en `game_root_loader.js:178-272`.

**`mouseenter`:**
- `#infoBox`: `display:block`, `left = rect.left-30` (o `-60` en las especiales), `top = rect.top-100`.
- Sonido `sonidoHoverDado` (`dominoHover.mp3`, `currentTime=0`).

**Por tipo:**

| Tipo | Sonido | Texto |
|---|---|---|
| `f` | `fireHover`: vol 0.6, **loop** | `"It burns!"` |
| `n` | `magneticHover`: vol 0.4 | `"It attracts odd stuff..."` |
| `p` | `magneticHover`: vol 0.3 | `"Even you can use it..."` |
| `t` | – | `"It seems to not exist..."` |
| `e` | `tntHover`: vol 0.3 | `"It explodes!"` |
| `c` | – | `"Hell yeah!"` |

**Detalles que se pierden fácilmente:**
- `.infobox` (`game_scene.css:542-555`): 3rem, blanco con sombra negra, fondo `rgba(0,0,0,.432)`, `pointer-events:none`.
- Tiene `transition: opacity 3s step-end`: **el texto aparece 3 s después** de entrar con el ratón. Es intencionado (un tooltip "tardío").
- **`mouseleave`:** pausa los 3 audios de hover, `opacity 0` y `display none`.

**Hover de la ficha en mano:** `.dado:hover` = `animation: flotar 0.6s ease-in-out infinite` (`translateY 0 → -10px`, `game_scene.css:291-309`).

**Mano (`#contenedor`):** `filter: drop-shadow(10px 15px 10px rgba(0,0,0,.397))`, grid con `gap` y `padding` X*10/1920 (`game_scene.css:140-151`, `screen_resolution.js:16-20`).
- `.dado`: 33×82 px con `scale: 260%`, `top:-40px`, `transition: transform 0.1s`.
- Al repartir: `dadoApear` = `ascender 0.1s` (`translateY 100px → 0` + fade).
- Sonido de reparto: `sonidoCreacionDados`; el código usa `sonidoCreacion`, de otra área.

## 12. Sonidos implicados (id → archivo, volumen)

| id | Archivo | Volumen | Cuándo |
|---|---|---|---|
| `sonidoSeleccion` | `sounds/dominoSelect.mp3` | 0.35 | Cada ficha puesta en mesa |
| `dragSound` | `sounds/dragSound.mp3` | 0.5 | Cuando la mesa se desliza |
| `sonidoErrorDado` | `sounds/errorSelected.mp3` | 0.2 | `invalid` |
| `bip1..7` | `sounds/effects/bips/Bip*.mp3` | 0.2 | Cada combo |
| `impactBass` | `sounds/effects/bips/impact_bass.wav` | sin tocar | Nivel 7 |
| `x2effect` | `sounds/effects/state_effects/x2_sound.wav` | sin tocar | Ficha x2 |
| `fireBurn` | `sounds/Especial_Pieces/fireBurn.mp3` | 0.4 | Quema por fuego o lastBurn |
| `tntHover` | `sounds/Especial_Pieces/tntHover.wav` | 1 | Mecha de la TNT |
| `tntBurn` | `sounds/effects/tntExplosion.wav` | 0.4 | Explosión de la TNT |
| `bottleDing` | `sounds/Especial_Pieces/bottleDing.wav` | 0.6 | Cerveza: inicio |
| `corkPop` | `sounds/Especial_Pieces/corkPop.wav` | 0.2 | Cerveza: +1000 ms |
| `drink` | `sounds/Especial_Pieces/drink.mp3` | 0.6 | Cerveza: +600 ms |
| `bmusic1/2` y `_effect` | `music/b_music*.flac` | ver §7.4 | Música e intensidad del combo |

Las rutas son relativas a `scenes/` (`../sounds/...`; definidas en `game.html:31-87`).


---

# ÁREA rata

# Turno de la rata: cómo se presenta en el 2D viejo

Este informe es para reimplementar la presentación en `view/dom/`. No he editado nada.

## 0. Resumen
- `mechanics/ia.js` (713 líneas) contiene **una sola función**, `turnoIA()`. Solo coloca fichas en `#manoJugada`, actualiza `#comboIA` y reproduce sonidos. A veces enciende `#negativeScreen`.
- **`ia.js` no toca** `#ratSiluete`, `#enemyText`/TTS, `#blackScreen`, `#filterScreen`, `#vignetteScreen`, `body.shakeN` ni el filtro SVG `#wave`/`#turbulence`. Su estado real está en la sección 6.
- Eventos del modelo que le corresponden, en este orden: `bell`, luego N × `ratPiecePlayed {id, flipped, points, ratScore}` y al final `ratTurnEnd {count, ratScore}`. Lo dispara la acción `pass`, al hacer clic en la campana `#passB`.
- **De las 713 líneas, unas 580 son 11 copias del mismo bloque** (líneas 84-131, 134-184, 186-236, 240-291, 293-342, 346-397, 399-448, 453-504, 506-555, 560-611 y 613-662). Las copias solo se diferencian en dos cosas:
  - la fórmula del id;
  - si añaden o no la transformación de volteo.

  Todo lo demás es idéntico. La vista nueva lo reduce a una función, `animateRatPiece(ev)`.

## 1. La campana (`bell`) y el arranque del turno
`mechanics/hand_UI.js:31-52`:
- **Condición:** solo responde si `turno==1`. Al hacer clic se ejecuta `bellTouched=true`, `turno=0` y `comboNumber=0`.
- **t=0:** `#passB.src = "../sprites/UI/buttons/timbre.gif"` (campana animada).
- **t=100 ms:** `#ding.play()`, que es `../sounds/timbre.wav` (volumen por defecto, nunca se toca).
- **t=1000 ms:** `#passB.src = "../sprites/UI/buttons/timbre.png"` y se llama a `turnoIA()` sin `await` ni más pausa.
- La campana está en `scenes/game.html:196`: `<img id="passB" class="passB">`. El estilo `.passB` (`CSS/game_scene.css:359`) se reescribe en `screen_resolution.js:67-80` con `transform: scale(390%)`.
- Hay una línea comentada, `//TTS(...)` (`hand_UI.js:48`). **No hay diálogo de la rata al pasar.**

## 2. Inicio de `turnoIA()` (`ia.js:15-30`)
- `#comboSound.volume = 0.7` (l.17-18). **No llega a sonar en todo el turno**, así que es código muerto.
- `#dragSound.volume = 0.5` (l.20-21).
- `turno = 0`.
- `contenedor.style.pointerEvents = "none"` (l.30) bloquea los clics en las fichas de la mano (`#contenedor`).
  - **No bloquea** `#taptap` (doble clic para robar), `#objectContainer` ni el menú de pausa.
  - `#passB` no se bloquea con CSS, pero sí lógicamente, porque `turno==0`.
  - En la vista nueva conviene bloquear todo el input mientras haya una animación en cola.
- No hay espera inicial: la primera ficha aparece justo al terminar la campana.
- Las líneas 32-67 deciden cuántas fichas juega la rata. Eso ya es `game/rat.js` y la vista lo recibe como N eventos.

## 3. Colocación de cada ficha de la rata (evento `ratPiecePlayed`)
Este es el bloque que se repite 11 veces. Lo cito con la rama `case 1` (l.84-131) y la rama con volteo `case 2` (l.134-184).

### 3.1 Elemento creado
- `const img = document.createElement('img')` (l.80), que se añade con `appendChild` al final de `#manoJugada` (l.93).
  - `#manoJugada` está en `game.html:173` y es un `div` sin clase.
- **src:** `` `../sprites/dados_h/hdado${id}.png` `` (l.89, 139, 192...).
  - Siempre es **`.png` de `dados_h`** (horizontal). La rata nunca usa `.gif`, ni fichas especiales, ni x2.
  - `id` es el id canónico con la cara menor primero: `11`, `12`… `66`. Coincide con `ev.id` del modelo (`inventPiece` en `game/pieces.js:69-73` devuelve `${lo}${hi}`).
- **className:** `` `dadoJugado h${id}` `` (l.91), por ejemplo `"dadoJugado h34"`.
  - Ojo: la ficha inicial de la partida usa `` `dadoJugado ${id}` ``, **sin la `h`** (`scene_scripts/game_root_loader.js:149`).
- **Volteo:**
  - Si la cara de salida es menor que la de entrada (`segunda < caraNecesaria`), se pone el estilo inline `img.style.transform = "scale(2.1) scaleX(-1)"` (l.143, 250, 356, 463, 570).
  - Si no, no hay `transform` inline y manda el CSS `.dadoJugado { transform: scale(210%) }`.
  - Es exactamente `ev.flipped` (`exit < entry` en `game/pieces.js:72`). Los dobles nunca se voltean.
  - Sentido: el sprite `hdadoAB` dibuja A a la izquierda. La cadena crece hacia la derecha, así que la cara que encaja debe quedar a la izquierda; por eso se voltea cuando la de entrada es la mayor.

### 3.2 Secuencia temporal por ficha (idéntica en las 11 copias)
**t=0:**
- se añade el `<img>`;
- `sonidoSeleccion.currentTime=0; sonidoSeleccion.play()` (l.94-95). Es `#sonidoSeleccion` = `../sounds/dominoSelect.mp3`, a volumen 0.35 (`game_root_loader.js:124-126`);
- `#manoJugada.style.gridTemplateColumns = repeat(${dadosJugados+1}, minmax(${minmax}px, 1fr))` (l.96). La cuenta ya incluye la ficha nueva.

**`await esperar(200)`** (l.97).

**t=200:**
- `dragSound.currentTime=0; dragSound.play()` (l.98-99). Es `#dragSound` = `../sounds/dragSound.mp3`, a volumen 0.5;
- `#manoJugada.style.marginLeft = ${desplazamientoManoJugada}px` (l.100), y después `dadosJugados++` y `desplazamientoManoJugada -= desplazamientoManoJugadaOld` (l.101-102). La mesa se desliza con `transition: margin-left 0.5s ease` (`game_scene.css:321`);
- **bip ascendente** (l.105-108): `#bip${bipCounter}` con volumen 0.2 y `currentTime=0`.
  - `bip1`…`bip7` = `../sounds/effects/bips/Bip.mp3`, `Bip2.mp3`…`Bip7.mp3` (`game.html:79-85`).
  - Luego `bipCounter++` (l.116); si pasa de 7 vuelve a 1 (l.118-120);
- **`#comboIA`** (l.110-114): `damageComboIA += caraNecesaria` (la cara de entrada, `ev.points`). Después:
  - `comboIA.textContent = "+" + damageComboIA`, con el formato exacto **`+N`** (N es el acumulado de la mano, `ev.ratScore`);
  - `comboIA.classList.add("comboAnimation")`;
- **Pantalla negativa** (l.122-126): si **tras** el incremento `bipCounter == 7`, entonces `negativeScreen.style.display="block"` y `impactBass.currentTime=0; impactBass.play()`.
  - `#impactBass` = `../sounds/effects/bips/impact_bass.wav`, a volumen 1.
  - En esta rama **no se pausa nunca** (en la del jugador sí: `combo_logic.js:117-118`).
  - Tampoco hay viñeta, ni shake, ni cambio de música.
  - `negativeScreen` aquí no está declarada: resuelve al elemento por id global (`window.negativeScreen`).

**`await esperar(350)`** (l.130).

**Total: 550 ms por ficha.** Con N fichas, el turno dura N×550 ms, más los 1000 ms de la campana. No hay pausa extra después de la última ficha.

### 3.3 Geometría del desplazamiento
La calcula `screen_resolution.js:100-103`:
- `minmax = floor(screenX*218/1920)`: unos 218 px por columna a 1920;
- `desplazamientoManoJugadaOld = floor(screenX*450/1980)`: unos 436 px;
- el desplazamiento empieza en `-Old` y cada ficha (incluida la inicial) lo baja otro `-Old`.

`#manoJugada` es `position:absolute`, hijo de un `body` flex con `justify-content:center`. Por eso cada −436 px de margen mueve la caja unos −218 px, una columna. **Efecto visual:** la cadena se desplaza una ficha a la izquierda con un deslizamiento de 0,5 s y la ficha nueva queda más o menos en el mismo punto de la pantalla.

Estilos de `#manoJugada` (`game_scene.css:312-323`):
- `top:500px` (se reescala);
- `display:grid; grid-auto-flow:dense`;
- `filter: drop-shadow(-5px 2px 5px rgba(0,0,0,.397))`.

Estilos de `.dadoJugado`:
- en CSS (l.325-348): `73×39px`, `scale:225%`, `transform:scale(210%)`, `margin-left:-20px`, `pixelated`;
- **pero** `screen_resolution.js:81-93` reescribe la regla entera: `width 73*sx/1920`, `height 39*sx/1920`, `margin-left -60*sx/1920`, `transform: scale(210%)`. Con eso se pierde `scale:225%`. Lo que manda es la versión reescrita, y las fichas se solapan con margen negativo.

### 3.4 `#comboIA` (contador de la rata)
- Está en `game.html:176`: `<div id="comboIA" class="contadorComboIA">`, justo después de `#manoJugada`.
- `.contadorComboIA` (`game_scene.css:392-403`):
  - `font-size:3rem; color:white; text-shadow:4px 4px 0 #000`;
  - `background-color: rgba(162,35,77,.555)`: granate, frente al azul del `#combo` del jugador;
  - `box-shadow: rgba(0,0,0,.582) 0 3px 2px; padding:0 10px; position:absolute`.
- Posición inline (`screen_resolution.js:30-31`): `margin-bottom: 650*sx/1920 px; margin-left: -1100*sx/1920 px`. Queda encima de la mesa, a la izquierda; el `#combo` del jugador está a 420.
- `.comboAnimation` (l.405-407): `animation: subirYFadeIn .6s ease-out forwards, vibrarCombo .2s infinite`.
  - `subirYFadeIn` (l.429-439) va de opacidad 0 a 1 y de `translateY(20px)` a `0`.
  - `vibrarCombo` (l.441-461) hace un temblor horizontal de ±2 px, infinito.
  - **Detalle que se pierde fácil:**
    - las dos animan `transform`, así que gana `vibrarCombo` y solo se ve el *fade-in* de opacidad más el temblor;
    - `classList.add` es idempotente, así que el *fade-in* solo se reproduce la **primera** vez en la mano. En las fichas siguientes solo cambia el texto y el número sigue vibrando.
- Antes de la primera ficha, el div está vacío: altura 0, invisible.
- **Ciclo de vida (fuera de `ia.js`):**
  - al cerrar la mano, `roundGains.js:3` añade `fadeOut` (2 s, `game_scene.css:463-475`);
  - después `roundGains.js:135-136` y `turn.js:84-85` vacían el texto y quitan `comboAnimation`;
  - `turn.js:5` quita `fadeOut` al repartir.
  - Mientras dura la mano, el `+N` de la rata **se queda visible y vibrando**, también durante los turnos del jugador.

### 3.5 Interacción con la "intensidad" del combo del jugador
`bipCounter` es compartido.
- El combo del jugador lo sube de 1 a 7 según el dinero estimado (`combo_logic.js:57-119`) y añade a la vez `body.shakeN`, la viñeta y el volumen de `bmusic_effects`.
- La rata **sigue la escala de bips desde donde la dejó el jugador**. Solo puede llegar a 7, y con ello a la pantalla negativa, si el jugador ya la había subido: con 5 fichas como máximo desde 1, no pasa de 6.
- Al terminar el turno, `bipCounter = 1` (`ia.js:703`), pero:
  - **no se quitan** las clases `shakeN` del `body`, ni la viñeta, ni `#negativeScreen`;
  - eso solo se resetea al cerrar la mano (`turn.js:36-52`);
  - el `expandCircle` del negativo (3 s, `clip-path` de 0 a 150 %, `backdrop-filter: invert(1)`, z-index 100, `game_scene.css:878-913`) se reproduce al pasar de `display:none` a `block`. Si ya estaba en `block`, no se repite.

La vista nueva tiene que decidir si conserva este acoplamiento. El modelo no emite nada sobre la intensidad: es puro "juice" de la vista.

## 4. Fin del turno: devolver el control (evento `ratTurnEnd`)
`ia.js:702-710`, inmediatamente después del último `esperar(350)`:
- `turno = 1` y `bipCounter = 1`;
- `contenedor.style.pointerEvents = "auto"`;
- `lose()` (`scene_scripts/lose.js:3-10`): solo actúa si `playerHP<=0`. En el turno de la rata el dinero no cambia, así que en la práctica no hace nada. **No tiene equivalente en `ratTurnEnd`.** La derrota llega con `lost`.
- `if (leerDatos() < playerHP) guardarDatos(playerHP)`: guarda el récord en `localStorage` (`player_data_Script.js`). En el modelo eso es `recordUpdated`. La vista no debe hacerlo aquí.
- **No hay** texto, sonido ni efecto de "tu turno". **No** se cierra la mano ni se llama a `checkIfRoundWin`: el jugador sigue en la misma mano (igual que el modelo: `pass` deja `phase` en `playerTurn`).
- Las líneas 670-701 son **código muerto comentado** (la rata quitaba dinero al jugador): `hpLoss` con `fadeOut`, `#loseHP.play()`, texto `` `CASH ${playerHP}$` ``, `vibrarHpLoss` 200 ms y espera de 1000 ms. No hay que reproducirlo aquí; ese efecto vive ahora en `gains()`.
- También son muertas las variables `hpLoss`, `damageDealt`, `color` y `comboSound`, y el `comboNumber++` (nadie lo lee en la presentación).

## 5. Línea temporal completa de un `pass` con N fichas
| t (ms) | Qué pasa |
|---|---|
| 0 | clic en `#passB`, que pasa a `timbre.gif` (`bell`) |
| 100 | suena `#ding` |
| 1000 | `#passB` vuelve a `timbre.png`; se bloquea `#contenedor` |
| 1000 + 550·i | ficha i: `<img>` + `sonidoSeleccion`, columnas del grid |
| 1000 + 550·i + 200 | `dragSound`, deslizamiento de margen (0,5 s), `bip{k}`, `#comboIA` = `+ratScore`, y negativo + `impactBass` si k llega a 7 |
| 1000 + 550·N | `ratTurnEnd`: se desbloquea la mano, `bipCounter=1` |

## 6. Elementos de la rata y efectos que NO usa `ia.js`
- **`#ratSiluete`** (`game.html:119`): `<img src="../sprites/rat/rat_siluete.gif">`. Existe también `sprites/rat/rat_siluete.png`.
  - CSS `.ratSiluete` (`game_scene.css:806-815`): `243×154px; scale:300%; top:150px; opacity:.5; z-index:5; display:none`.
  - **Ningún script lo muestra nunca**: es un recurso sin usar.
- **`#enemyText`** + `TTS(text)` (`mechanics/TTS.js:1-82`): efecto máquina de escribir.
  - Pone `enemyText.style="display:block !important"` y suena `#ruido` (`../sounds/TTS/ruido.wav`) en bucle, a volumen 1.
  - Añade un carácter cada 100 ms; los espacios van como `&nbsp;`.
  - Al acabar, `ruido.pause()`, espera 3000 ms, vacía el texto y vuelve a `display:none !important`.
  - Los blips por letra (`beeep`, `peeppop`, `tantantun`, `tiiun`, `tintintun`, `tuun`, `tuuntuun`, a volumen 0.1) están comentados (l.40-73).
  - CSS `.enemyText` (l.795-804): `2.5rem`, fondo negro, color `#a1234d`, `padding:10px`, `z-index:6`, `top:10px`, absoluto.
  - **Llamadas activas:** solo `box_logic.js:168`, `TTS("Pick an item...")`.
  - Muertas: `cards_logic.js:16` (la función `cardsLogic` no se llama), `story/IA_response.js` (`iaTalk` no se llama) y `hand_UI.js:48` (comentada).
- **`#blackScreen`** (`.blackScreen`, l.745-751: negro, `z-index:5`): solo es una cortina de carga; `screen_resolution.js:106-107` la oculta. No pertenece al turno.
- **`#filterScreen`** (l.584-604, oscurecimiento `subirOpacidad` 0,5 s): solo se usa en `gains()` y en las cajas. No pertenece al turno.
- **`#vignetteScreen`** (l.892-901, gradiente radial, `z-index:101`): la sube solo el combo del jugador (`combo_logic.js`). La rata no la toca.
- **Filtro SVG `#wave`/`#turbulence`** (`game.html:18-26`, `baseFrequency="0.00"`, `scale="15"`): está referenciado en `body { filter:url(#wave) }` (`game_scene.css:91`), pero **la línea siguiente, `filter: saturate(1.5)`, lo anula**. Ningún script cambia `#turbulence`. Hoy es un efecto muerto; lo único que se ve es `saturate(1.5)` en toda la página, más el overlay `.crt` con `flicker`.

## 7. Recomendación para unificar en la vista nueva
Una sola función `animateRatPiece({id, flipped, points, ratScore})` que haga:
1. Crear un `img.dadoJugado` con `src = ../sprites/dados_h/hdado${id}.png` y, si `flipped`, el estilo `scaleX(-1)` sumado a la escala base.
2. Añadirlo, reproducir `sonidoSeleccion` y ampliar el grid.
3. Esperar 200 ms.
4. Reproducir `dragSound`, deslizar la mesa una columna y reproducir `bip{k}`; poner `#comboIA` = `+${ratScore}` con `comboAnimation`; si k==7, encender el negativo y `impactBass`.
5. Esperar 350 ms.

Al recibir `ratTurnEnd`, reiniciar k=1 y reactivar el input.

La ficha de la rata se pinta igual que cualquier ficha normal del tablero en horizontal. Conviene compartir el renderizador de `board[]` (`owner:'rat'`) con el de las fichas del jugador y la inicial, con la única diferencia de la clase `h${id}`, que nadie lee en CSS.

Archivos citados (en `C:/Users/anton/pardelant/proyectos_random/KILLDOMINO/killdomino/`): `mechanics/ia.js`, `mechanics/hand_UI.js`, `mechanics/combo_logic.js`, `mechanics/turn.js`, `mechanics/roundGains.js`, `mechanics/TTS.js`, `scene_scripts/lose.js`, `scene_scripts/game_root_loader.js`, `screen_resolution.js`, `data/global_variables.js`, `scenes/game.html`, `CSS/game_scene.css`, `game/rat.js`, `game/pieces.js`.

---

# ÁREA turno

# Presentación del 2D viejo: turno, campana, robar, fin de mano y ganancias

No he editado nada. Las rutas de sprites son relativas a `scenes/`, es decir, `../sprites/...`. Las coordenadas están pensadas para 1920x1080; `screen_resolution.js` las reescala a mano.

## 0. Diseño base (scenes/game.html, CSS/game_scene.css)
- **`body`** (css:78-102): flex con `justify-content:center` y `align-items:flex-end`, fondo negro, `font-family:'PixelFont'` (`fonts/Sonic_Advanced_2.ttf`), `filter: saturate(1.5)`, `image-rendering:pixelated`, `user-select:none` y **`cursor:none`**. Encima hay un overlay `.crt` con `@keyframes flicker` (css:13-76).
- **Barra inferior, en flujo, de izquierda a derecha:**
  1. `#vidaJugador` ("CASH 100$", game.html:181).
  2. `#contenedor`, la mano: grid `repeat(10,1fr)`, 1000px de ancho y `drop-shadow` (css:140-151).
  3. `#contadorFichas` (`<h1 class="fichasRestantes">3/3</h1>`, game.html:193; css:351-357: 2rem, blanco, sombra 2px negra).
  4. `#passB`, en absoluto con `margin-left:1500px`.
- **`#taptap`** (`div.taptapC`, game.html:164; css:534-538): absoluto de 100vw x 100vh, detrás de la mano. Es la "mesa" que recibe el doble clic.
- **`#ratHp`** (`div.rathp`, game.html:167; css:574-582): absoluto, `margin-bottom:900px` y `margin-left:1600px` (arriba a la derecha), 3rem, color `rgb(235,229,171)`, sombra 4px. Al cargar, `start.js:1` pone el texto `` `BET ${maxBet}$` ``.

## 1. Cursor propio
- **Elemento:** `<img id="cursor" src="../sprites/UI/cursors/Cursor.png" class="cursor">` (game.html:92). CSS `#cursor` (css:127-137): absoluto, 32x32, `pointer-events:none`, `z-index:1000`, pixelated.
- **Movimiento** (hand_UI.js:12-16): en `document` `mousemove`, `left = e.pageX px` y `top = e.pageY px`. El punto activo es la esquina superior izquierda del sprite.
- **Clic en cualquier sitio** (hand_UI.js:18-23):
  - `src = ../sprites/UI/cursors/click.gif`;
  - `esperar(400)`;
  - vuelve a `Cursor.png`.
  - Un doble clic lo dispara dos veces.
- **Solo hay dos sprites** (`sprites/UI/cursors/`: `Cursor.png` y `click.gif`). No hay cursor distinto al pasar por encima de nada.
- **Detalle que se pierde fácil:** `.passB` (css:359-376), `#nextStage:hover` (css:669-673) y `.objectsBox` (css:817-824) tienen `cursor:pointer`. Como el `body` usa `cursor:none`, sobre la campana, el botón NEXT y la caja aparece **también la mano del sistema** junto al cursor propio. Parece no intencionado: decidir si se reproduce.

## 2. Hover sobre fichas de la mano y `#infoBox`
- **Código:** `hoverFunctions()` en scene_scripts/game_root_loader.js:174-274. Se llama al final de `randomizeHand`.
- **Disparador:** `mouseenter` y `mouseleave` en cada `.dado` de la mano. Es solo input, sin evento del modelo. El tipo se saca del 3.er carácter de la última clase (`id[2]`).
- **`mouseenter`:**
  - `#infoBox.style.display="block"`, con `left = rect.left - 30px` y `top = rect.top - 100px` (rect de la ficha) (:189-194).
  - Siempre suena **`sonidoHoverDado`** (`sounds/dominoHover.mp3`, volumen por defecto 1), con `currentTime=0` (:197-198).
  - Según el tipo (:209-261). Salvo en `f`, el `left` pasa a `rect.left - 60px`:

| tipo | sonido extra (volumen, loop) | texto exacto |
|---|---|---|
| `f` fuego | `fireHover` 0.6, loop=true | `It burns!` |
| `n` imán impar | `magneticHover` 0.4, loop=false | `It attracts odd stuff...` |
| `p` imán par | `magneticHover` 0.3, loop=false | `Even you can use it...` |
| `t` transparente | — | `It seems to not exist...` |
| `e` TNT | `tntHover` 0.3, loop=false | `It explodes!` |
| `c` cerveza | — | `Hell yeah!` |
| normal o x2 | — | ninguno: no toca la opacidad, así que la caja sigue invisible |

- **`mouseleave`** (:264-272): `fireHover.pause()`, `magneticHover.pause()` y `tntHover.pause()`; luego `infoBox.style.opacity="0"` y `display="none"`.
- **CSS `.infobox`** (css:542-555): absoluto, blanco, `text-shadow 4px 4px 0 #000`, `padding:10px`, `font-size:3rem`, fondo `rgba(0,0,0,0.432)`, `pointer-events:none` y `opacity:0`.
- **Detalle clave:** `transition: opacity 3s step-end`. **El texto aparece de golpe tras 3 s de hover**, no al instante. Al salir se oculta en el acto por `display:none`.
- **Animación de hover de la ficha:**
  - `.dado:hover` → `animation: flotar 0.6s ease-in-out infinite` (sube y baja 10px; css:291-310).
  - `.x2` → `rainbow 0.5s infinite` (`hue-rotate` 0→360 y `saturate(2)`).
  - `.x2:hover` → `rainbow` + `flotar` (css:993-1047).
- **Sonidos (game.html):** `sonidoHoverDado` → `sounds/dominoHover.mp3`; `fireHover` → `sounds/Especial_Pieces/fireHover.mp3`; `magneticHover` → `sounds/Especial_Pieces/magneticHover.mp3`; `tntHover` → `sounds/Especial_Pieces/tntHover.wav`.
- **`#infoBoxObjects`** (css:557-571): igual que `#infoBox`, con `margin-bottom:20vh`, `z-index:9` y `transition: opacity 0.5s step-end` (aparece a los 0,5 s). **Solo se usa al pasar por los objetos que ofrece la caja**, no por el objeto equipado (box_logic.js:237-292). Textos:
  - luck: `You are lucky! (Pasive)`
  - demon: `Six steps ahead. (Active)`
  - coin: `STONKS! (Pasive)`
  - blank: `You thought we havent white pieces huh. (Active)`
  - lastBurn: `Burn the lust idiot. (Pasive)`
  - mirror: `The reflections are gone... (Pasive)`
  - magnetic: `Change the polarity. (Active)`
  - tedTalk: `A very strange piece... (Pasive)`

## 3. Campana `#passB` (pasar)
- **Input:** clic en `#passB`. **Eventos del modelo:** `bell` y después los de la rata (`ratPiecePlayed`... `ratTurnEnd`).
- **Elemento:** `<img id="passB" src="../sprites/UI/buttons/timbre.png" class="passB">` (game.html:196). CSS (css:359-376): 94x63, absoluto, `margin-left:1500px`, `margin-right:-130px`, pixelated.
- **Secuencia** (hand_UI.js:31-52), solo si `turno==1`:
  1. `bellTouched=true`, `turno=0` y `comboNumber=0` (reinicia el contador de la cadena de combo).
  2. `src = ../sprites/UI/buttons/timbre.gif` (la campana se mueve).
  3. `esperar(100)`.
  4. `ding.play()`: `sounds/timbre.wav`, volumen por defecto 1, **sin** reiniciar `currentTime`.
  5. `esperar(900)`.
  6. `src = timbre.png`.
  7. `turnoIA()`.
- En total pasan unos **1000 ms** entre el clic y el primer movimiento de la rata.
- No hay feedback si no es tu turno: el clic se ignora en silencio.

## 4. Robar: doble clic en `#taptap`
- **Input:** `dblclick` en `#taptap` (toda la mesa salvo lo que tape: fichas, botones...). **Evento:** `pieceDrawn {uid}`. Si no quedan ocultas, el modelo emite `invalid` y la vista vieja no hacía nada (solo `console.log`, hand_UI.js:100-102).
- **Montaje** (hand_UI.js:59-66): `taptapTable.volume = 0.8` (`sounds/taptapTable.wav`).
- **Secuencia** (hand_UI.js:69-99):
  1. `taptapTable.play()`: el sonido de golpear la mesa dos veces.
  2. **`esperar(1000)`**.
  3. `sonidoSeleccion.play()`: `sounds/dominoSelect.mp3`, con volumen 0.35 fijado en game_root_loader.js:127.
  4. La ficha oculta `#dado{dadoInvisible}` (ids `dado8`..`dado10`, creadas ya con `display:none`) pasa a `style = "display:block !important"`. **Aparece de golpe**: no usa `dadoApear`, al contrario que el reparto. Ocupa su sitio en el grid de 10 columnas de `#contenedor`.
  5. `fichasContadas--` y `contadorFichas.innerText = ` `` `${fichasContadas}/3` ``: "3/3" → "2/3" → "1/3" → "0/3".
- **Al empezar mano**, `handReset` pone `"3/3"` (turn.js:11). En el modelo el denominador sale de `handDealt.hiddenCount` (config `hiddenSize: 3`).
- **El 2D viejo no comprobaba el turno** al robar; el modelo sí (`invalid`). Durante el fin de mano, `#taptap` y `#contenedor` tienen `pointerEvents="none"` (turn.js:28-29), y `handReset` los vuelve a `"auto"` (turn.js:17-18).

## 5. Objeto equipado: `#objectContainer` (`objectsLogic`, hand_UI.js:111-257)
- **Elemento:** `<img id="objectContainer" class="objectContainer">`. `boxLogic` lo **destruye y lo recrea** en cada caja (box_logic.js:212-232), así que los listeners viejos mueren.
- **CSS** (css:766-783): absoluto, `top:35vh`, `margin-left:60vw`, `z-index:4`, `scale:200%`, `animation: fadeIn 1.5s` (opacidad 0→1) y `display:none` por defecto. Se muestra con `style="display: block !important"`.
- **Sprites base al equipar** (box_logic.js:307-560): `objects/luck.png`, `demon.png`, `coin_s.png`, `blank_s.png`, `lastburn.png`, `mirror.png` y `magnetic_s.png`. Ojo: el archivo real es `lastBurn.png` (mayúscula); en Windows da igual.
- El tipo sale de la última clase de `objectContainer`: `objectContainer.classList.add("<id>")`.

| objeto | disparador | evento del modelo | presentación |
|---|---|---|---|
| **mirror** (pasivo) | `mouseenter` **una sola vez** (`once`) | ninguno | Tras 300 ms: `openClick.play()` y `src=objects/abrindose.png`. A los 1030 ms: `espello13.png`. A los 300 ms: `rompendose.png`. A los 50 ms: `brokenGlass.play()`. A los 400 ms: `espello28.png` (espejo roto, se queda así). Sonidos: `sprites/objects/sounds/open_click.mp3` y `broken_glass.mp3`. Código: :122-146. |
| **luck** (pasivo) | `mouseenter` una sola vez | ninguno | `src=objects/luckHover.png`, 800 ms y vuelve a `luck.png` (:214-228). |
| **coin** y **lastburn** (pasivos) | — | `coinBonus` (ver §7); lastBurn → `pieceBurned{cause:'lastBurn'}` | Sin interacción. |
| **blank** (activo) | clic (`once`) | `itemUsed{item:'blank'}` (y `wildUsed` al jugar) | Ver abajo. Código: :158-201. |
| **demon** (activo) | clic (`once`) | `itemUsed{item:'demon'}` + `piecesTransformed{cause:'demon', openEnd:6}` | `demonLogic` (box_logic.js:11-30): oculta `objectContainer` (`display:none !important`). Por cada ficha **visible** de la mano: `demonChange.play()` (`sounds/Objects/demon_6_change.wav`, vol 0.6, `currentTime=0`), `src=../sprites/dados/dado66.png` y `className="dado 66"` (pierde el x2). Espera 350 ms entre fichas. |
| **magnetic** (activo, uno por mano) | clic (`once`) | `itemUsed{item:'magnetic'}` + `piecesTransformed{cause:'magnetic'}` | Ver abajo. Código: :229-248. |

- **blank, secuencia:**
  1. `objectContainer` → `display:none !important`.
  2. `#contenedor.pointerEvents="none"`.
  3. Se crea `<img class="dadoJugado blank" src="../sprites/objects/hblank.png">` y se añade a `#manoJugada` (ficha blanca horizontal en la mesa).
  4. `sonidoSeleccion` desde 0.
  5. `#manoJugada.style.gridTemplateColumns = repeat(dadosJugados+1, minmax(minmax px,1fr))`.
  6. 200 ms.
  7. `dragSound` (`sounds/dragSound.mp3`, vol 0.5) y desplazar `#manoJugada.marginLeft` (`transition margin-left 0.5s`, css:312-323).
  8. `pointerEvents="auto"`.
- **magnetic, secuencia:**
  1. `src=objects/magnetic_on.png`.
  2. `turnOn.play()` (`sprites/objects/sounds/turn_on.mp3`) y `magnet` (`sprites/objects/sounds/magnet.wav`, **vol 0.02**).
  3. 520 ms.
  4. `magneticLogic()` (box_logic.js:33-84): por cada ficha **visible** `n`/`p`, `turnOnE.play()` (`turn_on_e.wav`, vol 0.6), 250 ms y cambio de `src` a `../sprites/dados/dado{XY}p.gif` o `n.gif` con su `className`.
  5. `src=objects/turned_on.png`.
  6. **Al cerrar la mano** (turn.js:123-132): `magnet.play()` (vol 0.02), `src=magnetic_off.png`, 700 ms, `src=magnetic_s.png` y se vuelve a armar el listener con `objectsLogic()`.
- **Diferencia con el modelo:** en el viejo, blank y demon ocultan el objeto y su listener es `once`, así que **no vuelven a aparecer** en toda la partida. El modelo (D19) permite blank **una vez por mano**: la vista debe volver a mostrar el objeto en cada `handDealt` si `item==='blank'`.

## 6. Fin de mano: `checkIfRoundWin()` (turn.js:26-186) + `gains()` (roundGains.js:1-161)
- **Disparo viejo:** cuando `dadosRestantes<=0`, tras jugar la última ficha (pieces_logic.js:471/849) o tras lastBurn (box_logic.js:128), sin `await`.
- **Eventos del modelo**, en el mismo lote que el último `piecePlayed`/`pieceBurned`:
  1. `handEnded {diff, clean, money}`;
  2. (`lost`) o bien `coinBonus{amount}`?;
  3. `recordUpdated{record}`?;
  4. `betWon{bet,betsWon}`*;
  5. `won`?
- Luego la fase pasa a `roundEnd`, que espera `ackRoundEnd` (el **NEXT**).

### 6a. Reinicio de efectos al instante (turn.js:28-52), t=0
- `#taptap` y `#contenedor` → `pointerEvents="none"`.
- `bmusic.volume=0.3` y `bmusic_effects.volume=0`: la capa "intensa" de la música, que sube con el combo, se silencia.
- `bipCounter=1`.
- `#vignetteScreen.style.opacity=0`: la viñeta radial (css:892-901, `z-index:101`).
- Se quitan las clases `shake1`..`shake7` del `body`: el **screen shake** del combo (css:914-991).
- `#negativeScreen.style.display="none"`: el filtro invertido con `backdrop-filter:invert(1)` y `@keyframes expandCircle 3s` (css:878-911).

### 6b. Pantalla de ganancias `gains()` (tiempos acumulados desde t=0)
1. **t=0**: `#combo` y `#comboIA` reciben `.fadeOut` (`@keyframes fadeOut 2s forwards`, css:463-475) (rG:3-4).
2. **t=500**:
   - **Música** (rG:7-21): a `bmusic1` **y** `bmusic2` se les pone volumen 0.5, 0.4, 0.3, 0.2 y 0.1, cada 200 ms (sin `await`). Primero sube de 0.3 a 0.5 y luego baja hasta 0.1 hacia t≈1300.
   - `#filterScreen.style='display: block !important;'` (rG:23-24). CSS `.filterScreen` (css:584-605): absoluto 1980x1080, `z-index:1`, `@keyframes subirOpacidad 0.5s` (fondo de `rgba(0,0,0,0)` a `rgba(0,0,0,0.842)`). Oscurece la pantalla y **tapa y bloquea los clics** en la mesa.
3. **t=1000**: `#gainsContainer.style='display: block !important;'` (rG:27-28). CSS `.roundGainsContainer` (css:607-615): absoluto, 20vw x 50vh, `z-index:2`, `margin-bottom:45vh` (centrado y alto). `mechanicalSound.volume=1` (`sounds/effects/mechanicalKey1.wav`).
4. **t=2000**: `#scoreContainer.innerText = "Player score: " + P + "\n Oponent score: " + R`.
   - Literal, con la errata **"Oponent"** y un **espacio al principio de la 2.ª línea**.
   - Si `P > R*5`, se añade `.comboAnimation` (`subirYFadeIn 0.6s` + `vibrarCombo 0.2s infinite`, css:405-461). **Nunca se quita**, así que en el viejo vibra también en las manos siguientes (bug).
   - CSS `.scoreText` (css:627-635): 3rem, blanco, centrado, sombra 4px.
   - `esperar(700)`.
   - **El modelo no da P y R** en `handEnded` (solo `diff`). La vista debe acumularlos de `piecePlayed.points` y `ratTurnEnd.ratScore` / `ratPiecePlayed.ratScore`, o leer `state.score` antes del `dispatch`, porque `endHand` los pone a 0.
5. **t=2700**:
   - **Si `clean`** (no se tocó la campana): `bonusAudio` desde 0 (`sounds/effects/bonus.wav`). `#bonusContainer.innerText = "¡BONUS x3 FOR CLEAN HAND!"`. CSS `.bonusText` (css:637-646): 3rem, `rgb(235,229,171)`, `animation: bounce 0.5s infinite` (bamboleo con rotación ±2°). `esperar(800)` y la máquina de escribir arranca en **t=3500**.
   - **Si no**, la máquina de escribir arranca en **t=2700**.
6. **Máquina de escribir** (rG:64-71 y 80-87):
   - Texto: `` `FINAL SCORE:\n ${S}` ``, con `S = diff*3` si `clean` y `S = diff` si no. En el modelo, `diff * cleanHandMultiplier`.
   - Por cada carácter: `mechanicalSound.currentTime=0`, `play()`, añadir el carácter a `#finalScoreContainer.innerText` y `esperar(130)`.
   - Duración: `(14 + String(S).length) × 130 ms`.
   - CSS `.fScoreText` (css:648-656): **5rem**, cian `rgb(172,245,245)`, centrado.
7. **+500 ms**: `#nextStageContainer.innerText = "CASH EARNED:\n " + S + " x " + betCombo + " = " + money + "$"`.
   - Ejemplo: `CASH EARNED:\n 12 x 0.5 = 6$`.
   - `betCombo` es 0.5, de `config.betCombo`.
   - En el viejo `money` podía tener decimales ("7.5$"). Con D2, `money` ya viene con `ceil` desde `handEnded.money`.
   - CSS `.damageText` (css:675-683): 3rem, **rojo `#a1234d`**, centrado.
8. **+500 ms**: `#nextStage.style='display: block !important;'`.
   - El botón es `<button id="nextStage">NEXT</button>` (game.html:156).
   - CSS (css:658-673): 2.5rem, `font-family:pixelFont`, texto negro sobre fondo blanco, `margin-left:150px`.
   - En `:hover` se invierte: texto blanco sobre negro, con `cursor:pointer`.
   - Listener `{once:true}`.

### 6c. Lo que hacía `checkIfRoundWin` sin esperar a NEXT (turn.js:63-183)
`gains()` termina en cuanto muestra NEXT, así que esto corre **detrás del overlay**. En el modelo todo esto ya va en el lote de eventos; la vista puede animarlo antes o después de NEXT, pero **las cajas y la mano nueva solo después de `ackRoundEnd`**.

1. **Dinero:** recorte a ≥0 y `#vidaJugador.textContent = ` `` `CASH ${playerHP}$` ``. El dinero ya incluye `money`.
2. **Derrota:** si `playerHP<=0` → `lose()` (scene_scripts/lose.js:3-10): **`esperar(2000)`** → `ipcRenderer.send('lose')`, y main.js:46-47 carga `scenes/lose.html`. La protección `loseTriggered` evita dispararla dos veces. Modelo: evento `lost`.
3. `#vidaJugador` recibe `.vibrarHpLoss` durante 200 ms (`vibrar 0.1s infinite`, ±5px en X; css:530-532 y 269-289). Después se quita `.fadeOut` a `#hpLoss` y se vacía su texto.
4. **`esperar(1500)`**: se vacían `#comboIA` y `#combo` y se les quita `.comboAnimation`.
5. **Moneda** (`coinEarnings`; modelo `coinBonus{amount}`) (turn.js:91-121):
   1. 300 ms; `#objectContainer.src = ../sprites/objects/coin_animation.png`.
   2. 200 ms; `moneyPig.play()` desde 0 (`sprites/objects/sounds/money_pig.mp3`).
   3. `#hpGain.textContent = ` `` `+${amount}$` `` con `.fadeOut`. CSS `.hpGain` (css:519-528): azul claro `rgb(138,207,219)`, 3rem, absoluto, `margin-bottom:60px`, `margin-left:-1350px` (sobre la caja CASH), `bounce 0.5s infinite`.
   4. 1000 ms; se quita `.fadeOut` y se vacía.
   5. `singleCoinSound` (`sounds/effects/singleCoinSound.wav`, **vol 0.9**, desde 0).
   6. Se suma la moneda; `src = coin_s.png`; `CASH ...$`.
   7. `#vidaJugador` recibe la clase **`hpGain`** durante 200 ms (destello azul). Como la clase lleva `position:absolute`, en el viejo CASH también "salta".
6. **Imán:** apagado (§5).
7. **Fichas ocultas no robadas:** se eliminan `#dado8`..`#dado10` según `dadosInvisiblesRestantes` (turn.js:135-148). En el modelo no hay evento: en `handEnded` la vista debe quitar las ocultas (`hidden=[]`).
8. **Victoria** (si `playerHP >= maxBet`; modelo `betWon` y `won`; turn.js:156-166):
   - `apuestasGanadas++`.
   - Si llega a 3: guarda el récord si es mayor (`guardarDatos`), **`esperar(2000)`** y `ipcRenderer.send('win')`, que carga `scenes/win.html` (main.js:41-42).
9. **Apuesta superada sin ganar** (turn.js:167-178):
   - `#objectContainer` → `display: none !important`.
   - `maxBet *= 50` (el modelo: `bet = floor(bet*1.5)`, inicial 200).
   - `#ratHp.innerText = ` `` `BET ${maxBet}$` ``.
   - `boxLogic()`: la caja cae, aunque queda tapada por `#filterScreen` hasta NEXT.
   - En el modelo puede haber **varios `betWon`** (D4): actualizar `BET` con el `state.bet` final y abrir una caja por cada uno.
10. **Si no**, `fixHandReset()`: `esperar(1600)` → `handReset()`.

### 6d. Pulsar NEXT (roundGains.js:100-160) = acción `ackRoundEnd`
1. Se vacían los 4 textos; NEXT, `#gainsContainer` y `#filterScreen` → `display: none !important`.
2. A `bmusic1`/`bmusic2` que estén sonando se les pone `volume=0.5`.
3. **`esperar(500)`**.
4. `#hpLoss` recibe `.fadeOut` y `textContent = ` `` `${money}$` ``.
   - Sin signo explícito: positivo "6$", negativo "-5$".
   - CSS `.hpLoss` (css:508-517): **rojo `#a1234d` siempre**, 3rem, absoluto sobre CASH (`margin-left:-1350px`, `margin-bottom:60px`), `bounce`.
5. **`esperar(300)`**; `loseHP.play()` (`sounds/effects/loseHP.mp3`); `CASH ${playerHP}$`; `.vibrarHpLoss` 200 ms; se quita `.fadeOut` y se vacía `#hpLoss`.
6. Se vacían `#combo` y `#comboIA`.
7. **No reproducir:** en el viejo NEXT volvía a borrar `#dado8`..`#dado10` y a hacer `turnObject++` (código duplicado de turn.js). Si la mano nueva ya se había repartido, **borraba sus fichas ocultas**, y si no, lanzaba un `TypeError`.
8. **Después de `ackRoundEnd`:**
   - si hay `pendingBoxes`, llega `boxOpened{offer}` → animación de caja (box_logic.js:143+, el área de cajas);
   - al elegir objeto (`pickItem`) en el viejo se llamaba `fixHandReset` (box_logic.js:295): **1600 ms** y luego `handReset`;
   - si no hay caja, llega `handDealt` directamente.

### 6e. Mano nueva: `handReset()` (turn.js:2-19), evento `handDealt`
1. Se quita `.fadeOut` a `#comboIA` y `#combo`.
2. **`esperar(500)`**.
3. `#contadorFichas` = `"3/3"` y `#contenedor.style.gridTemplateColumns = "repeat(10, 1fr)"`.
4. `randomizeHand()`, sin `await` (game_root_loader.js:40-118):
   1. `esperar(1000)`.
   2. Por cada ficha visible (índices 0..6): `<img id="dado{n}" class="dado {id} dadoApear">` con `src` `../sprites/dados/dado{id}.png` (id de 2 caracteres) o `.gif` (especial).
   3. `esperar(100)`, se quita `dadoApear` (`ascender 0.1s`, sube 100px con fade) y suena `sonidoCreacionDados` (`sounds/dominoCreated.wav`, vol 0.5).
   4. `esperar(200)` por ficha.
   5. Las 3 ocultas (índices 7..9) se crean con `display:none` y también `esperar(200)` cada una.
5. `#taptap` y `#contenedor` → `pointerEvents="auto"`.

## 7. Dinero, apuesta y récord
- **`#vidaJugador`** (`div.vidaJugador`, css:477-486): 3rem, color `rgb(235,229,171)`, sombra 4px, `padding:20px`, **`animation: bounce 0.5s infinite`** (bamboleo permanente con rotación ±2°). Formato siempre `` `CASH ${n}$` ``.
  - `.vibrarHpLoss` (pérdida o cambio) dura 200 ms.
  - `hpGain` (moneda) dura 200 ms.
- **`#hpLoss` y `#hpGain`:** textos flotantes sobre CASH con `fadeOut 2s`. El viejo los vacía antes de que termine el fade (a los 200 o 1000 ms).
- **`#ratHp`:** `` `BET ${bet}$` ``. Solo cambia al superar una apuesta (turn.js:176-177).
- **El turno de la rata ya no toca CASH:** el bloque de daño de ia.js:670-700 está comentado.
- **Récord** (player_data_Script.js:1-7):
  - Escritura: `localStorage.setItem('data', JSON.stringify(n))`.
  - Lectura: `localStorage.getItem('data')` (string).
  - El viejo guardaba al acabar el turno de la rata (ia.js:708-710) y al ganar (turn.js:160-162).
  - Modelo (D5): en `recordUpdated{record}` la vista hace `setItem('data', JSON.stringify(record))`.
  - El menú lo muestra como `` `BEST SCORE ${leerDatos()}` `` (scene_scripts/main_menu.js:37).
- **Transiciones (IPC):**
  - `won` → `esperar(2000)` → `ipcRenderer.send('win')`.
  - `lost` → `esperar(2000)` → `ipcRenderer.send('lose')`.
  - Las dos sin animación propia: la pantalla se queda como esté durante los 2 s.

## 8. Resumen de sonidos de esta área
| id | archivo | volumen | cuándo |
|---|---|---|---|
| `ding` | `sounds/timbre.wav` | 1 | campana, +100 ms |
| `taptapTable` | `sounds/taptapTable.wav` | 0.8 | al hacer doble clic para robar |
| `sonidoSeleccion` | `sounds/dominoSelect.mp3` | 0.35 | ficha robada a +1000 ms; ficha blanca |
| `sonidoHoverDado` | `sounds/dominoHover.mp3` | 1 | hover sobre una ficha |
| `fireHover`, `magneticHover`, `tntHover` | `sounds/Especial_Pieces/` | según §2 | hover sobre fichas especiales |
| `bonusAudio` | `sounds/effects/bonus.wav` | 1 | bonus x3 |
| `mechanicalSound` | `sounds/effects/mechanicalKey1.wav` | 1 | cada letra de FINAL SCORE |
| `loseHP` | `sounds/effects/loseHP.mp3` | 1 | tras NEXT (+800 ms) |
| `moneyPig` | `sprites/objects/sounds/money_pig.mp3` | 1 | moneda |
| `singleCoinSound` | `sounds/effects/singleCoinSound.wav` | 0.9 | moneda |
| `magnet` | `sprites/objects/sounds/magnet.wav` | 0.02 | imán |
| `turnOn`, `turnOnE`, `openClick`, `brokenGlass`, `demonChange`, `dragSound` | según §5 | según §5 | objetos |
| `bmusic1`/`bmusic2` (+ `_effect`) | — | 0.3 al cerrar la mano → 0.5..0.1 en ganancias → 0.5 tras NEXT | música de fondo |

## 9. Bugs del viejo que no conviene copiar
1. **NEXT no controla el flujo:** `gains()` termina antes del clic, así que el reparto y la caja ocurren detrás del overlay. El modelo lo arregla con `roundEnd` + `ackRoundEnd` (D12).
2. **El listener de NEXT borra fichas:** elimina `#dado8`..`#dado10` de la mano nueva y hace `turnObject++` dos veces.
3. **`.comboAnimation` se queda pegada** en `#scoreContainer`.
4. **La clase `hpGain` desplaza CASH** porque incluye `position:absolute`.
5. **Se puede robar fuera de turno.**
6. **blank y demon son de un solo uso por partida** por el listener `once`; blank debe ser uno por mano (D19).
7. **`#filterScreen` pierde el tamaño responsive:** `screen_resolution.js:54-55` le da ancho y alto inline, pero `gains()` sustituye su `style` entero.

---

# ÁREA cajas

# Presentación de cajas y objetos en el código viejo

Archivos leídos: `mechanics/box_logic.js` (entero), `mechanics/cards_logic.js` (entero), `mechanics/hand_UI.js` (de la línea 111 a la 257, `objectsLogic`), y los trozos de `mechanics/turn.js`, `mechanics/roundGains.js`, `scenes/game.html` y `CSS/game_scene.css` que tocan objetos. No he editado nada.

---

## 0. Inventario de recursos

### Sprites en `sprites/UI/box/`
Todos miden 640×360 y se estiran a pantalla completa. Los PNG animados son APNG: su duración y sus repeticiones las he medido leyendo los chunks `acTL` y `fcTL`.

| Archivo | Tipo | Uso |
|---|---|---|
| `caixacaendo.png` | APNG, 17 frames, 1800 ms, se reproduce 1 vez | La caja cae |
| `caixa19.png` | Estático | Caja cerrada en reposo |
| `caixabrindose.png` | APNG, 10 frames, 1000 ms, 1 vez | La caja se abre |
| `caixa30.png` | Estático | Caja abierta |
| `caixadesaparece.png` | APNG, 16 frames, 1600 ms, en bucle | La caja desaparece |

### Sprites en `sprites/objects/`
| Archivo | Tamaño | Tipo | Uso |
|---|---|---|---|
| `luck.png` | 59×61 | Estático | luck, en la oferta y equipado |
| `luckHover.png` | 59×61 | APNG, 700 ms, 1 vez | luck equipado, al primer hover |
| `demon.png` | 100×92 | Estático | demon, en la oferta y equipado |
| `coin.png` | 83×138 | Estático | coin en la oferta |
| `coin_s.png` | 83×138 | Estático | coin equipado |
| `coin_animation.png` | 83×138 | APNG, 18 frames, 1900 ms, 1 vez | coin al cobrar el bonus |
| `blank.png` | 39×82 | Estático | blank en la oferta |
| `blank_s.png` | 39×82 | Estático | blank equipado |
| `hblank.png` | 73×38 | Estático | Ficha blanca horizontal puesta en la mesa |
| `lastBurn.png` | 100×140 | Estático | lastBurn, en la oferta y equipado |
| `mirror1.png` | 106×99 | Estático | mirror en la oferta |
| `mirror.png` | 106×190 | Estático | mirror equipado (espejo entero) |
| `abrindose.png` | 106×190 | APNG, 11 frames, 1100 ms, 1 vez | El espejo se abre |
| `espello13.png` | 106×190 | Estático | Espejo, frame intermedio |
| `rompendose.png` | 106×190 | APNG, 5 frames, 500 ms, en bucle | El espejo se rompe. lastBurn también lo reutiliza |
| `espello28.png` | 106×190 | Estático | Espejo roto (estado final) |
| `cerrandose.png` | 106×190 | APNG, 900 ms, en bucle | **No se usa** |
| `magnetic.png` | 196×121 | APNG, 800 ms, en bucle | magnetic en la oferta |
| `magnetic_s.png` | 196×121 | APNG en bucle | magnetic equipado y en reposo |
| `magnetic_on.png` | 196×121 | APNG en bucle | magnetic al activarse (520 ms) |
| `turned_on.png` | 196×121 | APNG en bucle | magnetic ya usado en esta mano |
| `magnetic_off.png` | 196×121 | APNG en bucle | magnetic al apagarse cuando termina la mano |
| `tedTalk.png` | 100×97 | Estático | tedTalk |

`sprites/objects/sounds/` contiene `broken_glass.mp3`, `magnet.wav`, `money_pig.mp3`, `open_click.mp3`, `turn_on.mp3` y `turn_on_e.wav`.

Los sprites de las fichas que cambian los objetos activos son:
- `../sprites/dados/dado66.png` (demon);
- `../sprites/dados/dado{XY}{n|p}.gif` (magnetic). Existen de `dado01n.gif` y `dado01p.gif` en adelante.

### Audios de `scenes/game.html` que intervienen
| Id | Archivo | Línea |
|---|---|---|
| `objectApear` | `sounds/Objects/object_apear.wav` | :56 |
| `demonChange` | `sounds/Objects/demon_6_change.wav` | :55 |
| `boxOpen` | — | :68 |
| `boxFall` | — | :69 |
| `boxFall2` | — | :70 |
| `boxFallRetro` | — | :71, **no se usa** |
| `boxDestroyed` | — | :72 |
| `openClick` | — | :73 |
| `brokenGlass` | — | :74 |
| `moneyPig` | — | :75 |
| `turnOn` | — | :76 |
| `turnOnE` | — | :77 |
| `magnet` | — | :78 |
| `fireBurn` | `sounds/Especial_Pieces/fireBurn.mp3` | :41 |
| `dragSound` | — | :47 |
| `sonidoSeleccion` | `sounds/dominoSelect.mp3` | :32 |
| `singleCoinSound` | — | :53 |

### DOM estático (`scenes/game.html`)
- **:108** `<img id="objectBox" src="" class="objectsBox">`
- **:110-114** `<div id="objectsContainer">` con tres `<img class="objects">`: `#object1`, `#object2` y `#object3`. Sus `src` iniciales son de relleno (fichas). **Ojo:** al mostrar la oferta, el `id` de cada `<img>` se **sobrescribe** con el nombre del objeto (`object.id = "luck"`, en `box_logic.js:193`). Desde la primera caja ya no existen `#object1-3`.
- **:123** `<img id="objectContainer" class="objectContainer">`: objeto equipado. `boxLogic` lo borra y lo vuelve a crear en cada caja (`box_logic.js:211-232`): `createElement('img')`, con `id='objectContainer'` y `className='objectContainer'`, añadido con `document.body.appendChild`.
- **:127-131** `#cardsContainer` con `#card1-3` (`class="card"`, `src ../sprites/cards/carta.png`). Ver la sección 7.
- **:139** `#filterScreen.filterScreen`: oscurecimiento de pantalla.
- **:187** `<div id="infoBoxObjects" class="infoboxObjects">`

### CSS relevante (`CSS/game_scene.css`)
- **`.objectsBox` (:817):** `position:absolute; z-index:1; 1920×1080; display:none; cursor:pointer`. Como `body` tiene `cursor:none` (:101) y el cursor real es `#cursor`, el `pointer` no se ve.
- **`#objectsContainer` (:826):**
  - `position:absolute; z-index:4; display:none`;
  - `scale:300%`, así que los sprites pixel-art se ven al triple;
  - `top:30vh; gap:2vw`;
  - al mostrarse pasa a `display:flex`. Queda centrado en horizontal porque `body` es flex, centrado y con `align-items:flex-end` (:82-84).
- **`.objects` (:835):** `animation: flotar 0.6s ease-in-out infinite`. Los objetos ofrecidos **flotan siempre**. Además: `display:none; z-index:6; object-fit:contain` y sin arrastre ni selección.
- **`@keyframes flotar` (:296):** `translateY(0) → (-10px) → 0`.
- **`.objectContainer` (:766), objeto equipado:**
  - `position:absolute; top:35vh; margin-left:60vw; z-index:4; display:none`;
  - `scale:200%`, `image-rendering:pixelated`;
  - `animation: fadeIn 1.5s ease-out forwards`. Hay un `drop-shadow` comentado.
  - Como el `style` se reemplaza entero, al pasar de `display:none` a `display:block` **se reinicia el `fadeIn`**, y el objeto aparece con un fundido de 1,5 s.
- **`@keyframes fadeIn` (:785):** opacidad de 0 a 1.
- **`.filterScreen` (:584):**
  - `position:absolute; 1980×1080; z-index:1; display:none`. `screen_resolution.js:54-55` lo reescala a `screenX × screenY`.
  - `background rgba(0,0,0,0.534)`;
  - `animation: subirOpacidad 0.5s ease-out forwards`, de `rgba(0,0,0,0)` a `rgba(0,0,0,0.842)` (:594). El fondo final es 0,842, porque gana `forwards`.
  - Está después de `#objectBox` en el DOM y tiene el mismo z-index 1, así que **oscurece también la caja**. Los objetos (z 4 y 6) quedan por encima.
- **`.infoboxObjects` (:557):**
  - `position:absolute`, sin `top` ni `left`. Por el flex de `body` queda **abajo y centrado**, con `margin-bottom:20vh`.
  - Texto blanco con `text-shadow 4px 4px 0 #000`, `font-size:3rem` y la fuente del body, `PixelFont` (`fonts/Sonic_Advanced_2.ttf`).
  - `background rgba(0,0,0,0.432); padding:10px; border-radius:2px; z-index:9; pointer-events:none`.
  - `opacity:0` con **`transition: opacity 0.5s step-end`**: aparece de golpe a los 500 ms del hover, y también desaparece de golpe 500 ms después de salir.
- **`#cardsContainer` (:854) y `.card` (:865):** ver la sección 7.
- **`.hpGain` (:519):** color `rgb(138,207,219)`, `position:absolute; margin-left:-1350px; margin-bottom:60px`, 3rem, `bounce 0.5s infinite`. Se usa en el elemento `#hpGain` **y además** como clase añadida 200 ms a `#vidaJugador` (ver coin).
- **`.fadeOut` (:474):** `fadeOut 2s forwards`.
- **`#manoJugada` (:312):** `transition: margin-left 0.5s ease`. El desplazamiento de la fila de la mesa al abrir y cerrar la caja se anima con esto.

---

## 1. Llegada de la caja: apuesta superada

**Eventos del modelo:** `betWon {bet, betsWon}`; después, tras `ackRoundEnd`, `boxOpened {offer}` (fase `box`).

**Código viejo:** `turn.js:155-178`, dentro de `checkIfRoundWin`, cuando `playerHP >= maxBet`:
1. `#objectContainer.style = "display: none !important"`. **El objeto equipado se oculta** mientras dura la caja.
2. Quita el listener `fixHandReset` de los `.objects`.
3. `maxBet *= 50` y `#ratHp.innerText = \`BET ${maxBet}$\``. Formato exacto: `BET 5000$`.
4. `await boxLogic()`.

**Aviso:** en el código viejo `gains()` **no espera** al botón NEXT. Añade el listener y retorna (`roundGains.js:97-100`), así que la caja podía caer con la pantalla de ganancias todavía visible. En la vista nueva la caja se anima **después** de `ackRoundEnd`, al recibir `boxOpened`.

---

## 2. Caída y apertura de la caja

**Evento:** `boxOpened {offer}`. El clic en la caja es solo de la vista y no despacha acción: la oferta ya viene en el evento.

`boxLogic()` (`box_logic.js:143-208`). Los tiempos son relativos.

| t (ms) | Qué pasa | Referencia |
|---|---|---|
| 0 | `dragSound.currentTime=0; play()`. `#manoJugada.style.marginLeft = (desplazamientoManoJugada - screenX)px`: la fila de fichas jugadas **se desliza fuera de pantalla por la izquierda** con la transición de 0,5 s. | :147-149 |
| 0 | `boxFall.volume=0.6`, `boxFall2.volume=0.4`. `objectBox.style.pointerEvents="none"`, `objectBox.src="../sprites/UI/box/caixacaendo.png"` y `objectBox.style="display: block"`. Este último **anula** el `pointerEvents=none`: en la práctica la caja ya se puede pulsar; no lo copies. | :156-160 |
| 1110 | `boxFall.play(); boxFall2.play()`: golpe al tocar suelo. | :161-163 |
| 2110 | `objectBox.src = caixa19.png` (caja cerrada quieta). | :164-165 |
| 2410 | `pointerEvents="auto"` y `TTS("Pick an item...")`. El texto de la rata se escribe en `#enemyText` con ruido y bips; lo gestiona `mechanics/TTS.js`. | :166-168 |

**Clic en `#objectBox`** (con `{once:true}`, :169). El tiempo vuelve a 0:

| t (ms) | Qué pasa |
|---|---|
| 0 | `objectBox.src=""` y luego `caixabrindose.png`; `boxOpen.play()`, a volumen por defecto (:170-172). |
| 1200 | `objectBox.src = caixa30.png` (caja abierta). `#filterScreen.style='display: block !important;'`: fundido a negro de 0,5 s hasta 0,842 (:173-176). |
| 1700 | `#objectsContainer.style='display: flex !important;'` (:177-179). |
| 2200 | Los tres `.objects` pasan a `display:none !important` con `src=""` (:183-189). |
| 2300 | Bucle por objeto `n = 0..2` (:191-204): `style="display:block !important"`, `id = offer[n]`, `src` (abajo), `objectApear.currentTime=0; play()`, y `await 500`. |
| 2300 / 2800 / 3300 | Aparecen el 1.º, el 2.º y el 3.º. Cada uno hace sonar `objectApear` y flota con `flotar`. |

**`src` de cada objeto en la oferta** (:194-198): `../sprites/objects/${id}.png`, salvo **mirror, que usa `mirror1.png`**. Por tanto:
- `luck.png`, `demon.png`, `coin.png`, `blank.png`, `lastBurn.png`, `magnetic.png` (animado en bucle) y `tedTalk.png`;
- mirror: `mirror1.png`.

---

## 3. Hover e `#infoBoxObjects`

`box_logic.js:236-293`. En `mouseenter` sobre un `.objects`:
- `infoBoxObjects.style.display="block"`, `opacity="1"`;
- `innerText` según el `id` del `<img>` (el nombre del objeto), con estos **textos exactos**, erratas incluidas:

| Objeto | Texto | Línea |
|---|---|---|
| `luck` | `You are lucky! (Pasive)` | :246 |
| `demon` | `Six steps ahead. (Active)` | :251 |
| `coin` | `STONKS! (Pasive)` | :256 |
| `blank` | `You thought we havent white pieces huh. (Active)` | :261 |
| `lastBurn` | `Burn the lust idiot. (Pasive)` | :266 |
| `mirror` | `The reflections are gone... (Pasive)` | :271 |
| `magnetic` | `Change the polarity. (Active)` | :276 |
| `tedTalk` | `A very strange piece... (Pasive)` | :281 |

En `mouseleave` (:289-292): `opacity="0"`. El `display="none !important"` no tiene efecto: es un valor inválido para `style.display`, así que la caja de texto sigue en `display:block` con opacidad 0. La aparición y la desaparición llevan 500 ms de retraso en escalón, por la `transition step-end`. La posición es fija, abajo en el centro, y **no sigue al ratón**.

D23 saca tedTalk del catálogo, pero su sprite y su texto se conservan.

---

## 4. Elegir objeto

**Acción:** `pickItem {index}` al pulsar el objeto número `index`. **Evento:** `itemPicked {item}`. Después, `boxOpened` si quedan cajas (D4) o `handDealt`.

Cada `.objects` tiene dos listeners de clic con `{once:true}`:
- **`fixHandReset` (:295, en `turn.js:21-24`):** `await 1600` y después `handReset()`, que reparte la mano nueva. En paralelo con el cierre de la caja: **la mano nueva empieza a salir a los 1600 ms del clic**, antes de que la caja termine de desaparecer.
- **El `switch` de :297-584.** Es casi idéntico para los 7 objetos normales. Con t=0 en el clic:

| t (ms) | Qué pasa |
|---|---|
| 0 | Los tres `.objects` pasan a `display:none !important` con `src=""`: **desaparecen de golpe**, sin animación de salida. `objectContainer.classList.add(<clase>)` y `objectContainer.src = <sprite equipado>` (todavía oculto). |
| 400 | `#filterScreen.style='display: none !important;'`: se quita el oscurecimiento de golpe. |
| 600 | `objectBox.src = caixadesaparece.png`. |
| 700 | `boxDestroyed.currentTime = 0.5; play()`: el sonido arranca en el segundo 0,5. |
| 2000 | `objectBox` pasa a `display:none !important` y `objectContainer` a `display:block !important`, que dispara `fadeIn` de 1,5 s. `#objectsContainer` pasa a `display:none !important`. Se llama a `objectsLogic()` para fijar flags y listeners. `dragSound.play()` y `#manoJugada.style.marginLeft = desplazamientoManoJugada px`: la fila de la mesa **vuelve a entrar** con la transición de 0,5 s. |

Clase añadida y sprite **equipado** de cada objeto (la ruta es `../sprites/objects/…`):

| Objeto | Clase | Sprite equipado | Línea |
|---|---|---|---|
| luck | `luck` | `luck.png` | :309-311 |
| demon | `demon` | `demon.png` | :344-346 |
| coin | `coin` | `coin_s.png` | :379-381 |
| blank | `blank` | `blank_s.png` | :414-416 |
| lastBurn | `lastburn` | `lastburn.png` | :449-451 |
| mirror | `mirror` | `mirror.png` | :486-488 |
| magnetic | `magnetic` | `magnetic_s.png` | :521-523 |
| tedTalk | `tedtalk` | `tedtalk.png` | :566-568 |

- **Mayúsculas:** lastBurn y tedTalk usan clase y archivo **en minúsculas** (`lastburn.png`, `tedtalk.png`), pero los archivos se llaman `lastBurn.png` y `tedTalk.png`. Funciona porque Windows no distingue mayúsculas. En la vista nueva usa el nombre real del archivo.
- **tedTalk (:546-580)** hace el deslizamiento de la mesa, oculta `#objectsContainer` y llama a `objectsLogic()` en t=0, antes de añadir la clase. `objectsLogic` cae en `default`, pone todos los pasivos a `false` y **no equipa nada útil**. Luego sigue con la secuencia de 400, 200, 100 y 1300 ms.

**`objectsLogic()`** (`hand_UI.js:111-257`) lee la **última clase** de `#objectContainer` y fija los flags (`coinEarnings`, `lustBurnSelected`, `luck`, `mirrored`). Registra estos listeners con `{once:true}`:
- `mouseenter` para luck y mirror;
- `click` para demon, blank y magnetic.

En la vista nueva el **clic en `#objectContainer` despacha `useItem`** cuando `state.item` es activo (blank, demon o magnetic).

**Varias cajas seguidas (D4)** no existían en el código viejo. Lo razonable es repetir la secuencia de caída y apertura con cada `boxOpened`.

---

## 5. Objetos activos

Input: clic en `#objectContainer`. Acción: `useItem`.

### blank
**Eventos:** `itemUsed {item:'blank'}` (el modelo mete `{id:'blank', owner:'item'}` en `board`) y, más tarde, `wildUsed {uid}`. Ver `hand_UI.js:158-201`. Con `blankUsed == false`:
- t=0:
  - `objectContainer.style="display:none !important"`: **el objeto desaparece**, sin animación;
  - `contenedor.style.pointerEvents="none"`;
  - crea `<img>` con `src="../sprites/objects/hblank.png"`, `className="dadoJugado blank"` y padre `#manoJugada` (`appendChild`, al final de la fila);
  - `sonidoSeleccion.currentTime=0; play()`;
  - `#manoJugada.style.gridTemplateColumns = repeat(${dadosJugados+1}, minmax(${minmax}px, 1fr))`, donde `minmax = floor(screenX*218/1920)` (`screen_resolution.js:100`).
- t=200 ms:
  - `dragSound.volume=0.5; currentTime=0; play()`;
  - `#manoJugada.style.marginLeft = desplazamientoManoJugada px`, y después `desplazamientoManoJugada -= desplazamientoManoJugadaOld`, que vale `floor(screenX*450/1980)`. Es el mismo corrimiento de la fila que al jugar una ficha;
  - `dadosJugados++`, `blankFace=true` y `pointerEvents="auto"`.

Cuando una ficha consume el comodín, el código viejo **no muestra nada** (solo `blankFace=false`).

**Bug viejo, no lo copies:** el objeto se oculta y nunca vuelve a mostrarse, ni se vuelve a registrar el listener. En la práctica, un uso por partida. Según D19 es **una vez por mano**: la vista debería atenuar u ocultar el objeto tras `itemUsed` y **volver a mostrarlo** con el siguiente `handDealt`.

### demon
**Eventos:** `itemUsed {item:'demon'}` y `piecesTransformed {uids, cause:'demon', openEnd:6}`. Ver `hand_UI.js:147-152` y `box_logic.js:11-30`.
- `demonChange.volume=0.6`.
- `objectContainer` pasa a `display:none !important`. Desaparece para siempre: D20, un solo uso por objeto.
- Recorre en orden del DOM cada `.dado` de la mano que no tenga `style.display=="none"` (las ocultas sin robar se saltan). Para cada una:
  - `demonChange.currentTime=0; play()`;
  - `src="../sprites/dados/dado66.png"` y `className="dado 66"`. Así **pierde la clase `x2`** y su arcoíris;
  - `await 350`.

  Resultado: **cambio ficha a ficha cada 350 ms, con sonido en cada una**.
- El código viejo no actualizaba el extremo abierto. Con `openEnd:6`, la vista debe pintar el 6 donde muestre el extremo.

### magnetic
**Eventos:** `itemUsed {item:'magnetic'}` y `piecesTransformed {uids, cause:'magnetic'}`. Ver `hand_UI.js:229-247` y `box_logic.js:33-84`.
- t=0:
  - `objectContainer.src = magnetic_on.png`;
  - `turnOn.play()`, a volumen por defecto;
  - `magnet.volume=0.02; play()`, casi inaudible.
- t=520 ms:
  - se lanza `magneticLogic()` sin `await`;
  - **en el mismo instante** `objectContainer.src = turned_on.png`, que se queda así el resto de la mano.
- `magneticLogic` recorre las `.dado` visibles cuya última clase acaba en `n` o `p`. Para cada una:
  - `turnOnE.volume=0.6; currentTime=0; play()`;
  - `await 250`;
  - `src="../sprites/dados/dado${XY}${p|n}.gif"` y `className="dado ${XY}${p|n}"`.

  Resultado: **una ficha cada 250 ms, con un chispazo antes de cambiar el sprite**.
- **Al cerrar la mano** (`turn.js:123-131`), si se usó:
  - `magnet.volume=0.02; play()`;
  - `src = magnetic_off.png`;
  - a los 700 ms `src = magnetic_s.png`, y `objectsLogic()` vuelve a registrar el clic.

  En el modelo corresponde a `handEnded`, o al siguiente `handDealt`, mientras `item=='magnetic'`.
- **Bug viejo:** las fichas de la mano inicial con la clase `dadoApear` pueden quedar fuera, porque esa clase se quita a los 100 ms (`game_root_loader.js:75,84`). Usa los `uids` del evento.

---

## 6. Objetos pasivos

### luck
Sin evento: es un pasivo y el modelo lo lee de `state.item`. Ver `hand_UI.js:214-228`.
- Efecto visual: **solo al primer hover** sobre el objeto equipado (`{once:true}`): `src = luckHover.png` (700 ms, una vez); a los 800 ms vuelve a `luck.png`.
- Durante el turno de la rata no hay nada visible (`ia.js:36` solo cambia las probabilidades).

### mirror
Sin evento. Su efecto es que el reparto excluye las dobles (`game_root_loader.js:44`). Ver `hand_UI.js:122-146`, al primer hover (`{once:true}`):

| t (ms) | Qué pasa |
|---|---|
| 300 | `openClick.play()`, `src = abrindose.png` |
| 1330 | `espello13.png` |
| 1630 | `rompendose.png` |
| 1680 | `brokenGlass.play()` |
| 2080 | `espello28.png` (roto; se queda así) |

### coin
**Evento:** `coinBonus {amount}`, emitido en `endHand` después de `handEnded`. Ver `turn.js:91-121`. Ocurre tras `gains()` y antes de comprobar la apuesta. Con t=0 al final del cierre de mano, después de `await 1500` y de limpiar combos:

| t (ms) | Qué pasa |
|---|---|
| 300 | `#objectContainer.src = coin_animation.png` (1900 ms, una vez) |
| 500 | `moneyPig.currentTime=0; play()`. `#hpGain.textContent = \`+${amount}$\`` (p. ej. `+12$`); `#hpGain` recibe `fadeOut` (2 s). |
| 1500 | Se quita `fadeOut` y el texto queda vacío. `singleCoinSound.volume=0.9; currentTime=0; play()`. `#vidaJugador.textContent = \`CASH ${playerHP}$\``. `objectContainer.src = coin_s.png`: la animación se corta a los 1000 ms de sus 1900. `#vidaJugador.classList.add("hpGain")`. |
| 1700 | `classList.remove("hpGain")` |

- **Juice:** durante esos 200 ms, `#vidaJugador` hereda de `.hpGain` el color azul claro `rgb(138,207,219)`, y además `position:absolute; margin-left:-1350px`, así que **da un salto de posición**. Es un destello azul con salto, probablemente involuntario. Conviene reproducir al menos el destello azul.
- El importe del bonus es `floor(cash*0.1)` y viene en `amount`.

### lastBurn
**Evento:** `pieceBurned {uid, cause:'lastBurn'}`. D18: el modelo lo hace al instante. Ver `box_logic.js:86-131`, llamado desde `pieces_logic.js:423-425` y `:853-855` cuando `dadosRestantes==1`.

| t (ms) | Qué pasa |
|---|---|
| 1500 | `fireBurn.currentTime=0; volume=0.4; play()`. `#objectContainer.src = rompendose.png`: reutiliza el APNG del espejo rompiéndose como "chispazo". |
| 2200 | `src = lastBurn.png` |
| 2300 | La ficha elegida se **quita del DOM** con `.remove()`: desaparece sin animación. Luego `checkIfRoundWin()`. |

Existe la clase CSS `.burn-effect` / `.burn-effect-active` (:182-195): un `clip-path` circular que se cierra con un filtro sepia-oscuro en 0,45 s. Se usa para el fuego (otra área) y sería un buen candidato para animar esta quema.

### tedTalk
No tiene efecto y está fuera del catálogo (D23).

---

## 7. Cartas (`#cardsContainer`)

**No se usan.** `cardsLogic()` (`cards_logic.js:7-40`) solo tiene una llamada, y está comentada (`roundGains.js:116`, `//await cardsLogic();`). Es una función a medio hacer:
1. Desliza `#manoJugada` fuera de pantalla con `dragSound`.
2. Espera 700 ms y dice `TTS("Pick a card fool.")`.
3. Espera otros 700 ms y pone `#cardsContainer` en `display:flex`.
4. Muestra `.card` 1, 2 y 3 (`display:block`), una cada 500 ms.

No tiene lógica de clic y nunca vuelve a meter la mesa (ese código está comentado).

**CSS:**
- `#cardsContainer` (:854): `absolute; width:450px; z-index:4; scale:300%; top:45vh; left:50vw; gap:3vw; display:none`.
- `.card` (:865): `width:70px; drop-shadow(3px 1px 2px rgba(1,2,2,0.479)); display:none`.

Único sprite: `sprites/cards/carta.png`. El modelo no tiene eventos de cartas. **Se pueden omitir en la vista nueva.**

---

## 8. Detalles que se pueden perder y bugs que no hay que copiar

**Detalles visuales:**
- **Se ocultan:** el objeto equipado durante toda la secuencia de la caja (`turn.js:167-168`), y la fila de fichas jugadas, que sale por la izquierda (`-screenX`) y vuelve al final.
- **Animaciones continuas:** los objetos ofrecidos flotan sin parar. El imán es animado en todos sus estados (APNG en bucle). `caixadesaparece` y `rompendose` también van en bucle, pero se sustituyen antes de repetirse.
- **Tiempos y sonidos que conviene respetar:**
  - el `#filterScreen` se oscurece con un fundido de 0,5 s, pero se quita de golpe;
  - el `infoBoxObjects` tiene 0,5 s de retraso en escalón;
  - `boxDestroyed` empieza en el segundo 0,5 del audio;
  - `magnet` suena a volumen 0,02.

**Bugs viejos:**
- Los listeners de hover y clic de `.objects` se **acumulan** en cada caja (`boxLogic` los añade otra vez). Los de clic con `{once}` que no se dispararon siguen vivos en la caja siguiente. La vista nueva debe registrarlos una sola vez, o limpiarlos.
- El reparto de la mano nueva (`fixHandReset`, 1600 ms) se solapa con el cierre de la caja. En la vista nueva el `handDealt` llega después de `itemPicked`: lo natural es animarlo cuando termine el cierre, a unos 2000 ms.
- `#objectContainer` se crea y se añade al final de `body` en cada caja, y se usa como global implícita (`window.objectContainer`) en `turn.js:128` y `box_logic.js:14`. Lo correcto es una sola instancia.