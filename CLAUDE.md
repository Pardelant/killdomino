# KILLDOMINO

Juego de dominó con apuestas contra una rata, en pixel-art y con estructura de roguelike ligero. Responde siempre **en español**.

## Plan en curso
Se está migrando a un **híbrido 2.5D** (Three.js para la mesa y las fichas, interfaz en DOM). Sigue **[ROADMAP_3D.md](ROADMAP_3D.md)**:
- trabaja solo en la fase o subfase que te pidan;
- marca sus casillas al terminar.

El trabajo va en la rama `3d`.

## Tecnología
- **Electron 33 + Electron Forge con el plugin de Vite 5** (desde la Fase 4).
  - `electron/main.js` (módulo ES que Vite compila a `.vite/build/main.js`) crea la ventana: 1920x1080, pantalla completa, sin marco, `contextIsolation: true` y sin `nodeIntegration`.
  - `electron/preload.js` expone a las páginas `window.killdominoDesktop` (`closeApp`, `readRecord`, `saveRecord`). Es lo único de Node que ven.
  - **Escenas:** `scenes/*.html` son las entradas de Vite (`vite.renderer.config.mjs`). Con `npm run start` las sirve el servidor de Vite; empaquetadas, se cargan con `file://` desde `.vite/renderer/main_window/`. Navegan entre sí con enlaces relativos.
  - **Recursos:** sprites, sonidos, música y fuentes están en `public/` y se copian tal cual. Las rutas (`../sprites/…`) se siguen escribiendo relativas a `scenes/`.
- **Módulos ES sin framework.** Cada escena carga un solo `<script type="module">`: `view/menu.js` el menú y `view/dom/main.js` el juego.
- **Dibujo con DOM + CSS:** `<img>` con sprites, CSS Grid, `position:absolute` y `@keyframes` en `CSS/game_scene.css`, más `view/dom/stage.css`.
- **Vista 3D (desde la Fase 5):** `view/three/` dibuja con Three.js (r187) el tapete y las fichas en un `<canvas id="mesa3d">` debajo de la interfaz DOM. Se activa con F3 o `?view=3d` y se carga con import dinámico; en 2D no se descarga Three.js. La cámara por defecto es la del jugador, sentado a la mesa; F4 (o `?camera=top`) cambia a la cenital.
- **Audio:** unas 55 etiquetas `<audio>` en `scenes/game.html`, que reproduce `view/dom/audio.js` por id.
- **Persistencia:** el récord lo guarda el proceso principal en `record.json`, en la carpeta de datos de la app (`electron/record.js`). La primera vez migra el antiguo `localStorage` (clave `data`). En un navegador, `view/record.js` usa ese `localStorage`.
- **Dependencias con Node 26:** `extract-zip` se sustituye (`overrides` de `package.json`) por `@electron-internal/extract-zip`, porque el original se cuelga sin error y rompe la instalación de Electron y `npm run make`.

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
| `fx.js` | Bus de avisos de efectos (`fx`/`onFx`): la cola y la caja avisan de jugadas, explosiones, etc. para que la vista 3D los adorne |
| `stage.js`, `pause.js`, `timing.js`, `audio.js`, `sprites.js`, `dom.js` | Escalado del escenario y cursor, pausa, esperas pausables, sonido, rutas de sprites y utilidades |

`view/dom/viewmode.js` es el interruptor 2D/3D (F3, `?view=`, localStorage `killdomino.view`).

Fuera de `view/dom/`: `view/menu.js` (menú principal), `view/record.js` (récord) y `view/desktop.js` (puente con el preload; en un navegador hace lo equivalente).

**Reglamento ("REGLAS DE LA CASA"):** `view/rulebook.js` lo dibuja (estilos en `CSS/rulebook.css`) y se abre desde el menú principal y desde la pausa.
- Su texto, en español, está en `view/rulebook-data.js`. La fuente pixelada solo dibuja bien las tildes en mayúscula, así que `CSS/rulebook.css` lo pone todo en mayúsculas.
- Cada ejemplo se comprobó con el modelo. Si cambia una regla en `game/`, cambia también su entrada.

| Archivo de `view/three/` | Qué hace |
|---|---|
| `view3d.js` | Activa y desactiva la vista 3D, bucle de render y vuelta a 2D si se pierde el contexto WebGL |
| `scene.js` | Renderer, mesa, luces y cámaras: `layout` (cenital fija, `stageToTable`: px del DOM a la mesa), `view` (encuadre del jugador o cenital, `CAMERAS`, `screenToTable`) y `camera` (la que dibuja y tiembla, `setRay`, `toScreen`) |
| `tiles.js` | Fichas 3D: caja redondeada con el sprite; cada fotograma copian posición y clases de las `<img>` DOM; GIF decodificados con `ImageDecoder` |
| `input.js` | Raycasting: hover, clic, doble clic y arrastre de las fichas de la mano (soltar en la mesa juega, en la mano reordena), en `#stage` en fase de captura |
| `effects.js` | Escucha los avisos de `view/dom/fx.js`: partículas, temblor de cámara, destellos y efectos continuos de las fichas especiales |
| `particles.js`, `anim.js` | Partículas de píxeles cuadrados (un `THREE.Points` por sistema); curvas de easing y duraciones que respetan `?speed=N` |

**La vista 3D no tiene estado propio:** lee las `<img>` de `#manoJugada` y `#contenedor`, que en 3D siguen colocadas pero invisibles. Para cambiar dónde o cuándo aparece una ficha, se cambia la vista DOM; la 3D lo sigue sola.
- **Cómo se mueve:** cada ficha 3D persigue a su `<img>`, y las animaciones de `tiles.js` (vuelos, volteos, arrastre) toman su pose un rato.
- **Efectos de un momento de la cola:** se lanzan con `fx(tipo, datos)` de `view/dom/fx.js` desde `view/dom/` y se dibujan en `effects.js`.
- **Con la cámara del jugador, lo que se ve no está donde está su `<img>`:** la mano está de pie en el borde de la mesa. Para colocar interfaz sobre una ficha o medir zonas con el ratón, usa `tiles.screenRect`/`handTop`/`screenX`; para lanzar algo desde un elemento del HUD, `screenToTable`.

## Avisos importantes
- **Las reglas van en `game/`; la vista solo dibuja.** Si algo cambia el resultado de la partida, es del modelo y lleva test.
- **Los tiempos son solo presentación.** Las esperas (`wait` de `view/dom/timing.js`) respetan la pausa. Cambiarlas no cambia las reglas.
- **Escenario fijo de 1920x1080.** `#scaler` lo escala a la ventana. Usa px del escenario, no `vw`/`vh`.
- **Depurar la vista:** `scenes/game.html?speed=20` acelera las esperas, y `window.killdomino` da `state()`, `act(action)`, `legalPlays` y `view` (`get()`, `set('2d'|'3d')`, `three()`) en la consola.
- **Coordenadas:** usa `toStage`/`stageRect` de `view/dom/stage.js` para pasar de la ventana al escenario. Deshacen la escala de `#scaler` y el temblor de `#stage`.
- **Nombres mezclados** en español, inglés y gallego en el HTML y el CSS. No los renombres salvo que la tarea lo pida.

## Comandos
- `npm install`: instalar dependencias.
- `npm run start`: arrancar el juego con `electron-forge start` (servidor de Vite y Electron).
- `npm run web`: solo el servidor de Vite, para abrir el juego en un navegador (`http://localhost:5173/scenes/main_menu.html` o `…/game.html`).
- `npm run make`: generar el instalador en `out/make/` (el ejecutable sin instalar queda en `out/killdomino-win32-x64/`).
- `npm test`: tests del modelo (`node game/test/run.js`).
- Sin Node, sirve el repo con un servidor estático y abre `game/test/index.html`. Ojo con la caché del navegador: usa un servidor que envíe `Cache-Control: no-store`.

## Git
- **`origin`:** el fork, `Pardelant/killdomino`.
- **`upstream`:** el original, `oZaGGo/killdomino`. Solo se lee, nunca se hace push.
- **Commits:** pequeños, uno por cambio lógico, con mensaje en español.
