# KILLDOMINO

Juego de dominó con apuestas contra una rata, en pixel-art y con estructura de roguelike ligero. Responde siempre **en español**.

## Plan en curso
Se está migrando a un **híbrido 2.5D** (Three.js para la mesa y las fichas, interfaz en DOM). Sigue **[ROADMAP_3D.md](ROADMAP_3D.md)**:
- trabaja solo en la fase o subfase que te pidan;
- marca sus casillas al terminar.

El trabajo va en la rama `3d`.

## Tecnología
- **Electron 33** con Electron Forge. `main.js` crea la ventana (1920x1080, pantalla completa, sin marco) con `nodeIntegration: true` y `contextIsolation: false`. Carga `scenes/*.html` con `file://`.
- **Módulos ES sin framework.** `scenes/game.html` carga un solo `<script type="module">`, `view/dom/main.js`. El menú (`scenes/main_menu.html`) sigue con scripts clásicos.
- **Dibujo con DOM + CSS:** `<img>` con sprites, CSS Grid, `position:absolute` y `@keyframes` en `CSS/game_scene.css`, más `view/dom/stage.css`.
- **No hay canvas ni WebGL.** `three` está en `package.json` pero no se usa.
- **Audio:** unas 55 etiquetas `<audio>` en `scenes/game.html`, que reproduce `view/dom/audio.js` por id.
- **Persistencia:** el récord se guarda en `localStorage` con la clave `data` (la lee `player_data_Script.js` en el menú).

## Arquitectura (desde la Fase 3)
- **Modelo puro (`game/`):** las reglas, sin DOM. La API es `newGame` y `dispatch(state, action)`, que devuelve `{state, events}`.
  - **Reglas:** `docs/reglas/decisiones.md`, que prevalece sobre las specs de `docs/reglas/*.md`.
  - **Contrato:** `docs/arquitectura-modelo.md`.
- **Vista DOM (`view/dom/`):** no contiene reglas. Despacha acciones y anima en cola los eventos.
  - **Referencia visual:** `docs/presentacion-2d.md`, con lo que hacía el 2D viejo (sprites, sonidos y tiempos).

| Archivo de `view/dom/` | Qué hace |
|---|---|
| `main.js` | Arranque: escenario, entrada del jugador (clics, doble clic, Escape) y `controller.start` |
| `controller.js` | Guarda el estado, `act(action)` despacha al modelo y un manejador por tipo de evento anima la cola. Mientras anima, la entrada está bloqueada |
| `board.js` | Mesa `#manoJugada`: añadir, deslizar y podar fichas |
| `hand.js` | Mano `#contenedor`: cada `<img>` se identifica por `data-uid` (el `uid` del modelo); reparto, robo, quema, hover e `infoBox` |
| `juice.js` | Combos `+N`, bips, temblor, viñeta, negativo y capa de música |
| `gains.js`, `hud.js` | Pantalla de fin de mano (NEXT), cobro, moneda; marcadores CASH, BET y `n/3` |
| `items.js`, `tts.js` | Caja, oferta, objeto equipado y frases de la rata |
| `stage.js`, `pause.js`, `timing.js`, `audio.js`, `sprites.js`, `dom.js` | Escalado del escenario y cursor, pausa, esperas pausables, sonido, rutas de sprites y utilidades |

## Avisos importantes
- **Las reglas van en `game/`; la vista solo dibuja.** Si algo cambia el resultado de la partida, es del modelo y lleva test.
- **Los tiempos son solo presentación.** Las esperas (`wait` de `view/dom/timing.js`) respetan la pausa. Cambiarlas no cambia las reglas.
- **Escenario fijo de 1920x1080.** `#scaler` lo escala a la ventana. Usa px del escenario, no `vw`/`vh`.
- **Depurar la vista:** `scenes/game.html?speed=20` acelera las esperas, y `window.killdomino` da `state()` y `act(action)` en la consola.
- **Nombres mezclados** en español, inglés y gallego en el HTML y el CSS. No los renombres salvo que la tarea lo pida.

## Comandos
- `npm install`: instalar dependencias.
- `npm run start`: arrancar el juego con `electron-forge start`.
- `npm run make`: generar el instalador.
- `npm test`: tests del modelo (`node game/test/run.js`).
- Sin Node, sirve el repo con un servidor estático y abre `game/test/index.html`. Ojo con la caché del navegador: usa un servidor que envíe `Cache-Control: no-store`.
- La escena de juego también se abre en un navegador desde ese servidor (`scenes/game.html`): sin Electron, win y lose navegan directamente a sus páginas.

## Git
- **`origin`:** el fork, `Pardelant/killdomino`.
- **`upstream`:** el original, `oZaGGo/killdomino`. Solo se lee, nunca se hace push.
- **Commits:** pequeños, uno por cambio lógico, con mensaje en español.
