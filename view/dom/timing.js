// Tiempo de la vista. Las esperas solo sirven para animar: las reglas ya están resueltas
// en el modelo cuando la vista empieza a reproducir los eventos.
// Las esperas respetan la pausa: si el juego está en pausa al acabar el plazo, se quedan
// esperando a que se reanude.

// `?speed=N` en la URL acelera las esperas (solo para probar; las animaciones CSS no cambian).
const speed = Math.max(1, Number(new URLSearchParams(window.location.search).get('speed')) || 1);

// Factor de velocidad (las animaciones 3D también lo usan para no quedarse atrás).
export const timeScale = () => speed;

let paused = false;
let resumeWaiters = [];

export function isPaused() {
  return paused;
}

export function setPaused(value) {
  paused = value;
  if (!paused) {
    const waiters = resumeWaiters;
    resumeWaiters = [];
    waiters.forEach((resolve) => resolve());
  }
}

// Resuelve en cuanto el juego no está en pausa.
export function whenRunning() {
  return paused ? new Promise((resolve) => resumeWaiters.push(resolve)) : Promise.resolve();
}

// Espera `ms` milisegundos (y a que no haya pausa).
export async function wait(ms) {
  if (ms > 0) await new Promise((resolve) => setTimeout(resolve, ms / speed));
  await whenRunning();
}

// Resuelve con el primer clic en `element`.
export function nextClick(element) {
  return new Promise((resolve) => {
    element.addEventListener('click', (event) => resolve(event), { once: true });
  });
}
