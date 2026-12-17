// Menú principal (scenes/main_menu.html).

import { closeApp } from './desktop.js';
import { readRecord } from './record.js';
import { openRulebook } from './rulebook.js';

const atmos = document.getElementById('atmos');
atmos.volume = 0.1;
atmos.loop = true;
atmos.play().catch(() => {});

document.getElementById('playButton').addEventListener('click', () => {
  window.location.href = 'game.html';
});

document.getElementById('exitButton').addEventListener('click', closeApp);

document.getElementById('rulesButton').addEventListener('click', () => openRulebook());

document.getElementById('score').innerText = `BEST SCORE ${readRecord()}`;
