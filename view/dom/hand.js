// Mano del jugador (#contenedor). Cada <img> se identifica por el uid del modelo
// (data-uid), no por su className.

import { $ } from './dom.js';
import { play, stop } from './audio.js';
import { HOVER_SOUNDS, PIECE_HOVER, handSprite, kindOf } from './sprites.js';
import { stageRect } from './stage.js';
import { wait } from './timing.js';

const elements = new Map(); // uid -> <img>
let onPieceClick = () => {};

const container = () => $('contenedor');

export function setPieceClickHandler(handler) {
  onPieceClick = handler;
}

// Columnas de la mano: fichas visibles + ocultas (las vacías quedan a la derecha).
export function setColumns(count) {
  container().style.gridTemplateColumns = `repeat(${Math.max(count, 1)}, 1fr)`;
}

function applyPiece(img, piece) {
  img.src = handSprite(piece.id);
  img.alt = piece.id;
  img.dataset.id = piece.id;
  img.classList.toggle('x2', Boolean(piece.x2));
}

function create(piece) {
  const img = document.createElement('img');
  img.className = 'dado';
  img.draggable = false;
  img.dataset.uid = String(piece.uid);
  applyPiece(img, piece);
  img.addEventListener('click', () => onPieceClick(piece.uid));
  img.addEventListener('mouseenter', () => showInfo(img));
  img.addEventListener('mouseleave', hideInfo);
  elements.set(piece.uid, img);
  return img;
}

// ---- Reparto y robo ----

// Reparto: cada ficha visible sube desde abajo (100 ms), suena y espera 200 ms.
export async function deal(pieces, hiddenCount) {
  for (const piece of pieces) {
    const img = create(piece);
    img.classList.add('dadoApear');
    // La clase x2 pisa la animación de entrada: se pone al terminar.
    img.classList.remove('x2');
    container().appendChild(img);
    await wait(100);
    img.classList.remove('dadoApear');
    if (piece.x2) img.classList.add('x2');
    play('sonidoCreacionDados', { volume: 0.5 });
    await wait(200);
  }
  await wait(200 * hiddenCount);
}

// Robar: golpe en la mesa, 1 s y la ficha aparece de golpe.
export async function draw(piece) {
  play('taptapTable', { volume: 0.8 });
  await wait(1000);
  play('sonidoSeleccion', { volume: 0.35 });
  container().appendChild(create(piece));
}

// ---- Salida de fichas ----

export function remove(uid) {
  const img = elements.get(uid);
  if (!img) return;
  elements.delete(uid);
  img.remove();
}

// Quemado: la ficha se oscurece y se cierra en un círculo (0,45 s).
export async function burn(uid) {
  const img = elements.get(uid);
  if (!img) return;
  img.classList.remove('x2'); // su animación de filtro taparía la quema
  img.classList.add('burn-effect');
  await wait(50);
  img.classList.add('burn-effect-active');
  await wait(700);
  remove(uid);
}

// Cambia el sprite de una ficha (demonio, imán).
export function update(piece) {
  const img = elements.get(piece.uid);
  if (img) applyPiece(img, piece);
}

// Ficha que no encaja: tinte rojo y vibración durante 500 ms.
export function rejectPiece(uid) {
  const img = elements.get(uid);
  play('sonidoErrorDado', { volume: 0.2, from: null });
  if (!img) return;
  img.style.filter = 'sepia(1) saturate(5) hue-rotate(-60deg)';
  img.classList.add('vibrar');
  setTimeout(() => {
    img.style.filter = '';
    img.classList.remove('vibrar');
  }, 500);
}

// Temblor escalonado de la mano (TNT).
export async function shake(on) {
  for (const img of elements.values()) {
    img.classList.toggle('vibrate-effect', on);
    await wait(18);
  }
}

// ---- Hover e infoBox ----

// `rect`: dónde se ve la ficha, si no es donde está su <img> (una ficha 3D arrastrada).
function showInfo(img, rect = stageRect(img)) {
  const info = $('infoBox');
  play('sonidoHoverDado');
  const hover = PIECE_HOVER[kindOf(img.dataset.id)];
  info.style.display = 'block';
  info.style.top = `${rect.top - 100}px`;
  info.style.left = `${rect.left + (hover ? hover.dx : -30)}px`;
  if (!hover) return;
  info.innerText = hover.text;
  // `transition: opacity 3s step-end`: el texto aparece a los 3 s de hover.
  info.style.opacity = '1';
  if (hover.sound) play(hover.sound, { volume: hover.volume, loop: Boolean(hover.loop) });
}

// ---- Entrada desde la vista 3D (raycasting): lo mismo que el ratón sobre el <img> ----

export function hoverPiece(uid, rect) {
  const img = elements.get(uid);
  if (img) showInfo(img, rect);
}

export function leavePiece() {
  hideInfo();
}

// Devuelve la promesa de la jugada (se resuelve cuando la cola termina de animarla).
export function clickPiece(uid) {
  return elements.has(uid) ? Promise.resolve(onPieceClick(uid)) : Promise.resolve(false);
}

export const hasPiece = (uid) => elements.has(uid);

// Cambia una ficha de sitio en la mano (delante de `beforeUid`, o al final). Es solo
// presentación: el modelo no ordena la mano. Lo usa el arrastre de la vista 3D.
export function movePiece(uid, beforeUid = null) {
  const img = elements.get(uid);
  if (!img) return;
  const before = beforeUid === null ? null : elements.get(beforeUid);
  container().insertBefore(img, before && before !== img ? before : null);
}

// Si la ficha encajaría ahora en la mesa (lo pregunta al modelo; la vista no decide).
let playableCheck = () => null;
export function setPlayableCheck(check) {
  playableCheck = check;
}
export const isPlayable = (uid) => playableCheck(uid);

export function hideInfo() {
  HOVER_SOUNDS.forEach(stop);
  const info = $('infoBox');
  info.style.opacity = '0';
  info.style.display = 'none';
}

export function clear() {
  elements.forEach((img) => img.remove());
  elements.clear();
}
