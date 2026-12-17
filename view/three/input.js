// Entrada en 3D: hover y clic sobre las fichas de la mano mediante raycasting.
//
// El canvas está debajo de la interfaz DOM (y de #taptap, que ocupa todo el escenario
// para el doble clic de robar). Por eso se escucha en #stage, en fase de captura: si el
// puntero está sobre la mesa y el rayo toca una ficha, el evento es de la ficha y no
// sigue hacia el DOM (un doble clic sobre una ficha no roba).

import { $ } from '../dom/dom.js';
import * as hand from '../dom/hand.js';
import { toStage } from '../dom/stage.js';

// Elementos "de mesa": encima de ellos manda el 3D. Los botones, objetos y menús, no.
const TABLE_SURFACES = '#taptap, #contenedor, #manoJugada, #background, #infoBox, #mesa3d';

function isTableTarget(target) {
  const stage = $('stage');
  return target === stage || Boolean(target.closest?.(TABLE_SURFACES));
}

// Lo mismo que en 2D: mientras la vista anima o en pausa, la mano no responde.
function handLocked() {
  const classes = $('stage').classList;
  return classes.contains('busy') || classes.contains('paused');
}

export function createInput({ setRay, tiles }) {
  let hovered = null;
  let pointer = null; // última posición del puntero en px del escenario

  function pick(x, y) {
    // La mano del DOM puede haberse recolocado después del último fotograma (una ficha
    // jugada, robada…): se sincroniza antes de lanzar el rayo para no pulsar otra ficha.
    tiles.sync(performance.now());
    const hits = setRay(x, y).intersectObjects(tiles.handMeshes(), false);
    const tile = hits[0]?.object.userData.tile;
    return tile ? tile.img.dataset.uid : null;
  }

  function setHover(uid) {
    if (uid === hovered) return;
    hand.leavePiece();
    hovered = uid;
    tiles.setHovered(uid);
    if (uid !== null) hand.hoverPiece(Number(uid));
  }

  function pieceUnder(event) {
    if (handLocked() || !isTableTarget(event.target)) return null;
    const { x, y } = toStage(event.clientX, event.clientY);
    return pick(x, y);
  }

  const listeners = {
    pointermove(event) {
      pointer = toStage(event.clientX, event.clientY);
      setHover(pieceUnder(event));
    },
    click(event) {
      const uid = pieceUnder(event);
      if (uid === null) return;
      event.stopPropagation();
      hand.clickPiece(Number(uid));
    },
    dblclick(event) {
      if (pieceUnder(event) !== null) event.stopPropagation();
    },
    // Fuera del escenario (bandas negras, fuera de la ventana) no hay pointermove en
    // #stage: sin esto la ficha seguiría en hover, con su infoBox y su sonido en bucle.
    pointerleave() {
      pointer = null;
      setHover(null);
    },
  };

  const onBlur = () => listeners.pointerleave();

  // Cada fotograma: la ficha puede moverse (o desaparecer) bajo un puntero quieto.
  function update() {
    if (hovered === null) return;
    if (handLocked() || !pointer || pick(pointer.x, pointer.y) !== hovered) setHover(null);
  }

  function attach() {
    for (const [type, listener] of Object.entries(listeners)) $('stage').addEventListener(type, listener, true);
    window.addEventListener('blur', onBlur);
  }

  function detach() {
    for (const [type, listener] of Object.entries(listeners)) $('stage').removeEventListener(type, listener, true);
    window.removeEventListener('blur', onBlur);
    pointer = null;
    setHover(null);
  }

  return { attach, detach, update, pick };
}
