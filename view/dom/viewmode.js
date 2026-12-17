// Interruptor 2D / 3D mientras dure el desarrollo del 3D.
//
// - F3 cambia de vista en cualquier momento de la partida.
// - `scenes/game.html?view=3d` (o `?view=2d`) fuerza una al cargar.
// - La última elegida se recuerda en localStorage.
//
// La vista 3D se carga solo cuando se usa (import dinámico): en 2D no se descarga Three.js.

import { $ } from './dom.js';

const KEY = 'killdomino.view';
let current = '2d';    // la vista que se ve
let requested = '2d';  // la última pedida (puede ir por delante mientras carga Three.js)
let view3d = null;

function initialMode() {
  const fromUrl = new URLSearchParams(window.location.search).get('view');
  if (fromUrl === '2d' || fromUrl === '3d') return fromUrl;
  return localStorage.getItem(KEY) === '3d' ? '3d' : '2d';
}

function apply(mode) {
  current = mode;
  $('stage').classList.toggle('view3d', mode === '3d');
  localStorage.setItem(KEY, mode);
  return mode;
}

export async function setViewMode(mode) {
  requested = mode;
  if (mode === '2d') {
    view3d?.disable();
    return apply('2d');
  }
  try {
    view3d ||= await import('../three/view3d.js');
    // Mientras cargaba se pudo pedir otra cosa (F3 dos veces): manda la última petición.
    if (requested !== '3d') return current;
    view3d.enable({ fail: () => setViewMode('2d') });
  } catch (error) {
    console.warn('No se pudo iniciar la vista 3D; se sigue en 2D.', error);
    return setViewMode('2d');
  }
  return apply('3d');
}

export const getViewMode = () => current;
export const getView3d = () => view3d;

export function setupViewMode() {
  document.addEventListener('keydown', (event) => {
    if (event.key === 'F3' && !event.repeat) {
      event.preventDefault();
      setViewMode(requested === '3d' ? '2d' : '3d');
    }
  });
  return setViewMode(initialMode());
}
