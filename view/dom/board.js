// Mesa (#manoJugada): la cadena horizontal de fichas jugadas.
//
// #manoJugada es absoluto dentro de un flex centrado, así que cada -436 px de margen
// lo mueven -218 px, una columna. Con k fichas, margin-left = -k·436: la mesa se desliza
// una columna a la izquierda por ficha (transición de 0,5 s) y la ficha más nueva queda
// siempre en el mismo punto de la pantalla.

import { $ } from './dom.js';
import { play } from './audio.js';
import { boardSprite } from './sprites.js';
import { STAGE_WIDTH } from './stage.js';
import { wait } from './timing.js';

const COLUMN = 218;   // ancho mínimo de columna
const SHIFT = 436;    // margen por ficha (= 2 columnas, por el centrado)
const KEEP = 16;      // fichas que se conservan al podar (las demás quedan fuera de pantalla)

const pieces = [];    // <img> de la mesa, en orden
let offscreen = false;

const mesa = () => $('manoJugada');

function layout() {
  mesa().style.gridTemplateColumns = `repeat(${Math.max(pieces.length, 1)}, minmax(${COLUMN}px, 1fr))`;
}

function margin() {
  const base = -pieces.length * SHIFT;
  return offscreen ? base - STAGE_WIDTH : base;
}

// Desliza la mesa hasta su sitio, con el sonido de arrastre.
export function slide({ sound = true } = {}) {
  if (sound) play('dragSound', { volume: 0.5 });
  mesa().style.marginLeft = `${margin()}px`;
}

// Añade una ficha al final de la cadena (sin deslizar todavía).
// `origin` (player, rat, start, blank, bottle) y `uid` no cambian nada en el DOM: le dicen
// a la vista 3D de dónde viene la ficha para animar su llegada.
export function add({ id, flipped = false, x2 = false, uid = null, origin = 'player' }) {
  const img = document.createElement('img');
  img.dataset.origin = origin;
  if (uid !== null) img.dataset.uid = String(uid);
  img.src = boardSprite(id);
  img.className = 'dadoJugado';
  if (flipped) img.classList.add('flipped');
  if (x2) img.classList.add('x2h');
  img.draggable = false;
  img.dataset.id = id;
  mesa().appendChild(img);
  pieces.push(img);
  play('sonidoSeleccion', { volume: 0.35 });
  layout();
  return img;
}

// Jugada completa: ficha, 200 ms y deslizamiento.
export async function place(piece) {
  const img = add(piece);
  await wait(200);
  slide();
  return img;
}

// Ficha inicial: se coloca y se desliza al momento, sin sonido de arrastre.
export function placeStart(id) {
  add({ id, origin: 'start' });
  slide({ sound: false });
}

export function remove(img) {
  const index = pieces.indexOf(img);
  if (index < 0) return;
  pieces.splice(index, 1);
  img.remove();
  layout();
  slide({ sound: false });
}

// Saca la mesa de la pantalla por la izquierda (caja) y la vuelve a meter.
export function slideOut() {
  offscreen = true;
  slide();
}

export function slideIn() {
  prune(); // mientras la mesa está fuera de pantalla, para que la vuelta se deslice
  offscreen = false;
  slide();
}

// Quita las fichas viejas que ya no se ven, sin que la mesa se mueva.
export function prune() {
  if (pieces.length <= KEEP) return;
  const element = mesa();
  element.classList.add('instant');
  pieces.splice(0, pieces.length - KEEP).forEach((img) => img.remove());
  layout();
  element.style.marginLeft = `${margin()}px`;
  void element.offsetWidth;
  element.classList.remove('instant');
}
