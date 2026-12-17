// La rata habla (#enemyText): máquina de escribir con ruido de fondo.
// Las frases van en cola para que no se mezclen las letras.

import { $, hide, show } from './dom.js';
import { play, stop } from './audio.js';
import { wait } from './timing.js';

let queue = Promise.resolve();

async function speak(text) {
  const box = $('enemyText');
  box.innerHTML = '';
  play('ruido', { volume: 1, loop: true });
  show(box);
  for (const char of text) {
    if (char === ' ') {
      box.innerHTML += '&nbsp;';
      continue;
    }
    box.append(char);
    await wait(100);
  }
  stop('ruido');
  await wait(3000);
  box.innerHTML = '';
  hide(box);
}

// Encola una frase. No bloquea a quien la llama.
export function say(text) {
  queue = queue.then(() => speak(text));
  return queue;
}
