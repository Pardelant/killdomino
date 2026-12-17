// Menú principal (scenes/main_menu.html).

import { closeApp } from './desktop.js';
import { readRecord } from './record.js';

const atmos = document.getElementById('atmos');
atmos.volume = 0.1;
atmos.loop = true;
atmos.play().catch(() => {});

document.getElementById('playButton').addEventListener('click', () => {
  window.location.href = 'game.html';
});

document.getElementById('exitButton').addEventListener('click', closeApp);

document.getElementById('score').innerText = `BEST SCORE ${readRecord()}`;
