// Pantalla de fin de mano (#gainsContainer) y animación del cobro.
//
// La secuencia termina cuando el jugador pulsa NEXT: hasta entonces la cola de eventos
// queda parada, así que la moneda, las apuestas y la caja se ven después.

import { $, hide, show } from './dom.js';
import { duckMusic, play, resetMusic } from './audio.js';
import * as hud from './hud.js';
import { isPaused, nextClick, wait } from './timing.js';

const TEXTS = ['scoreContainer', 'bonusContainer', 'finalScoreContainer', 'nextStageContainer'];

async function typewrite(element, text) {
  element.innerText = '';
  for (const char of text) {
    play('mechanicalSound', { volume: 1 });
    element.innerText += char;
    await wait(130);
  }
}

// Muestra el resultado de la mano y espera a NEXT.
// `player`/`rat`: puntos de la mano; `clean`, `diff`, `money`: del evento handEnded.
export async function showResult({ player, rat, clean, diff, money, config }) {
  await wait(500);
  duckMusic();
  show($('filterScreen'));
  await wait(500);
  show($('gainsContainer'));
  await wait(1000);

  const score = $('scoreContainer');
  score.innerText = `Player score: ${player}\n Oponent score: ${rat}`;
  if (player > rat * 5) score.classList.add('comboAnimation');
  await wait(700);

  if (clean) {
    play('bonusAudio');
    $('bonusContainer').innerText = `¡BONUS x${config.cleanHandMultiplier} FOR CLEAN HAND!`;
    await wait(800);
  }

  const final = clean ? diff * config.cleanHandMultiplier : diff;
  await typewrite($('finalScoreContainer'), `FINAL SCORE:\n ${final}`);
  await wait(500);
  $('nextStageContainer').innerText = `CASH EARNED:\n ${final} x ${config.betCombo} = ${money}$`;
  await wait(500);

  const next = $('nextStage');
  show(next);
  do { await nextClick(next); } while (isPaused());
  close();
}

function close() {
  TEXTS.forEach((id) => { $(id).innerText = ''; });
  $('scoreContainer').classList.remove('comboAnimation');
  hide($('nextStage'));
  hide($('gainsContainer'));
  hide($('filterScreen'));
  resetMusic();
}

// Tras NEXT: el dinero ganado o perdido flota sobre CASH y el marcador se actualiza.
export async function collect(money) {
  await wait(500);
  const loss = $('hpLoss');
  loss.textContent = `${money}$`;
  loss.classList.add('fadeOut');
  await wait(300);
  play('loseHP');
  hud.setCash(Math.max(0, hud.getCash() + money));
  hud.shakeCash();
  await wait(200);
  loss.classList.remove('fadeOut');
  loss.textContent = '';
}

// Bonus de la moneda: la hucha se abre, "+N$" flota y el dinero destella en azul.
export async function coin(amount, itemImage) {
  await wait(300);
  itemImage.src = '../sprites/objects/coin_animation.png';
  await wait(200);
  play('moneyPig');
  const gain = $('hpGain');
  gain.textContent = `+${amount}$`;
  gain.classList.add('fadeOut');
  await wait(1000);
  gain.classList.remove('fadeOut');
  gain.textContent = '';
  play('singleCoinSound', { volume: 0.9 });
  hud.setCash(hud.getCash() + amount);
  itemImage.src = '../sprites/objects/coin_s.png';
  hud.flashCash();
}

