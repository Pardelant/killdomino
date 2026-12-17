// Arranque de la escena de juego: conecta la entrada del jugador con el controlador.

import { $ } from './dom.js';
import { startMusic } from './audio.js';
import * as controller from './controller.js';
import * as hand from './hand.js';
import * as items from './items.js';
import { setupPause } from './pause.js';
import { liftCurtain, setupStage } from './stage.js';
import { wait } from './timing.js';

// En Electron (nodeIntegration) hay IPC con el proceso principal. En un navegador, no.
const ipc = typeof window.require === 'function' ? window.require('electron').ipcRenderer : null;

const RECORD_KEY = 'data'; // la misma clave que lee el menú principal

function readRecord() {
  return Number(JSON.parse(localStorage.getItem(RECORD_KEY) || '0')) || 0;
}

const navigation = {
  win: () => (ipc ? ipc.send('win') : window.location.assign('win.html')),
  lose: () => (ipc ? ipc.send('lose') : window.location.assign('lose.html')),
  saveRecord: (record) => localStorage.setItem(RECORD_KEY, JSON.stringify(record)),
};

function setupInput() {
  hand.setPieceClickHandler((uid) => controller.act({ type: 'playPiece', uid }));
  $('passB').addEventListener('click', () => controller.act({ type: 'pass' }));
  $('taptap').addEventListener('dblclick', () => controller.act({ type: 'drawPiece' }));
  items.setup({
    use: () => controller.act({ type: 'useItem' }),
    pick: async (index) => {
      if (!(await controller.act({ type: 'pickItem', index }))) items.reopenOffer();
    },
  });
  setupPause({
    quit: () => (ipc ? ipc.send('close-app') : window.close()),
  });
}

async function main() {
  setupStage();
  setupInput();
  startMusic();
  await wait(500);
  liftCurtain();
  const seed = Math.floor(Math.random() * 0x7fffffff) + 1;
  // Acceso para depurar desde la consola de DevTools.
  window.killdomino = { state: controller.debugState, act: controller.act };
  await controller.start({ seed, record: readRecord(), navigation });
}

main();
