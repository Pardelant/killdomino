// Marcadores fijos: dinero (#vidaJugador), apuesta (#ratHp) y fichas por robar.
// La vista lleva su propio "dinero mostrado": cambia cuando lo dice la animación, no
// cuando cambia el estado del modelo.

import { $, flashClass } from './dom.js';

let shownCash = 0;

export function setCash(cash) {
  shownCash = cash;
  $('vidaJugador').textContent = `CASH ${cash}$`;
}

export function getCash() {
  return shownCash;
}

export function setBet(bet) {
  $('ratHp').textContent = `BET ${bet}$`;
}

export function setDrawCounter(remaining, total) {
  $('contadorFichas').textContent = `${remaining}/${total}`;
}

// Temblor corto del dinero o de la apuesta cuando cambian.
export function shakeCash() {
  flashClass($('vidaJugador'), 'vibrarHpLoss', 200);
}

export function shakeBet() {
  flashClass($('ratHp'), 'vibrarHpLoss', 200);
}

export function flashCash() {
  flashClass($('vidaJugador'), 'cashFlash', 200);
}
