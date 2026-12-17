// Arranque de la escena de juego: conecta la entrada del jugador con el controlador.

import { $ } from './dom.js';
import { startMusic } from './audio.js';
import * as controller from './controller.js';
import * as hand from './hand.js';
import * as items from './items.js';
import { setupPause } from './pause.js';
import { liftCurtain, setupStage } from './stage.js';
import { wait } from './timing.js';
import { closeApp } from '../desktop.js';
import { readRecord, saveRecord } from '../record.js';
import { legalPlays } from '../../game/index.js';
import { getView3d, getViewMode, setViewMode, setupViewMode } from './viewmode.js';

// Las escenas son páginas hermanas (scenes/*.html): se navega con enlaces relativos, igual
// con el servidor de Vite, empaquetado con file:// o en un navegador.
const navigation = {
  win: () => window.location.assign('win.html'),
  lose: () => window.location.assign('lose.html'),
  saveRecord,
};

function setupInput() {
  hand.setPieceClickHandler((uid) => controller.act({ type: 'playPiece', uid }));
  // Para la vista 3D al arrastrar una ficha: ¿encajaría? (lo responde el modelo).
  hand.setPlayableCheck((uid) => {
    const state = controller.debugState();
    return Boolean(state) && legalPlays(state).some((play) => play.uid === uid);
  });
  $('passB').addEventListener('click', () => controller.act({ type: 'pass' }));
  $('taptap').addEventListener('dblclick', () => controller.act({ type: 'drawPiece' }));
  items.setup({
    use: () => controller.act({ type: 'useItem' }),
    pick: async (index) => {
      if (!(await controller.act({ type: 'pickItem', index }))) items.reopenOffer();
    },
  });
  setupPause({
    quit: closeApp,
  });
}

async function main() {
  setupStage();
  setupInput();
  await setupViewMode();
  startMusic();
  await wait(500);
  liftCurtain();
  const seed = Math.floor(Math.random() * 0x7fffffff) + 1;
  // Acceso para depurar desde la consola de DevTools (también en la app empaquetada).
  window.killdomino = {
    state: controller.debugState,
    act: controller.act,
    legalPlays,
    view: { get: getViewMode, set: setViewMode, three: () => getView3d()?.debug() },
  };
  await controller.start({ seed, record: readRecord(), navigation });
}

main();
