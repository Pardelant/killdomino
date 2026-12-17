# KILLDOMINO

Juego de dominó con apuestas contra una rata, en pixel-art y con estructura de roguelike ligero. Responde siempre **en español**.

## Plan en curso
Se está migrando a un **híbrido 2.5D** (Three.js para la mesa y las fichas, interfaz en DOM). Sigue **[ROADMAP_3D.md](ROADMAP_3D.md)**:
- trabaja solo en la fase o subfase que te pidan;
- marca sus casillas al terminar.

El trabajo va en la rama `3d`.

## Tecnología
- **Electron 33** con Electron Forge. `main.js` crea la ventana (1920x1080, pantalla completa, sin marco) con `nodeIntegration: true` y `contextIsolation: false`.
- **JS sin framework ni módulos.** `scenes/game.html` carga 17 `<script>` en un orden fijo que importa, y todos comparten el ámbito global.
- **Dibujo con DOM + CSS:** `<img>` con sprites, CSS Grid, `position:absolute` y `@keyframes` en `CSS/game_scene.css`.
- **No hay canvas ni WebGL.** `three` está en `package.json` pero no se usa.
- **Audio:** unas 55 etiquetas `<audio>` en `scenes/game.html`, que se reproducen con `getElementById(...).play()`.
- **Persistencia:** el récord se guarda en `localStorage` (`player_data_Script.js`).

## Mapa del código
| Archivo | Qué hace |
|---|---|
| `main.js` | Ventana e IPC: `win`, `lose`, `close-app`, `trigger-pause` (Escape), `screen-resolution` |
| `data/global_variables.js` | Unas 40 globales mutables: bolsa de fichas `dadosBase`/`dados`, `playerHP`, `maxBet`, `caraNecesaria`, banderas de objetos y `esperar(ms)` |
| `scene_scripts/game_root_loader.js` | Reparte la mano inicial y crea los `<img>` de las fichas |
| `mechanics/pieces_logic.js` | El jugador coloca una ficha. Tiene un `switch` por tipo (`t`, `f`, `n`, `p`, `e`, `c`, `x2`) con la colocación copiada en cada rama |
| `mechanics/ia.js` | `turnoIA`, una única función de unas 700 líneas. La rata **no tiene mano**: se inventa las fichas |
| `mechanics/combo_logic.js` | Combo y efectos visuales ("juice") |
| `mechanics/turn.js`, `mechanics/roundGains.js` | Fin de turno y de mano, ganancias, subida de `maxBet` |
| `mechanics/box_logic.js` | Cajas de objetos (imán, espejo, suerte, demonio, tedTalk, etc.) |
| `mechanics/hand_UI.js` | Cursor propio, campana para pasar (`#passB`), doble clic en `#taptap` para robar, objetos |
| `screen_resolution.js` | Reescala a mano con `screenX*N/1920` y reescribe reglas de `document.styleSheets` |

## Modelo puro (`game/`, Fase 2)
- **Reglas nuevas sin DOM**, en módulos ES. La API es `newGame` y `dispatch(state, action)`, que devuelve `{state, events}`.
- **Reglas:** `docs/reglas/decisiones.md`, que prevalece sobre las specs de `docs/reglas/*.md`.
- **Contrato:** `docs/arquitectura-modelo.md`.
- Las reglas nuevas van en `game/`, no en `mechanics/`. El 2D viejo de `mechanics/` todavía no usa el modelo: eso es la Fase 3.

## Avisos importantes
- **El estado vive en el DOM.** La identidad de una ficha es su `className` (`"dado 34 x2"`), y la mesa es la lista de `<img>` de `#manoJugada` junto con `caraNecesaria`.
- **Los tiempos son lógica.** Hay unas 156 llamadas a `await esperar(ms)`/`setTimeout` mezcladas con las reglas. Cambiar una espera puede romper el orden del turno.
- **Bugs de la Fase 1 ya arreglados.** Las decisiones de diseño pendientes (`x2`, `apuestasParaGanar`, equilibrado, tedTalk) están en `ROADMAP_3D.md`.
- **Bolsa de fichas:** la lista completa está en `dadosBase` (`data/global_variables.js`); `randomizeHand()` genera `dados` a partir de ella.
- **Nombres mezclados** en español, inglés y gallego. No los renombres salvo que la tarea lo pida.

## Comandos
- `npm install`: instalar dependencias.
- `npm run start`: arrancar el juego con `electron-forge start`.
- `npm run make`: generar el instalador.
- `npm test`: tests del modelo (`node game/test/run.js`).
- Sin Node, sirve el repo con un servidor estático y abre `game/test/index.html`. Ojo con la caché del navegador: usa un servidor que envíe `Cache-Control: no-store`.

## Git
- **`origin`:** el fork, `Pardelant/killdomino`.
- **`upstream`:** el original, `oZaGGo/killdomino`. Solo se lee, nunca se hace push.
- **Commits:** pequeños, uno por cambio lógico, con mensaje en español.
