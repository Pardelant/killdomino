// Escenario de 1920x1080 escalado a la ventana, cursor propio y cortina de carga.
// Sustituye a screen_resolution.js: ya no hace falta el IPC ni reescribir reglas de CSS.

import { $ } from './dom.js';

export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

let scale = 1;

function fit() {
  scale = Math.min(window.innerWidth / STAGE_WIDTH, window.innerHeight / STAGE_HEIGHT);
  $('scaler').style.transform = `scale(${scale})`;
  $('cursor').style.transform = `scale(${scale})`;
}

// Convierte coordenadas de ventana a coordenadas del escenario.
export function toStage(x, y) {
  const rect = $('stage').getBoundingClientRect();
  return { x: (x - rect.left) / scale, y: (y - rect.top) / scale };
}

// Rectángulo de un elemento en coordenadas del escenario.
export function stageRect(element) {
  const rect = element.getBoundingClientRect();
  const topLeft = toStage(rect.left, rect.top);
  return { left: topLeft.x, top: topLeft.y, width: rect.width / scale, height: rect.height / scale };
}

function setupCursor() {
  const cursor = $('cursor');
  let timer = null;
  document.addEventListener('mousemove', (event) => {
    cursor.style.left = `${event.clientX}px`;
    cursor.style.top = `${event.clientY}px`;
  });
  document.addEventListener('mousedown', () => {
    cursor.src = '../sprites/UI/cursors/click.gif';
    clearTimeout(timer);
    timer = setTimeout(() => { cursor.src = '../sprites/UI/cursors/Cursor.png'; }, 400);
  });
}

export function setupStage() {
  fit();
  window.addEventListener('resize', fit);
  setupCursor();
}

// Quita la cortina negra de carga (de golpe, como el original).
export function liftCurtain() {
  $('blackScreen').style.display = 'none';
}
