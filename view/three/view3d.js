// Vista 3D de la mesa: Three.js dibuja el tapete, las fichas y los efectos; el resto de
// la interfaz sigue en el DOM. Se activa y desactiva en caliente (view/dom/viewmode.js).

import { $ } from '../dom/dom.js';
import { stageScale, toStage } from '../dom/stage.js';
import { createScene } from './scene.js';
import { createTiles } from './tiles.js';
import { createInput } from './input.js';
import { createEffects } from './effects.js';

// Si el contexto WebGL se pierde y no vuelve en este tiempo, se vuelve a la vista 2D
// (si no, la mesa y la mano quedarían invisibles: las <img> del DOM están ocultas en 3D).
const CONTEXT_LOST_GRACE_MS = 3000;

let view = null;
let frame = 0;
let last = 0;
let onFail = () => {};

function build() {
  const context = createScene();
  const tiles = createTiles(context);
  const effects = createEffects({ ...context, tiles });
  const input = createInput({ setRay: context.setRay, tiles });
  const stage = $('stage');
  stage.insertBefore(context.canvas, stage.firstChild);
  const onResize = () => effects.setScale(context.setResolution(stageScale()));
  window.addEventListener('resize', onResize);
  onResize();

  let lostTimer = null;
  context.canvas.addEventListener('webglcontextlost', () => {
    clearTimeout(lostTimer);
    lostTimer = setTimeout(() => {
      console.warn('Se perdió el contexto WebGL: vuelta a la vista 2D.');
      destroy();
      onFail();
    }, CONTEXT_LOST_GRACE_MS);
  });
  context.canvas.addEventListener('webglcontextrestored', () => clearTimeout(lostTimer));

  return { ...context, tiles, effects, input, onResize, stopLostTimer: () => clearTimeout(lostTimer) };
}

function render(now) {
  const dt = Math.min(Math.max((now - (last || now)) / 1000, 0), 0.05);
  last = now;
  view.input.update();
  view.tiles.sync(now);
  view.effects.update(now, dt);
  view.updateCamera(now, dt);
  view.renderer.render(view.scene, view.camera);
  frame = requestAnimationFrame(render);
}

// `fail`: qué hacer si la vista 3D deja de funcionar a mitad de partida.
export function enable({ fail } = {}) {
  if (fail) onFail = fail;
  view ||= build();
  view.input.attach();
  view.effects.attach();
  last = 0;
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(render);
}

export function disable() {
  if (!view) return;
  cancelAnimationFrame(frame);
  view.input.detach();
  view.effects.detach();
  view.tiles.clear();
  view.resetCamera();
}

// Desmonta la escena entera (canvas, renderer, listeners). La próxima vez se crea de nuevo.
function destroy() {
  if (!view) return;
  disable();
  view.stopLostTimer();
  window.removeEventListener('resize', view.onResize);
  view.renderer.dispose();
  view.canvas.remove();
  view = null;
}

// Para depurar y para las pruebas: la escena y qué ficha hay en un punto del escenario.
export function debug() {
  return view && {
    ...view,
    pickAt: (x, y) => view.input.pick(x, y),           // en px del escenario
    pickAtClient: (x, y) => { const p = toStage(x, y); return view.input.pick(p.x, p.y); },
  };
}
