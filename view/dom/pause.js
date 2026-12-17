// Menú de pausa (Escape, con la ventana del juego enfocada). A diferencia del original, la
// pausa detiene de verdad la cola de animaciones y la entrada del jugador, y restaura los
// volúmenes al salir.

import { $, hide, show } from './dom.js';
import { duckForPause, restoreAfterPause } from './audio.js';
import { isPaused, setPaused } from './timing.js';

export function togglePause() {
  const stage = $('stage');
  const menu = $('pauseMenu');
  if (isPaused()) {
    setPaused(false);
    stage.classList.remove('paused');
    restoreAfterPause();
    hide(menu);
  } else {
    setPaused(true);
    stage.classList.add('paused');
    duckForPause();
    show(menu);
  }
}

export function setupPause({ quit }) {
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !event.repeat) togglePause();
  });
  $('exitButton').addEventListener('click', quit);
}
