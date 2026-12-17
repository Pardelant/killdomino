Verificación: 24 afirmaciones comprobadas, 9 corregidas, 15 añadidas.

# Especificación: jugar fichas (pieces_logic.js + combo_logic.js)

Rama `3d`, estado tras la Fase 1. Es una spec de solo lectura del código. Abreviaturas de archivos:
- `mechanics/pieces_logic.js` (PL), archivo principal.
- `mechanics/combo_logic.js` (CL), archivo principal.
- `data/global_variables.js` (GV).
- `scene_scripts/game_root_loader.js` (GRL).
- `mechanics/turn.js` (TU).
- `mechanics/hand_UI.js` (HU).
- `mechanics/box_logic.js` (BL).
- `mechanics/ia.js` (IA).
- `mechanics/roundGains.js` (RG).
- `scene_scripts/lose.js` (LO).

Los cambios respecto a la versión anterior van marcados con **[CORREGIDO]** o **[AÑADIDO]**.

---

## 0. [AÑADIDO] Estructura del turno del jugador

- **El jugador puede jugar en su turno tantas fichas como quiera, una tras otra.** Cada jugada válida deja `turno = 1`.
- El turno solo pasa a la IA cuando el jugador toca la campana (HU:31-52). Al tocarla:
  - si `turno==1`, se hace `bellTouched=true`, `turno=0` y `comboNumber=0`;
  - tras 1000 ms se llama a `turnoIA()`.
- No hay "pase forzado": si ninguna ficha encaja, el jugador tiene que robar o tocar la campana.
- Tras su turno, la IA hace `turno=1` y `bipCounter=1` (IA:702-704).
- La mano termina **solo** cuando el jugador vacía su mano visible (`dadosRestantes <= 0`, ver §7), aunque queden fichas ocultas en la reserva.

## 0.1 [AÑADIDO] Formación de la mano (GRL:40-117)

Resumen para el modelo, porque determina qué ids pueden estar en mano. El detalle es de la 2d.

1. Tras esperar 1000 ms (evento visual):
   - si `mirrored`: `dados = dadosBase` sin los dobles normales (`11 22 33 44 55 66`), es decir, se filtran los ids de 2 caracteres con `d[0]===d[1]`. Quedan 35 fichas. Las `00e`/`00c` se mantienen.
   - si no: `dados = copia de dadosBase` (41 fichas).
2. Fisher-Yates uniforme. Se toman las **10 primeras** (GRL:53), **sin reemplazo**. Pueden salir las dos `00c`.
3. Índices 0-6: fichas **visibles**, con ids DOM `dado1..dado7`, que se añaden a `dadosVisibles` en ese orden.
4. Índices 7-9: fichas **ocultas**, en la reserva `dado8..dado10` (`display:none`).
5. En el DOM, las visibles van antes que las ocultas.
6. Los manejadores de clic se enganchan **al terminar el reparto** (GRL:115, `piecesLogic()`), unos 3,7 s después. Hasta entonces no se puede jugar ninguna ficha. Sí se puede tocar la campana, porque `turno` sigue en 1 (ver bug 19).

---

## 1. Nomenclatura de ids de ficha

El id es una cadena de 2 o 3 caracteres: `cifra1 = id[0]`, `cifra2 = id[1]` y `cifra3 = id[2]` (el tipo). Ver PL:87-88 y PL:207-209.

| Id | Tipo | Significado de las cifras |
|---|---|---|
| `"ab"` (2 caracteres, p. ej. `"34"`) | normal | `a` y `b` son las dos caras (1..6). En la bolsa siempre `a<=b`. Se compara primero `a` y luego `b`. |
| `"abt"` (`12t 23t 34t 56t 16t`) | transparente | `a` y `b` son caras reales. |
| `"0Xf"` (`01f`..`06f`) | fuego | El `0` es relleno y no cuenta nunca. `X` (1..6) pasa a ser la cara abierta. |
| `"0Xn"` (`01n 03n 05n`) | imán negativo | El `0` es relleno. `X` pasa a ser la cara abierta. |
| `"0Xp"` (`02p 04p 06p`) | imán positivo | Igual que `n`. |
| `"00e"` | TNT | Las dos cifras son relleno. |
| `"00c"` | cerveza / botella (hay 2 en la bolsa) | Las dos cifras son relleno. |

- **Clasificación** (PL:83 y PL:206): si `id.length < 3`, la ficha es normal. Si no, la rama se elige por `cifra3`. Un sufijo desconocido cae en `default`: solo deja un log (PL:843-845).
- **Ids que no están en la bolsa pero pueden aparecer en mano:**
  - El objeto imán (BL:33-84) cambia `n`↔`p` **solo en las fichas visibles** en el momento de activarlo (`style.display != "none"`). Así aparecen `01p 03p 05p 02n 04n 06n`. Las fichas ocultas que se roben después conservan el tipo original. **[AÑADIDO]**
  - El demonio (BL:11-30) convierte en `"66"` todas las fichas visibles, incluidas las ya robadas, y sincroniza `dadosVisibles` (BL:21-24).
- **Estado `x2`:** iría en la 3.ª clase CSS (`className = "dado 34 x2"`), que PL:75 lee como `estadoFicha = clases[2]`. Tras la Fase 1 ninguna ficha recibe `x2`.
  - **[CORREGIDO]** `estadoFicha` vale casi siempre `undefined`. Puede valer `"vibrar"` si vuelves a clicar una ficha durante los 500 ms de vibración de un intento inválido (PL:193). Ese valor es inofensivo, porque solo `"x2"` tiene efecto.
  - La mecánica sigue en CL:26-38 (ver §6).
- **Bolsa** (GV:13-14, `dadosBase`, 41 fichas):
  - 21 normales (de 11 a 66 con a≤b);
  - 5 `t`, 6 `f`, 3 `n`, 3 `p`, 1 `e` y 2 `c`.

---

## 2. Variables de estado implicadas

| Global | Inicial (GV) | Significado | Escriben | Leen |
|---|---|---|---|---|
| `caraNecesaria` | `""` (GV:53) | Cara abierta del extremo de la mesa. **Siempre es un entero de 1 a 6** después de la primera ficha. | GRL:163 (primera ficha); PL:92,142,218,281,367,489,561,819; IA (`=segundaCaraFichaIA`, IA:128 etc.) | PL (validación); CL:15; IA:83 |
| `turno` | `0` (GV:64) | 1 = turno del jugador; 0 = bloqueado o IA. | PL:85,132,183,202,210,273,336,354,365,467,531,548,614,632,752,838,**851**; BL:125; GRL:165; HU:39; IA:28,702 | PL:83,206; HU:33 (campana) |
| `dadosVisibles` | `[]` (GV:34) | Ids de las fichas **visibles** de la mano. Es la verdad para quemar al azar. Su orden no importa (se baraja in situ). | PL (splice al jugar y al quemar); GRL:88; HU:85 (robar); BL:23,53,70,116; TU:14 (`=[]`) | PL:420,443-455,723-735; BL:21,49,67,105-117 |
| `dadosRestantes` | `7` (GV:36) | Número de fichas visibles en mano. **[CORREGIDO]** Se mantiene igual a `dadosVisibles.length`: todos los sitios que mueven uno mueven el otro. | PL:131,182,272,335,418,469,530,613,691,743,837; HU:96 (+1 al robar); BL:127; TU:8 (=7) | PL:420,721; CL:47; TU:27; BL:87 |
| `damageCombo` | `0` (GV:90) | Puntuación del jugador en la mano. | CL:15,35; TU:3,88; RG:139 | RG:39-78 (ganancias); CL:51 |
| `blankFace` | `false` (GV:147) | Comodín activo: la siguiente ficha encaja sin mirar la cara. | HU:197 (true, objeto blank); PL:133,184 (false, **solo fichas normales**) | PL:90,140,216,279,487,560. La IA no la lee. |
| `lustBurnSelected` | `false` (GV:149) | Objeto lastBurn equipado. | BL:473; HU:144..251 (true solo en HU:204, caso `"lastburn"`) | PL:423,853 |
| `estadoFicha` | `undefined` (GV:96) | Estado de la ficha clicada. Es global. | PL:75 | PL (clase en mesa); CL:25 (parámetro) |
| `dadoSeleccionado` | `""` (GV:43) | Id de la ficha clicada. Es global. | PL:77 | PL:83,703 (TNT, tras 2,5 s) |
| `comboNumber` | `0` (GV:80) | Contador de fichas jugadas. **Nadie lo lee**: es estado muerto. | CL:14; IA (++); HU:41 (=0) | — |
| `betCombo` | `0.5` (GV:94) | $ por punto. Nunca cambia. | — | CL:51; RG:62,78,93 |
| `bipCounter` | `1` (GV:102) | Nivel de "intensidad" de 1 a 7. **Solo presentación**: sonido, temblor, viñeta y pantalla negativa. | CL:58..104; IA:116 (++), IA:703 (=1); TU:36 (=1). PL:238-240 etc. solo hace `>7→1` | CL; PL |
| `playerHP` | `100` (GV:82) | Dinero ("CASH"). | RG:63,79; TU:67,115 | CL:57-103 (solo efectos) |
| `dadoInvisible` | `8` (GV:55) | Siguiente ficha oculta que se revela. **[AÑADIDO]** | HU:90; TU:15 | HU:71,78 |
| `dadosInvisiblesRestantes` | `3` (GV:57) | Fichas que quedan en la reserva. **[AÑADIDO]** | HU:97; TU:9 | TU:135-148; RG:142-155 |
| `dadosMano`, `dadosJugados`, `desplazamientoManoJugada*`, `minmax` | — | Solo maquetación de la rejilla. Ver la ambigüedad 12. | PL | PL |

Estado implícito en el DOM, que el modelo debe tener:
- **Mano visible:** `<img class="dado ID">` en `#contenedor`.
- **Reserva de 3 fichas ocultas** (`dado8`, `dado9`, `dado10`, con `display:none`). Al robar se revelan en ese orden (HU:69-104).
- **Mesa:** `#manoJugada`.
  - Ninguna regla lee la mesa, salvo la TNT al quitarse a sí misma (PL:703). Toda la regla de encaje depende solo de `caraNecesaria`.
  - **[AÑADIDO]** La mesa **nunca se vacía** entre manos (ningún código borra `#manoJugada`), y `dadosJugados` crece durante toda la partida. Solo afecta a la maquetación.
- **[AÑADIDO]** Bloqueo de clics: `contenedor.style.pointerEvents` (`"none"` o `"auto"`) impide de verdad clicar fichas. Se pone a none:
  - en las ramas válidas;
  - durante la IA (IA:30);
  - al cerrar la mano (TU:29).

  En el modelo equivale a "hay una resolución en curso". **La campana no mira `pointerEvents`, solo `turno`.**

---

## 3. Flujo común al hacer clic en una ficha de la mano

1. **[CORREGIDO] Antirrebote** (PL:32-38, PL:67, PL:857): cada `<img>` tiene **su propio** debounce de 160 ms.
   - Varios clics sobre **la misma** ficha se convierten en una sola llamada, 160 ms después del último.
   - Los clics sobre fichas **distintas** dentro de esa ventana **se ejecutan todos**, en orden y separados por el tiempo entre clics. Un clic ya registrado se resuelve aunque luego se ponga `pointerEvents="none"`.
   - En el modelo: una acción `playPiece(id)` por clic efectivo.
2. **Lectura:**
   - `clases = className.split(" ")` (PL:71);
   - `dadoSeleccionado = clases[1]`, que es el id (PL:77);
   - `estadoFicha = clases[2]` (PL:75).
3. **Rama:**
   - `id.length < 3 && turno == 1` → ficha normal (PL:83);
   - si no, `turno == 1` → ficha especial (PL:206);
   - si no (no es tu turno): no entra en ninguna rama, **pero sigue ejecutando el paso 6** (ver bug 3).
4. Al entrar en una rama: `turno = 0` (PL:85 / PL:210).
5. Se ejecuta la rama del tipo (§4 y §5).
   - `caraNecesaria` se actualiza **de forma síncrona, antes de la primera espera** (salvo en la botella).
   - Las esperas `await` van dentro, así que el paso 6 ocurre **después** de las animaciones de la rama.
6. **Tras cualquier clic** (PL:849-855), sea jugada válida, inválida o fuera de turno:
   - `checkIfRoundWin()`, sin `await` (PL:849);
   - `turno = 1` (PL:851);
   - si `lustBurnSelected`, `lustBurnLogic()`, sin `await` (PL:853-855).

**Validación comparada:** `cifraN == caraNecesaria` usa `==` y compara el carácter `'3'` con el número `3`, lo que da true. En el modelo, usa enteros.
- **[AÑADIDO]** `caraNecesaria` tiene que ser un **entero**:
  - el `switch(caraNecesaria)` de la IA (IA:83) usa igualdad estricta y con un string no jugaría nada;
  - `damageCombo + caraNecesaria` concatenaría.

  Hoy todas las escrituras son enteras: `parseInt`, `Math.random` y `[34] % 10`.

**Puntos:** todas las ramas válidas terminan en `comboLogic(estadoFicha)`, sin `await`. Esta hace `damageCombo += caraNecesaria` con la cara abierta **ya actualizada** (CL:15). Excepción: el fuego jugado como última ficha no puntúa (§5.2).

**Resultado inválido** (normal, t, n, p) (PL:189-203, 341-355, 536-549, 619-633):
- No cambia nada del estado.
- Vuelve `turno = 1` y `pointerEvents` pasa a auto. La normal no lo había tocado.
- Evento visual: ficha en rojo y vibrando 500 ms, con sonido de error.
- Aun así se ejecuta el paso 6, así que lastBurn puede dispararse (bug 5).

---

## 4. Ficha normal (`"ab"`): PL:83-203

**Requisito:** `turno == 1`.

- **Caso A** (PL:90): `a == caraNecesaria || blankFace`.
  - `caraNecesaria = b` (PL:92).
  - En la mesa va sin voltear.
- **Caso B** (PL:140), solo si A no se cumple: `b == caraNecesaria || blankFace`.
  - `caraNecesaria = a` (PL:142).
  - En la mesa va volteada (`scaleX(-1)`, PL:157). Para el modelo: `flipped=true`.
  - Con `blankFace` nunca se llega a B, porque A ya es cierto.
- **Si no:** jugada inválida.

**[CORREGIDO]** Efectos al ser válida, en este orden real:
1. `caraNecesaria` = cara nueva (PL:92/142). Es síncrono.
2. Se añade a la mesa: `{id, flipped, x2: estadoFicha=="x2"}`, con la clase `x2h` si tiene x2 (PL:98-108/148-159).
3. Se quita de la mano DOM (PL:110/161).
4. Se quita la primera aparición del id en `dadosVisibles` (PL:116-119 / 167-170).
5. Espera 200 ms (evento visual: arrastrar).
6. Contadores:
   - `dadosRestantes--` (PL:131/182);
   - `turno = 1`;
   - **`blankFace = false`** (PL:133/184). Es el **único** sitio que consume el comodín.
7. `comboLogic` (PL:136/187): `damageCombo += caraNecesaria`, es decir, la cara que queda abierta.

**Ejemplos:**
- `caraNecesaria=3`, juego `34`: la cara pasa a 4 y suma +4.
- `caraNecesaria=4`, juego `34`: la cara pasa a 3, va volteada y suma +3.
- Un doble `33` sobre 3: la cara sigue en 3 y suma +3.
- Con comodín, juego `34`: la cara pasa a 4 y suma +4, sin voltear. El jugador no elige la orientación.

---

## 5. Fichas especiales (`turno == 1`, `cifra3`): PL:206-846

### 5.1 `t` transparente (PL:212-356)

- **Caso A** (PL:216): `a == caraNecesaria || blankFace` → `caraNecesaria = a` (PL:218).
- **Caso B** (PL:279): `b == caraNecesaria || blankFace` → `caraNecesaria = b` (PL:281). Va volteada (PL:297).
- **Si no:** inválida (PL:341-355).
- **Efecto neto:**
  - Sin comodín, encaja si cualquiera de sus caras coincide y **la cara abierta no cambia**.
  - Con comodín, la cara abierta pasa a ser `a`, que puede no tener nada que ver con la anterior.
- **Resto** (PL:248-276): igual que una normal.
  - Se quita de la mano y de `dadosVisibles` con el id de 3 caracteres (PL:258).
  - Mesa, 200 ms, `dadosRestantes--`, `turno=1`.
  - `comboLogic` suma `+caraNecesaria`, es decir, el valor sin cambiar.
- **NO pone `blankFace=false`:** el comodín sigue activo.
- `if (bipCounter>7) bipCounter=1` (PL:238-240) no hace nada en la práctica. Si `bipCounter==7` → evento visual: pantalla negativa.

### 5.2 `f` fuego (PL:357-478)

- **Siempre encaja**, sin validación. Ignora `blankFace` y no lo consume.
- Pasos:
  1. `turno=0` (redundante).
  2. `caraNecesaria = X`, la cifra2 (PL:367).
  3. Mesa, quitar de la mano y de `dadosVisibles` (PL:404-407), 200 ms.
  4. `dadosRestantes--` (PL:418). Aquí **no** hay `turno=1`.
- **Si `dadosRestantes >= 1 && dadosVisibles.length >= 1`** (PL:420): `await burn()` (PL:431-476):
  1. Espera 1300 ms (1200 + 100; evento visual: sonido de fuego).
  2. Fisher-Yates sobre `dadosVisibles` **in situ** (PL:443-447) y se toma el primero. Es una ficha **uniforme al azar** entre las visibles que quedan en mano (el fuego ya no está). Incluye fichas robadas durante la espera (bug 13).
  3. Se quita de `dadosVisibles` y del DOM: el primer elemento de `#contenedor` con esa clase (PL:449-465). Evento visual: quemar, 750 ms.
  4. `turno = 1` (PL:467), `dadosRestantes--` (PL:469) y espera 200 ms.
  5. **`checkIfRoundWin()`** (PL:471), sin await.
  6. `comboLogic(estadoFicha)` (PL:475): `+caraNecesaria`, es decir `+X`.
  7. De vuelta en la rama: si `lustBurnSelected`, `lustBurnLogic()` (PL:423-425).
- **Si no hay quema** (el fuego era la última ficha visible):
  - **no se llama a `comboLogic`**, así que el fuego no da puntos;
  - `pointerEvents` se queda en none;
  - luego PL:849 cierra la mano.
- **La ficha quemada no da puntos.**

### 5.3 `n` imán negativo (PL:479-550)

- **Requisito** (PL:487): `parseInt(caraNecesaria) % 2 != 0 || blankFace`, es decir, cara abierta impar (1, 3, 5).
- **Efecto:** `caraNecesaria = cifra2` (PL:489).
  - Con los ids de la bolsa: 1, 3 o 5. Se juega sobre impar y deja impar.
  - **[AÑADIDO]** Tras el objeto imán (`02n 04n 06n`): se juega sobre impar y deja **par**. Pasa a ser un "cambiador de paridad".
- **Resto:** como una normal (PL:505-534). `comboLogic` suma `+cifra2`. Nunca va volteada.
- **No consume `blankFace`.**
- **Si no:** inválida (PL:536-549).

### 5.4 `p` imán positivo (PL:551-634)

- Igual que `n`, pero el requisito es `parseInt(caraNecesaria) % 2 == 0 || blankFace` (PL:560): cara abierta par (2, 4, 6).
- `caraNecesaria = cifra2` (PL:561).
  - Con los ids de la bolsa: se juega sobre par y deja par.
  - **[AÑADIDO]** Tras el imán (`01p 03p 05p`): se juega sobre par y deja impar.
- **No consume `blankFace`.**

### 5.5 `e` TNT `00e` (PL:635-763)

- **Siempre encaja.** **`caraNecesaria` no cambia.** Ignora `blankFace` y no lo consume.
- Pasos:
  1. Mesa, quitar de la mano y de `dadosVisibles` (PL:676-679), 200 ms.
  2. `dadosRestantes--` (PL:691). Llamamos **R0** al valor resultante.
  3. Espera unos 2650 ms + 18 ms por cada `<img>` de `#contenedor`, contando también las ocultas (PL:697-717). Eventos visuales: mecha, vibración de la mano.
  4. **Bucle de quema** (PL:721-745): `for (i=0; i < dadosRestantes-1; i++)`, con `dadosRestantes--` **dentro** del bucle. En cada vuelta:
     - baraja `dadosVisibles` y toma el primero (uniforme);
     - lo quita de `dadosVisibles` y del DOM;
     - `dadosRestantes--` y `dadosMano--`.

     La condición se recalcula al momento, así que si robas durante la espera se queman más fichas, y la robada puede ser una de ellas.
  5. Como la condición usa el contador ya decrementado, **se queman `floor(R0/2)` fichas** y quedan `ceil(R0/2)`. Es lo mismo que `ceil((R0-1)/2)` para R0≥1. El comentario dice "todas menos 1" (bug 6).

     | R0 | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
     |---|---|---|---|---|---|---|---|---|---|---|
     | quemadas | 0 | 0 | 1 | 1 | 2 | 2 | 3 | 3 | 4 | 4 |

  6. Solo se queman fichas visibles. La reserva oculta no se toca.
  7. Espera 500 ms y **la TNT se quita de la mesa** (PL:747). Se usa la colección viva obtenida en PL:703, que busca en `#manoJugada` por la clase `dadoSeleccionado`.
  8. `turno = 1` (PL:752). Espera unos 300 ms + 18 ms por cada ficha que quede.
  9. `comboLogic` (PL:762): `+caraNecesaria`, la cara abierta de antes, sin cambiar.
- **Las fichas quemadas no dan puntos.**
- **[AÑADIDO]** Si tras la TNT queda exactamente 1 ficha (R0 = 1 o 2) y está lastBurn, PL:853 la quema y la mano se cierra.

### 5.6 `c` cerveza / botella `00c` (PL:764-842)

- **Siempre encaja.** Ignora `blankFace` y no lo consume.
- Pasos:
  1. Se quita de la mano y de `dadosVisibles` (PL:775, 784-787). **La botella no va a la mesa.**
  2. Espera 2800 ms (1000 + 600 + 1200; eventos visuales: ding, tapón, beber).
  3. `X = Math.floor(Math.random()*6)+1`, uniforme de 1 a 6 (PL:816).
  4. Se coloca en la mesa la ficha **`"1X"`** (`10+X`, PL:817), con la clase `dadoJugado h1X` (prefijo `h`, como las fichas de la IA, PL:823).
  5. `caraNecesaria = X` (PL:819). Es la **única** rama en la que la cara cambia después de esperar.
  6. Espera 200 ms. Luego `dadosRestantes--` (PL:837) y `turno = 1` (PL:838).
  7. `comboLogic` (PL:841): `+X`.
- **Efecto neto:** la cara abierta pasa a un valor aleatorio de 1 a 6, se ignora la cara anterior y suma +X (valor esperado 3,5).

### 5.7 Sufijo desconocido (PL:843-845)

Solo deja un log. `turno` se queda en 0 hasta que PL:851 lo pone a 1. La ficha sigue en la mano.

---

## 6. comboLogic (CL:10-126)

Se llama sin `await`. Su parte síncrona se ejecuta al instante:

1. `comboNumber++` (CL:14). No tiene efecto.
2. **`damageCombo = damageCombo + caraNecesaria`** (CL:15). Usa la global `caraNecesaria` **en el momento de la llamada**, ya actualizada por la jugada.
3. **Estado `x2`** (CL:26-38), si `estadoFicha === "x2"`:
   - tras **700 ms** de espera (400 + 300): **`damageCombo = damageCombo * 2`** (CL:35);
   - **duplica todo el combo acumulado de la mano**, no solo la ficha;
   - si entretanto se jugó otra ficha, también la duplica;
   - eventos visuales: texto "x2" y sonido;
   - hoy no lo usa ninguna ficha.
4. **Intensidad** (CL:47-121). Es solo presentación, y solo se evalúa si `dadosRestantes > 1` (valor leído en ese momento; tras los 700 ms si hay x2).
   - `estimateMoney = damageCombo * betCombo`.
   - Escalones en cadena:

     | Cambio de `bipCounter` | Condición |
     |---|---|
     | 1→2 | `estimateMoney > 10%·playerHP` |
     | 2→3 | `estimateMoney > 20%·playerHP` |
     | 3→4 | `estimateMoney > 30%·playerHP` |
     | 4→5 | `estimateMoney > 40%·playerHP` |
     | 5→6 | `estimateMoney > 50%·playerHP` |
     | 6→7 | `estimateMoney > 60%·playerHP` |

   - Se comprueban en orden, así que una sola llamada puede subir varios niveles. Desde el nivel 4 hay esperas de 100 ms entre pasos de viñeta.
   - Eventos visuales: `shakeN`, viñeta, volumen de la música y, en el nivel 7, pantalla negativa y bajo durante 3,7 s.
   - La IA también hace `bipCounter++` (IA:116) y lo pone a 1 al acabar (IA:703). Por eso, al empezar el turno del jugador el nivel siempre es 1.
   - El cálculo real del dinero es otro (RG). Esto es solo una estimación visual.
5. `if (bipCounter > 7) bipCounter = 1` (CL:123-125). Es inalcanzable desde aquí.

`betCombo` vale 0,5 y es constante. En esta área no hay ningún otro multiplicador de combo.

**Recomendación para el modelo:**
- `combo += caraAbierta`, y luego `if x2: combo *= 2`, ambos de forma síncrona.
- Evento `{type:'comboIntensity', level}`, calculado con la tabla anterior.

**Asimetría con la IA** (para la 2c): la IA suma la cara **que encaja**, la de antes de cambiarla (IA:112 y luego IA:128). El jugador suma la cara **que queda abierta**.

---

## 7. Cuándo se llama `checkIfRoundWin` tras jugar

Guarda (TU:27): `if (dadosRestantes <= 0)`. Si no se cumple, no hace nada. **No tiene protección contra reentrada**; la de LO:4 solo protege `lose()`.

Llamadas desde jugar fichas:
1. **PL:849:** tras **cada** clic en una ficha (válido, inválido o fuera de turno), después de las esperas de la rama. **[CORREGIDO]** Momento aproximado tras resolverse el debounce:

   | Ficha | Momento |
   |---|---|
   | normal, t, n, p, inválida | ~200 ms (inválida: 0 ms) |
   | fuego con quema | ~2,45 s (200 + 1300 + 750 + 200) |
   | fuego sin quema | ~200 ms |
   | TNT | ~3,65 s + 18 ms por imagen |
   | cerveza | ~3,0 s |

2. **PL:471:** dentro de `burn()` (fuego), **antes** del `comboLogic` del fuego. No hay problema, porque `gains()` tarda unos 2 s en leer `damageCombo`.
3. **BL:128:** dentro de `lustBurnLogic`, tras quemar la última ficha.

No se llama al robar ni al acabar el turno de la IA (IA:705 solo llama a `lose()`). **Una mano solo termina cuando el jugador vacía su mano visible.**

Resumen de lo que hace al cumplirse la guarda (detalle en la 2d):
- bloquea la mano y la mesa (`pointerEvents` none);
- `bipCounter=1`;
- `await gains()`, que **suma el dinero a `playerHP` dentro** (RG:63/79);
- clamp de `playerHP` a ≥0 y, si `playerHP<=0`, `await lose()` y fin;
- espera 1700 ms y luego `damageCombo = 0`;
- **[CORREGIDO]** solo si `coinEarnings`: `playerHP += floor(10%·playerHP)`;
- si `magnetic`: `magnetic=false` y se vuelve a llamar a `objectsLogic()`;
- borra las ocultas que queden, según `dadosInvisiblesRestantes`;
- `turnObject++` y `blankUsed = false`;
- si `playerHP >= maxBet`: `apuestasGanadas++`, y después o gana la partida (si `>= apuestasParaGanar`) o hace `maxBet *= 50` y `await boxLogic()`;
- si no: `fixHandReset()` (1600 ms + `handReset`).

**No reinicia ni `caraNecesaria`, ni `turno`, ni `blankFace`, ni la mesa.**
- La mano siguiente empieza en el turno del jugador (PL:851 deja `turno=1`) y con la cara abierta de la mano anterior.
- La primera ficha de la IA solo se pone una vez por partida (GRL:130-168). Es una normal uniforme entre las 21, y `caraNecesaria` = su segunda cifra `b`.
- **[AÑADIDO]** Como `a≤b`, la cara inicial **no es uniforme**: `P(cara=k) = k/21` (1/21 para el 1 … 6/21 para el 6).

### lastBurn (`lustBurnLogic`, BL:86-131)

- Se llama tras cada clic (PL:853) y tras la quema del fuego (PL:423).
- Comprobación síncrona: `dadosRestantes == 1`. Si se cumple:
  - espera 2300 ms (1500 + 700 + 100);
  - quema una ficha visible al azar, que normalmente es la única, sin puntos;
  - `turno=1`, `dadosRestantes--`, `checkIfRoundWin()` y `pointerEvents` auto.
- **Efecto:** cuando te queda 1 ficha visible, se quema sola y la mano se cierra.
- **[AÑADIDO]** Durante esos 2,3 s el jugador puede jugar esa última ficha él mismo, porque `turno=1` y hay clics. Entonces la mano se cierra por PL:849 y la llamada de lastBurn pendiente revienta con un `TypeError` sin consecuencias (`dadoQuemado[0]` es `undefined`). Si en cambio roba, lastBurn quema una de las 2 al azar y la mano no se cierra.

---

## 8. Modelo puro sugerido (una función por tipo)

```
encaja(id, cara, comodin) -> {ok, nuevaCara, flipped}
  normal "ab": comodin|a==cara -> b ; b==cara -> a (flipped)
  t "ab":      comodin|a==cara -> a ; b==cara -> b (flipped)
  n "0X":      comodin | cara impar -> X
  p "0X":      comodin | cara par   -> X
  f "0X":      siempre -> X
  e:           siempre -> cara (sin cambio)
  c:           siempre -> X=rand(1..6), en mesa va "1X" en lugar de la botella
efectos: f -> quemar 1 al azar si queda mano; e -> quemar floor(R0/2) al azar y quitar la TNT de la mesa
puntos: combo += nuevaCara (salvo el fuego como última ficha: 0) ; x2 -> *2 acumulado
consumo de comodín: solo las normales (hoy)
fin: si mano vacía -> endRound (una sola vez); si no, lastBurn si equipado y mano==1
```

- El RNG debe ser inyectable (semilla), porque hay tres sorteos: quema del fuego, quemas de la TNT y X de la botella.
- Eventos: `piecePlayed{id, flipped}`, `pieceRejected{id}`, `pieceBurned{id, cause:'fire'|'tnt'|'lastBurn'}`, `tntRemoved`, `bottleDrunk{x}`, `comboChanged{value}`, `x2Applied`, `comboIntensity{level}`, `roundEnded`.

---

## 9. Ambigüedades y bugs restantes (con sugerencia pensando en el jugador)

1. **[CORREGIDO] Fuego que quema la última ficha: dos `checkIfRoundWin`** (PL:471 y PL:849).
   - **Cuándo pasa:** juegas el fuego con 2 fichas visibles. Queda 1 y el fuego la quema. Las dos llamadas pasan la guarda casi a la vez y se ejecutan dos `gains()` en paralelo.
   - **Dinero doble:** `playerHP += moneyOptained` se aplica dos veces.
   - **Bonus x3 indebido:** si se tocó la campana, la primera `gains` pone `bellTouched=false` (RG:73) antes de que la segunda lo lea. La segunda cobra entonces con el bonus x3 de "mano limpia".
   - **Lo que pasa después depende de la reserva:**
     - si quedan ocultas, la segunda llamada revienta en TU:137 (`dadoR` es null) y no se duplica la mano;
     - si no quedan (las 3 robadas), las dos siguen: dos `fixHandReset` dan 20 fichas en mano, o hacen `apuestasGanadas += 2`, `maxBet *= 2500` y abren dos cajas.
   - **Grave.** Sugerencia: cerrar la mano una sola vez, con una protección `roundOver` en el modelo.
2. **lastBurn se puede llamar dos veces con el fuego** (PL:424 y PL:854).
   - La segunda llamada revienta: `dadoQuemado[0]` es `undefined` en BL:121-123. Además crea la global implícita `index` (BL:114).
   - Un clic inválido sobre la última ficha, o robar durante la espera de 2,3 s, también lanza lastBurn concurrentes, que pueden quemar 2 fichas.
   - Sugerencia: una sola comprobación de lastBurn tras resolver la jugada.
3. **PL:849-855 se ejecuta aunque `turno != 1`.** Un clic fuera de turno, o un clic con debounce que se resuelve más tarde, **pone `turno = 1`** y puede lanzar lastBurn. **[AÑADIDO]** Casos concretos:
   - **(a)** En el segundo que pasa entre tocar la campana y que empiece `turnoIA` (HU:43-47), las fichas siguen clicables. Un clic devuelve `turno=1`, y entonces puedes jugar fichas y **volver a tocar la campana**, lo que lanza dos `turnoIA` concurrentes (la IA juega dos veces).
   - **(b)** Dos clics sobre fichas distintas en menos de 160 ms: el segundo encuentra `turno=0`, reactiva `turno=1` y deja tocar la campana a mitad de una quema de fuego o de TNT.

   Sugerencia: en el modelo, una jugada fuera de turno o con una resolución en curso no hace nada.
4. **`blankFace` solo se consume con fichas normales** (PL:133/184).
   - Si usas el comodín y juegas `t`, `n`, `p`, `f`, `e` o `c`, el comodín sigue activo para la siguiente ficha.
   - Tampoco se reinicia entre manos (TU:2-19 no lo toca) ni lo consume la IA.

   Sugerencia: lo consume la primera ficha jugada, de cualquier tipo, y caduca al acabar la mano. **[AÑADIDO]** Además, con comodín y ficha normal, dejar que el jugador elija la cara que queda abierta (parámetro `side`), o por defecto la mayor, porque suma más.
5. **lastBurn tras un clic inválido.** Si tienes 1 ficha y la clicas sin que encaje, se dispara la quema. Es favorable al jugador (cierra la mano), pero es accidental. Sugerencia: lastBurn solo tras una jugada válida o un robo.
6. **TNT: el bucle quema `floor(R0/2)`, no "todas menos 1"** (PL:721). Se debe a la condición `i < dadosRestantes-1` con `dadosRestantes--` dentro del bucle. Hay que decidir la regla deseada. Sugerencia: definirla de forma explícita, p. ej. "quema la mitad, redondeando hacia abajo", que es lo que hace hoy y es lo que el jugador ha probado.
7. **El fuego jugado como última ficha no da puntos** (`comboLogic` solo se llama dentro de `burn`). Es incoherente con las demás fichas. Sugerencia: que siempre sume `+X`.
8. **Asimetría de puntuación entre jugador e IA:** el jugador suma la cara nueva y la IA la cara que encaja (CL:15 frente a IA:112). Queda para la 2c.
9. **`x2` duplica todo el `damageCombo` acumulado**, con 700 ms de retraso, e incluye las fichas jugadas en ese intervalo. No hay ninguna fuente de `x2`. Es una decisión pendiente del ROADMAP. Sugerencia: si existe, que duplique solo la ficha.
10. **Las globales `dadoSeleccionado` y `estadoFicha` se leen después de los `await`:**
    - la TNT en PL:703, tras 2,5 s;
    - `comboLogic(estadoFicha)` en PL:475, tras ~2 s.

    Si otro clic se resuelve en ese intervalo, la TNT busca la clase equivocada en la mesa y lanza un `TypeError`, con lo que se aborta el resto del efecto y no se llega a PL:849. En el modelo, la jugada debe ser un valor local.
11. **Quitar del DOM por clase:** `contenedor.getElementsByClassName(id)[0]` (PL:459, 739; BL:121) borra la primera ficha del DOM con ese id. **[AÑADIDO]** Hoy es benigno: las visibles siempre van antes que las ocultas en el DOM (§0.1) y las ocultas se revelan en orden. Aun así, el modelo debe quitar una instancia **de la mano visible**.
12. **Contadores redundantes:**
    - `dadosRestantes` y `dadosVisibles.length` van sincronizados;
    - `dadosMano` no lo está: la TNT lo decrementa por cada ficha quemada y el fuego y lastBurn no;
    - la TNT no decrementa `dadosJugados` al quitarse de la mesa (PL:748).

    En el modelo, usa `hand.length` y `board.length`.
13. **Robar (HU:69) no comprueba `turno`.** Se puede robar durante la IA o durante las quemas, y la ficha recién robada puede acabar quemada por el fuego, la TNT o lastBurn. **[AÑADIDO]** Además, con `dadoInvisible==10`, dos dobles clics en menos de 1 s pasan los dos la comprobación y el segundo lanza un `TypeError` (`dado11` no existe). Queda para la 2d. Sugerencia: robar solo en el turno del jugador y sin una resolución en curso.
14. **Validación con `==` entre string y número, y `parseInt("")`:** antes de la primera ficha, `NaN % 2 != 0` es true, así que `n` encajaría. No se puede alcanzar porque `turno=0`. En el modelo, `cara` debe ser siempre un entero de 1 a 6.
15. **La botella pone `"1X"` en la mesa** (con la cara 1 a la izquierda), aunque la cara abierta anterior no fuera 1. La cadena visual queda rota. Hay que decidir si es intencionado (encaja con "estás borracho"). Sugerencia: dibujar `"cX"`, con `c` la cara anterior.
16. **La cara abierta y la mesa pasan de una mano a otra.** La mesa no se vacía nunca y la primera ficha de la IA solo se pone una vez por partida. Hay que decidir si cada mano debe empezar de cero. Sugerencia: vaciar la mesa y sacar una ficha inicial en cada mano.
17. **[CORREGIDO] Fuera de mi área, pero afecta al fin de mano:** `gains()` vuelve sin esperar el clic en `nextStage`. El manejador de RG:100-159 vuelve a borrar `dado8..10` y a hacer `turnObject++` y `blankUsed=false`, cosa que `checkIfRoundWin` ya hace (TU:135-151). Su borrado ocurre 1000 ms después del clic; el de TU ocurre ~1700 ms (o más con moneda o imán) después de que vuelva `gains`. Hay tres casos:
    - **Clic rápido** (menos de ~0,7 s tras aparecer el botón, con ocultas en la reserva): RG borra primero y TU:137 lanza un `TypeError`. `checkIfRoundWin` se aborta: **no hay mano nueva ni comprobación de apuesta, y la partida se bloquea.**
    - **Clic intermedio:** RG lanza un `TypeError`, sin más consecuencias.
    - **Clic tardío** (con la mano nueva ya repartida): **borra las 3 ocultas de la mano nueva**, y robar falla después.

    Hay que verificarlo en la 2d.
18. **`comboNumber`** no se lee en ningún sitio, así que se puede eliminar. **`bipCounter`** es solo presentación, pero la IA también lo incrementa (IA:116), y eso mezcla la intensidad de los dos.
19. **[AÑADIDO] La campana solo mira `turno`, que se queda en 1:**
    - durante el reparto de la mano (antes de que haya manejadores);
    - durante la pantalla de ganancias, porque PL:851 lo deja a 1 después de cerrar la mano.

    Si el overlay `#filterScreen` no tapa la campana (depende del CSS), tocarla en la pantalla de ganancias lanza la IA (sube `damageComboIA` antes de que `gains` lo lea, ~2 s) y pone `bellTouched=true` (pierdes el x3). Sugerencia: en el modelo, `pass()` solo en la fase "jugando".
20. **[AÑADIDO] El objeto blank (HU:163-199) no comprueba `turno`.** Durante el turno de la IA pone `pointerEvents="auto"` a los 200 ms. Eso permite clicar fichas mientras juega la IA, y un clic así cae en el bug 3 y devuelve `turno=1`. Queda para la 2d. Sugerencia: los objetos activos solo se pueden usar en el turno del jugador.
21. **[AÑADIDO] Fuego como última ficha:** `pointerEvents` se queda en "none" (PL:362) hasta el `handReset` siguiente. Hoy es inofensivo porque la mano se cierra, pero un modelo que no cierre la mano (p. ej. con fichas por robar) debe evitarlo.
22. **[AÑADIDO] El imán solo convierte las fichas visibles en el momento de activarlo.** Las que se roben después conservan su tipo. No se revierte hasta el fin de mano (TU:123-132 solo apaga la bandera). Hay que decidir si debe afectar también a las robadas.
