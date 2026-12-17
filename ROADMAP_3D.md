# Roadmap: KILLDOMINO a 3D, poco a poco

Objetivo: llevar el juego a un **híbrido 2.5D**. La mesa y las fichas se dibujan en 3D con Three.js y la interfaz actual sigue en DOM por encima. Hay que hacerlo **sin romper el juego en ningún momento** y repartiendo el gasto de tokens en sesiones pequeñas.

> Las cifras de tokens son **estimaciones orientativas** (entrada + salida). Anthropic no publica cuántos tokens caben en cada ventana de 5 horas. Después de la Fase 1, mira tu consumo real en **Settings → Usage** y ajusta el ritmo.

---

## Reglas para no quemar tokens

1. **Una fase, o subfase, por conversación.** Al terminarla, haz commit y abre una conversación nueva (o `/clear`). Una conversación larga relee todo el historial en cada mensaje.
2. **Crea `CLAUDE.md` en la Fase 0.** Así cada sesión nueva entiende el proyecto sin tener que releer los 4.000 líneas.
3. **Di siempre qué archivos tocar.** "Arregla `mechanics/turn.js:150`" sale mucho más barato que "arregla el juego".
4. **Elige modelo y esfuerzo según la tarea** (`/model` y `/effort`):
   - Tareas mecánicas (mover código, CSS, renombrar): **Sonnet, `medium`**.
   - Trabajo normal: **Opus, `high`**.
   - Solo diseño difícil (modelo de estado, arquitectura): **Opus, `xhigh`**, y mejor en modo plan.
   - `max` y los flujos de muchos agentes (ultracode), casi nunca.
5. **Prueba tú el juego** (`npm run start`) al final de cada fase. Probar es gratis; que Claude adivine qué falla, no.
6. **Decide tú lo visual antes de pedirlo.** Estilo, cámara y colores. Cada "muévelo un poco más" es un mensaje con todo el contexto.
7. **Trabaja en una rama** (`3d`). Si una fase sale mal, vuelves atrás sin coste.

---

## Fase 0: Preparación
**Objetivo:** dejar el terreno listo para que las sesiones siguientes salgan baratas.

- [x] Crear la rama `3d`.
- [x] Generar `CLAUDE.md` con `/init` y revisarlo. Debe recoger: tecnología, estructura de carpetas, que el estado vive en el DOM, los bugs conocidos y que hay que hablar en español.
- [x] Añadir este roadmap al `CLAUDE.md` como referencia.

**Modelo:** Sonnet, `medium` · **Tokens:** ~100–200k
**Prompt:** `Ejecuta /init y redacta un CLAUDE.md breve para este proyecto. Menciona ROADMAP_3D.md y que el estado del juego vive hoy en el DOM.`
**Listo cuando:** `CLAUDE.md` está commiteado en la rama `3d`.

---

## Fase 1: Arreglar bugs conocidos (todavía en 2D)
**Objetivo:** no portar errores al 3D. Además, esta fase sirve para **medir tu consumo real**.

- [x] Todas las fichas normales reciben la clase `x2` (`scene_scripts/game_root_loader.js:74`), y eso dispara la puntuación (`mechanics/combo_logic.js:25-37`). Ahora ninguna ficha recibe `x2`; la mecánica sigue en el código, pero sin usarse.
- [x] La pantalla de victoria nunca aparece: nadie hace `ipcRenderer.send('win')`. Ahora se gana al superar `apuestasParaGanar` apuestas (3, provisional), y `win.html` tiene estilo y vuelta al menú.
- [x] El listener de `nextStage` se acumula en cada ronda (`mechanics/roundGains.js:100`). Ahora usa `{ once: true }`.
- [x] La derrota solo se comprobaba al final del turno de la IA (`mechanics/ia.js:707`). Ahora también se comprueba tras `gains()` en `checkIfRoundWin`, y una protección evita que se dispare dos veces.
- [x] El espejo no hacía nada: se ha reactivado el filtro de dobles. Además, la bolsa de fichas está ahora en un único `dadosBase`. tedTalk **sigue sin efecto** (ver pendientes).
- [x] El demonio cambiaba la ficha sin actualizar `dadosVisibles` (`mechanics/box_logic.js:11-25`).
- [x] `damageCombo` estaba declarada dos veces: se ha quitado la local de `ia.js`, que no se usaba.
- [x] El HTML mostraba "BET 200$" con `maxBet = 100`. Ahora el texto inicial se genera desde `maxBet`.

**Decisiones de diseño pendientes** (las decide el equipo; no son bugs):
- [ ] ¿Qué da el estado `x2` a una ficha: una probabilidad, un objeto o nada? Y si existe, ¿duplica el combo acumulado o solo esa ficha?
- [ ] ¿Cuántas apuestas hay que superar para ganar (`apuestasParaGanar` en `data/global_variables.js`)? Sin `x2`, llegar a BET 250000 puede ser demasiado difícil.
- [ ] Equilibrado: sin `x2`, las ganancias por mano bajan mucho. Revisar `betCombo` y la fórmula de `mechanics/roundGains.js:50-63`.
- [ ] ¿Qué efecto tiene tedTalk?
- [ ] ¿El imán debe anular los pasivos del objeto anterior (como hacen los demás objetos), o pueden acumularse?

**Modelo:** Opus, `high` (un bug por mensaje) · **Tokens:** ~200–400k
**Prompt:** `Lee ROADMAP_3D.md, Fase 1. Arregla solo el primer bug de la lista, explícame el cambio y espera a que lo pruebe.`
**Listo cuando:** se puede ganar y perder una partida completa y la puntuación es razonable.

---

## Fase 2: Modelo de estado puro (la fase clave)
**Objetivo:** que las reglas funcionen **sin DOM**. Esta fase es el 70 % del valor del proyecto.

**Hecha.** El modelo está en `game/`, con 273 tests que pasan.
- [x] **2a. Diseño.** Reglas originales extraídas a `docs/reglas/{partida,fichas,ia,objetos}.md`. Decisiones a favor del jugador (D1-D24) en `docs/reglas/decisiones.md`. Contrato en `docs/arquitectura-modelo.md`.
- [x] **2b. Fichas y combos** (`game/hand.js`, `game/pieces.js`): una función por tipo de ficha, sin duplicación.
- [x] **2c. IA de la rata** (`game/rat.js`): 39 líneas en lugar de 700. La rata sigue inventándose las fichas; darle una mano real queda como mejora opcional.
- [x] **2d. Rondas, cajas y objetos** (`game/round.js`, `game/items.js`).
- [x] **Economía calibrada por simulación:** apuestas 200 → 300 → 450 (`docs/reglas/simulacion.md`).
- [x] **Simulación de partidas enteras sin ventana:** `game/sim.js`.

**Cómo ejecutar los tests:**
- Con Node: `npm test`.
- Sin Node: sirve el repo con un servidor estático y abre `game/test/index.html`.

**Hecho en la Fase 3:** el juego ya usa el modelo, así que las decisiones D1-D24 se notan jugando.

---

## Fase 3: Conectar el 2D actual al modelo
**Objetivo:** el juego **se ve igual que antes**, pero por dentro lee del modelo. Es la red de seguridad antes del 3D.

- [x] Crear `view/dom/`: una vista que solo dibuja el estado y reproduce los eventos.
- [x] Sustituir las ~156 esperas `await esperar(ms)` que hay entre la lógica por una **cola de animaciones** que recorre los eventos.
- [x] Dejar de leer `className` para saber qué ficha es; usar ids del modelo.

**Resultado:**
- `scenes/game.html` carga un solo módulo, `view/dom/main.js`. Se han borrado los scripts viejos (`mechanics/`, `screen_resolution.js`, `data/global_variables.js`, etc.).
- Lo que hacían a nivel visual está en `docs/presentacion-2d.md`.
- La vista usa el mismo HTML, CSS, sprites y sonidos, sobre un escenario fijo de 1920x1080 que se escala a la ventana.
- **Mejoras deliberadas:**
  - la pausa detiene de verdad la cola y la entrada;
  - NEXT controla el paso a la caja y a la mano siguiente;
  - la ficha blanca se puede usar una vez por mano;
  - Escape ya no es un atajo global del sistema.
- **Comprobado:**
  - partidas automáticas completas (victoria y derrota, todos los objetos) en el navegador y en Electron con `file://`, solo con clics en el DOM, comprobando en cada turno que la mano, el contador, CASH y BET coinciden con el modelo;
  - revisión adversarial con 8 defectos confirmados y arreglados;
  - 273 tests del modelo en verde.

**Modelo:** Opus, `high`, en 2 sesiones (fichas y mesa, luego cajas e interfaz) · **Tokens:** ~400–800k
**Listo cuando:** se juega igual que en la Fase 1 y ningún archivo de `game/` toca `document`.

---

## Fase 4: Infraestructura moderna
**Objetivo:** preparar el proyecto para Three.js.

- [x] Pasar Electron Forge a su **plantilla con Vite** y convertir los 17 `<script>` globales en módulos ES (`import`/`export`).
- [x] Actualizar `three` y empezar a usarlo de verdad.
- [x] Opcional: `contextIsolation: true` con un preload para el IPC.
- [x] Comprobar que `npm run make` sigue generando el instalador.

**Resultado:**
- **Forge con el plugin de Vite** (el de su plantilla). `electron/main.js`, `electron/preload.js` y las escenas son módulos ES. Recursos en `public/`.
- **Menú en módulos:** `view/menu.js`, `view/record.js` y `view/desktop.js`. Ya no quedan scripts globales.
- **Aislamiento:** `contextIsolation: true` y sin `nodeIntegration`. Las páginas solo ven `window.killdominoDesktop`.
- **Récord:** lo guarda el proceso principal en `record.json`, porque con el servidor de Vite la página cambia de origen y no vería el `localStorage` de `file://`. Se migra el récord antiguo.
- **Squirrel:** el instalador de Windows crea y quita los accesos directos (`electron/squirrel.js`).
- **`three`:** pasa a r187. En esta fase solo se comprueba que Vite lo sirve y que WebGL2 dibuja dentro de Electron; el primer `<canvas>` llega en la Fase 5.
- **Arreglo para Node 26:** `extract-zip` se sustituye por `@electron-internal/extract-zip` (`overrides`). Sin eso, `npm run make` se cortaba en silencio, igual que la instalación de Electron.
- **Comprobado:**
  - partidas automáticas completas con `npm run start` (Vite) y con el ejecutable empaquetado (`file://` dentro del asar), sin errores ni avisos en consola;
  - Escape, récord y navegación a win/lose;
  - `npm run make` genera `killdomino-1.0.0 Setup.exe`.

**Modelo:** Sonnet, `high` · **Tokens:** ~200–400k
**Listo cuando:** el juego 2D arranca con Vite y el empaquetado funciona.

---

## Fase 5: Prototipo 3D mínimo
**Antes de la sesión, sin gastar tokens:** decide el estilo. Busca 3 o 4 imágenes de referencia y elige la cámara: fija, inclinada, "sentado a la mesa".

- [x] Crear `view/three/`: un `<canvas>` debajo de la interfaz DOM.
- [x] Mesa: un plano con la textura `public/sprites/UI/backgrounds/tapete.png`.
- [x] Fichas **generadas por código**: una caja con bordes redondeados y las caras texturizadas con los sprites actuales. Usar `NearestFilter` para no perder el pixel-art.
- [x] Clic sobre fichas mediante **raycasting**.
- [x] Ajustar el aspect de la cámara al redimensionar la ventana. Esto sustituye `screen_resolution.js`.
- [x] Un interruptor para cambiar entre vista 2D y 3D mientras dure el desarrollo.

**Resultado:**
- **Cámara cenital** (decisión del usuario): perspectiva casi vertical con 8° de inclinación, en `CAMERA` de `view/three/scene.js`. En el plano de la mesa, una unidad del mundo es un píxel del escenario.
- **Cómo funciona:** la vista DOM sigue siendo el motor de colocación. Sus `<img>` de mesa y mano siguen ahí, invisibles, y cada fotograma cada ficha 3D copia el centro de su `<img>` y sus clases (x2, flipped, quemada, rechazada). Así el reparto, el deslizamiento de la mesa, la caja, la poda y el temblor de la TNT se ven en 3D sin tocar el controlador ni el modelo.
- **Fichas:** `RoundedBoxGeometry` de hueso con el sprite en la cara de arriba (`NearestFilter`, sin mipmaps) y sombras de una lámpara.
- **GIF especiales:** se decodifican fotograma a fotograma con `ImageDecoder` (WebCodecs), porque `drawImage` de un GIF da siempre el primero. Si falla, se ve el primer fotograma quieto.
- **Entrada:** raycasting en `#stage` en fase de captura. El hover levanta la ficha y abre el infoBox; el clic la juega; un doble clic sobre una ficha no roba. Mientras la vista anima o en pausa no responde, como en 2D.
- **Resize:** el escenario es siempre 16:9 (`#scaler` añade bandas), así que el aspect es fijo; al redimensionar cambia la resolución del canvas.
- **`toStage` / `stageRect`:** ahora deshacen el temblor de `#stage` (clases shake1-7). Si no, en 3D el temblor se aplicaba dos veces y el rayo fallaba.
- **Interruptor:** F3 en cualquier momento, `scenes/game.html?view=3d|2d`, y la última vista elegida se recuerda. Three.js se carga solo al entrar en 3D. Si se pierde el contexto WebGL y no vuelve en 3 s, se pasa a 2D.
- **Comprobado:**
  - partidas completas en 3D en el navegador, en `npm run start` y en el ejecutable empaquetado, con clics en coordenadas resueltos por raycasting y comprobando cada vez que el rayo da con la ficha pedida (0 fallos);
  - en Electron, ratón y teclado reales: hover, clic, doble clic, F3, pausa;
  - con el temblor máximo, 280 de 280 aciertos;
  - revisión adversarial con 8 defectos confirmados y 1 probable, todos arreglados;
  - 273 tests del modelo en verde.
- **Pendiente para la Fase 6:** animaciones propias del 3D. Ahora las fichas aparecen, se deslizan y se queman siguiendo a las del DOM, sin físicas ni arcos.

**Modelo:** Opus, `high` · **Tokens:** ~500k–1M
**Listo cuando:** se juega una partida entera en 3D, aunque sea sin animaciones.

---

## Fase 6: Animaciones y efectos 3D
Hazla en sesiones cortas, **una por bloque**:

- [x] Jugar y robar ficha con tweens (GSAP o `@tweenjs/tween.js`) enganchados a la cola de eventos.
- [x] Combos: sacudida de cámara y textos flotantes, que pueden seguir en DOM.
- [x] Fichas especiales: partículas para la TNT y el fuego, brillo para la botella, etc.
- [x] Cajas y objetos: aparición y apertura.
- [x] Agarrar fichas: el jugador puede coger una ficha de la mano con el ratón y moverla libremente por la mesa. Al soltarla sobre la mesa se juega (si no encaja, vuelve a la mano); al soltarla en la mano cambia de sitio.
- [x] Cámara del jugador: ver la mesa sentado a ella, con la cenital como alternativa (F4).

**Resultado:**
- **Sin librería de tweens:** cada ficha 3D tiene una pose propia (posición, giro, escala) que persigue a la de su `<img>` DOM. Las animaciones toman esa pose un rato y la devuelven; las curvas están en `view/three/anim.js` y respetan `?speed=N`.
- **Enganche con la cola:** `view/dom/fx.js` es un bus de avisos. `controller.js` e `items.js` avisan de lo que pasa (jugada, puntos, mecha, explosión, quema, cerveza, cambio de ficha, objeto, caja) y `view/three/effects.js` los escucha. En 2D nadie escucha. La mesa marca en cada `<img>` de dónde viene la ficha (`data-origin`: player, rat, start, blank, bottle) y su `uid`.
- **Llegadas:**
  - la ficha jugada vuela desde la mano (o desde donde la soltó el jugador) girando a horizontal;
  - la de la rata viene desde arriba, la inicial cae girando y la blanca sale del objeto;
  - el reparto y el robo salen boca abajo del contador y se dan la vuelta;
  - el demonio y el imán voltean la ficha y cambian el sprite cuando está boca abajo;
  - al aterrizar, polvo y un golpe de cámara.
- **Combos:** temblor de cámara por "trauma", proporcional a los puntos, y chispas (arcoíris si es x2). Los textos `+N` siguen en el DOM. La cámara que tiembla no es la que coloca las fichas (`layout`), así que el temblor mueve todo el plano.
- **Fichas especiales:** partículas de píxeles cuadrados (`view/three/particles.js`).
  - El fuego echa llamas, la TNT chispas, el imán destellos azules y las x2 arcoíris.
  - La cerveza tiene un halo dorado que late, y al beberla sube y se desvanece.
  - La mecha de la TNT chisporrotea; la explosión trae fogonazo, humo y temblor fuerte, y las fichas quemadas salen volando con rebote.
- **Caja y objetos:** la caja levanta polvo al caer, saca chispas de su contorno al abrirse y lanza astillas al romperse. Al usar un objeto salen chispas de su contorno.
  - Como el canvas está debajo del DOM, los efectos de la interfaz salen del borde de los elementos.
  - La oferta, bajo la pantalla oscura, no lleva partículas.
- **Agarrar fichas** (`view/three/input.js`):
  - **Agarrar:** se mantiene el botón y se mueve más de 8 px. La ficha se levanta, sigue al ratón y se inclina con el movimiento.
  - **Halo bajo la ficha:** verde si encaja, rojo si no (lo responde el modelo con `legalPlays`).
  - **Soltar en la mesa:** se intenta jugar y vuela desde ahí. Si no encaja, se rechaza y vuelve.
  - **Soltar en la mano:** cambia de sitio (`hand.movePiece`, solo presentación).
  - **Soltar fuera del escenario:** se cancela.
  - **Pausa a mitad o ventana sin foco:** la ficha vuelve y no se juega nada.
  - **Clic:** como en 2D, solo cuenta si se pulsa y se suelta sobre la misma ficha.
- **Cámara del jugador** (`view/three/scene.js`, por defecto):
  - **Encuadre:** sentado en el lado del jugador, mirando hacia la rata; el fondo queda libre para ella (Fase 7). Mesa con canto de madera, suelo y niebla oscura.
  - **F4** cambia entre la del jugador y la cenital con un travelling corto. `?camera=player|top` fuerza una al cargar y la última se recuerda en localStorage (`killdomino.camera`).
  - **Tres cámaras:** `layout` (cenital fija) sigue colocando las fichas donde dice el DOM; `view` es el encuadre elegido, y `camera` es `view` más el temblor.
  - **La mano, de pie:** en el borde de la mesa, inclinada hacia atrás como un atril, en el orden y con la x del DOM.
  - **Lo que se mide en pantalla:** las zonas de soltar, el orden al reordenar y el texto de ayuda se calculan donde se ven las fichas 3D (`screenRect`, `handTop`, `screenX` de `tiles.js`), no con las `<img>`. Los efectos que salen de la interfaz (contador, objeto, caja) usan `screenToTable`: el punto de la mesa que se ve bajo ese elemento.
  - **Arrastre:** sobre la mesa, la ficha va bajo el puntero, inclinada hacia el jugador; sobre la mano se desliza de pie por la fila.
  - **Hover:** la ficha de pie se acerca a la cámara en vez de subir, para no escaparse del ratón.
  - **Fichas de la mesa en el borde:** el DOM guarda hasta 16 y deja las viejas fuera de pantalla. Con esta cámara se verían tras el canto, así que se encogen hasta desaparecer al llegar al borde del tapete.
  - **Partículas:** salen de la cara de la ficha con su giro (`localToWorld`), tumbada o de pie.
  - **Mesa:** el tapete lleva mipmaps para que no parpadee de lejos. Tiene cuerpo de madera bajo el canto, para que no se vea el suelo por debajo.
  - **Comprobado:**
    - En Electron, con ratón real:
      - el hover se mantiene;
      - reordenar, soltar una ficha que no encaja (vuelve), jugar arrastrando y jugar con clic;
      - F4 a mitad de arrastre (la zona se recalcula);
      - Alt+F4 no cambia la cámara.
    - Partida automática completa con la cámara del jugador (ganada) y otra con la cenital, sin errores.
    - Revisión adversarial: 12 defectos confirmados y 1 probable, todos arreglados.
- **Comprobado:**
  - En Electron, con ratón y teclado reales:
    - reordenar, soltar una ficha que no encaja (vuelve) y jugar arrastrando;
    - Escape a mitad de arrastre, pulsar en el tapete y soltar sobre una ficha;
    - hover, doble clic, F3 y pausa.
  - Partida automática en 3D con clics, arrastres y reordenados, sin errores ni desajustes vista/modelo. Cada clic se comprueba contra el raycasting.
  - Revisión adversarial: 11 defectos confirmados y 2 probables, todos arreglados.
  - 273 tests del modelo en verde.

**Modelo:** Opus, `high`; Sonnet para ajustes · **Tokens:** ~500k–1M

---

## Fase 7: La rata y el ambiente
- [ ] Rata: empezar con un **sprite plano** (billboard) que use `sprites/rat/`. Pasar a un modelo animado solo si consigues el asset hecho en Blender o comprado; Claude no puede modelarlo.
- [ ] Luz cálida de bar y viñeta.
- [ ] Opcional: post-procesado pixelado con `RenderPixelatedPass` de los ejemplos de three.
- [ ] Opcional: `PositionalAudio` para el ambiente del bar.

**Modelo:** Opus, `high` · **Tokens:** ~300–600k

---

## Fase 8: Pulido y entrega
- [ ] Rendimiento: `dispose()` de geometrías y texturas, menos luces y sombras, reutilizar materiales.
- [ ] Borrar `screen_resolution.js`, el CSS que ya no se use y el interruptor 2D/3D.
- [ ] Probar el empaquetado en Windows con `npm run make`.
- [ ] Opcional: una revisión final con `/code-review`.

**Modelo:** Sonnet, `medium`; Opus para bugs raros · **Tokens:** ~200–500k

---

## Resumen

| Fase | Qué | Sesiones | Tokens aprox. |
|---|---|---|---|
| 0 | Preparación + `CLAUDE.md` | 1 | 0,1–0,2 M |
| 1 | Bugs en 2D | 1–2 | 0,2–0,4 M |
| 2 | Modelo de estado puro | 4 | 0,9–1,5 M |
| 3 | El 2D sobre el modelo | 2 | 0,4–0,8 M |
| 4 | Vite + módulos | 1 | 0,2–0,4 M |
| 5 | Prototipo 3D | 1–2 | 0,5–1 M |
| 6 | Animaciones 3D | 3–4 | 0,5–1 M |
| 7 | Rata y ambiente | 1–2 | 0,3–0,6 M |
| 8 | Pulido | 1 | 0,2–0,5 M |
| **Total** | | **~15–20** | **≈ 3,3–6,4 M** |

**Puntos donde puedes parar y aun así tener algo útil:**
- Tras la **Fase 1**: un juego 2D sin bugs.
- Tras la **Fase 3**: un juego 2D con código limpio y testeado.
- Tras la **Fase 5**: una demo 3D jugable.
