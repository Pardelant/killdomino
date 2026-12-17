// Escenario de 1920x1080 escalado a la ventana, cursor propio y cortina de carga.
// Sustituye a screen_resolution.js: ya no hace falta el IPC ni reescribir reglas de CSS.

import { $ } from './dom.js';

export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

let scale = 1;

// Escala actual del escenario respecto a 1920x1080 (la vista 3D ajusta su resolución).
export const stageScale = () => scale;

function fit() {
  scale = Math.min(window.innerWidth / STAGE_WIDTH, window.innerHeight / STAGE_HEIGHT);
  $('scaler').style.transform = `scale(${scale})`;
  $('cursor').style.transform = `scale(${scale})`;
}

// Convierte coordenadas de ventana a coordenadas locales del escenario (0..1920, 0..1080).
// #scaler solo se escala; #stage además tiembla con los combos (clases shake1..7, que lo
// giran y desplazan). Se deshace ese temblor para que el resultado sea el punto del
// escenario sin transformar, el mismo en que se dibujan sus hijos (incluido el canvas 3D).
export function toStage(x, y) {
  const rect = $('scaler').getBoundingClientRect();
  const px = (x - rect.left) / scale;
  const py = (y - rect.top) / scale;
  const transform = getComputedStyle($('stage')).transform;
  if (!transform || transform === 'none') return { x: px, y: py };
  // transform-origin de #stage: su centro.
  const local = new DOMMatrix(transform).inverse()
    .transformPoint(new DOMPoint(px - STAGE_WIDTH / 2, py - STAGE_HEIGHT / 2));
  return { x: local.x + STAGE_WIDTH / 2, y: local.y + STAGE_HEIGHT / 2 };
}

// Rectángulo de un elemento en coordenadas del escenario (el centro es exacto; el tamaño
// es el de su caja en pantalla).
export function stageRect(element) {
  const rect = element.getBoundingClientRect();
  const centre = toStage(rect.left + rect.width / 2, rect.top + rect.height / 2);
  const width = rect.width / scale;
  const height = rect.height / scale;
  return { left: centre.x - width / 2, top: centre.y - height / 2, width, height };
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
