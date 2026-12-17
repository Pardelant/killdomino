// Combos e intensidad ("juice"). Es solo presentación: el modelo no sabe nada de esto.
//
// - #combo / #comboIA muestran los puntos acumulados de la mano ("+N").
// - Cada ficha suena con un bip de tono creciente (bip1..bip7).
// - Si lo que va ganando el jugador se acerca a su dinero, la intensidad sube: temblor
//   de pantalla (shake2..7), viñeta, capa de música con efectos y, en el nivel 7,
//   pantalla en negativo con un golpe de bajo.

import { $, show, hide } from './dom.js';
import { play, resetMusic, setMusic, stop } from './audio.js';
import { wait } from './timing.js';

// Umbral (fracción del dinero) para pasar al nivel siguiente, desde el nivel 1.
const STEPS = [
  { threshold: 0.1 },
  { threshold: 0.2 },
  { threshold: 0.3, music: [0.10, 0.15], vignette: [0, 0.05, 0.1, 0.15, 0.2, 0.25] },
  { threshold: 0.4, music: [0.15, 0.30], vignette: [0.3, 0.35, 0.4, 0.45] },
  { threshold: 0.5, music: [0.05, 0.50], vignette: [0.5, 0.55, 0.6, 0.65] },
  { threshold: 0.6, music: [0, 0.70], vignette: [0.7, 0.75, 0.8, 0.85, 0.9, 0.95] },
];

const MAX_LEVEL = 7;
let level = 1;
// Cada jugada (y cada reset) invalida la animación anterior que siga esperando, para que
// no escriba un combo viejo ni vuelva a subir la intensidad tras cerrar la mano.
let generation = 0;

const stage = () => $('stage');

function negative() {
  show($('negativeScreen'));
  play('impactBass');
  setTimeout(() => stop('impactBass'), 3700);
}

function bip() {
  play(`bip${level}`, { volume: 0.2 });
}

async function climb(estimate, cash, id) {
  while (id === generation && level < MAX_LEVEL && estimate > STEPS[level - 1].threshold * cash) {
    const step = STEPS[level - 1];
    level += 1;
    stage().classList.add(`shake${level}`);
    if (step.music) setMusic(...step.music);
    if (level === MAX_LEVEL) negative();
    for (const opacity of step.vignette || []) {
      if (id !== generation) return;
      $('vignetteScreen').style.opacity = String(opacity);
      await wait(100);
    }
  }
}

function setCombo(element, total) {
  element.classList.remove('x2text');
  element.textContent = `+${total}`;
  element.classList.add('comboAnimation');
}

// El jugador ha puntuado. `total` = puntos de la mano; `remaining` = fichas que le quedan
// (en mano y por robar); `estimate` = dinero que ganaría ahora mismo.
export async function playerScored({ points, x2, total, remaining, estimate, cash }) {
  const id = ++generation;
  if (level === MAX_LEVEL) negative();
  bip();
  const combo = $('combo');
  if (x2) {
    // D1: el x2 duplica solo esta ficha. Primero sin el doble y luego con él.
    setCombo(combo, total - points / 2);
    await wait(400);
    if (id !== generation) return;
    play('x2effect');
    combo.textContent = 'x2';
    combo.classList.add('x2text');
    await wait(300);
    if (id !== generation) return;
  }
  setCombo(combo, total);
  if (remaining > 1) await climb(estimate, cash, id);
}

// La rata ha puntuado: sigue la escala de bips desde donde la dejó el jugador.
export function ratScored(ratScore) {
  bip();
  level = level >= MAX_LEVEL ? 1 : level + 1;
  setCombo($('comboIA'), ratScore);
  if (level === MAX_LEVEL) negative();
}

export function ratTurnEnded() {
  level = 1;
}

// Fin de la mano: todo vuelve a la calma.
export function reset() {
  generation += 1;
  level = 1;
  resetMusic();
  $('vignetteScreen').style.opacity = '0';
  for (let n = 1; n <= MAX_LEVEL; n++) stage().classList.remove(`shake${n}`);
  hide($('negativeScreen'));
}

export function fadeCombos() {
  $('combo').classList.add('fadeOut');
  $('comboIA').classList.add('fadeOut');
}

export function clearCombos() {
  for (const element of [$('combo'), $('comboIA')]) {
    element.textContent = '';
    element.classList.remove('comboAnimation', 'fadeOut', 'x2text');
  }
}
