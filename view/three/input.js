// Entrada en 3D: hover, clic y arrastre de las fichas de la mano mediante raycasting.
//
// El canvas está debajo de la interfaz DOM (y de #taptap, que ocupa todo el escenario
// para el doble clic de robar). Por eso se escucha en #stage, en fase de captura: si el
// puntero está sobre la mesa y el rayo toca una ficha, el evento es de la ficha y no
// sigue hacia el DOM (un doble clic sobre una ficha no roba).
//
// Arrastre: se agarra una ficha manteniendo el botón y moviendo el ratón. Se lleva por
// encima de la mesa a donde quiera el jugador; al soltarla
// - sobre la mesa (por encima de la mano) se intenta jugar: si encaja, vuela a su sitio
//   desde donde se soltó; si no, se rechaza como con un clic y vuelve a la mano;
// - sobre la mano, cambia de sitio en ella (solo presentación: el modelo no ordena la mano).
// - fuera del escenario (bandas negras, fuera de la ventana), se cancela y vuelve a la mano.
// Un clic sin arrastrar sigue jugando la ficha, como en 2D: hay que pulsar y soltar sobre
// la misma ficha.

import { $ } from '../dom/dom.js';
import { play } from '../dom/audio.js';
import * as hand from '../dom/hand.js';
import { STAGE_HEIGHT, STAGE_WIDTH, stageRect, toStage } from '../dom/stage.js';

// Elementos "de mesa": encima de ellos manda el 3D. Los botones, objetos y menús, no.
const TABLE_SURFACES = '#taptap, #contenedor, #manoJugada, #background, #infoBox, #mesa3d';
const DRAG_THRESHOLD = 8;   // px del escenario que hay que mover para agarrar (si no, es un clic)
const TABLE_GAP = 20;       // por encima de la mano, a esta distancia, ya es mesa

function isTableTarget(target) {
  const stage = $('stage');
  return target === stage || Boolean(target.closest?.(TABLE_SURFACES));
}

// Lo mismo que en 2D: mientras la vista anima o en pausa, la mano no responde.
function handLocked() {
  const classes = $('stage').classList;
  return classes.contains('busy') || classes.contains('paused');
}

// Borde superior de la mano en el DOM (px del escenario), por si aún no hay fichas 3D.
function domHandTop() {
  let top = Infinity;
  for (const img of document.querySelectorAll('#contenedor img.dado')) top = Math.min(top, stageRect(img).top);
  return Number.isFinite(top) ? top : 820;
}

export function createInput({ setRay, tiles }) {
  // Las zonas (mano o mesa) y el orden de la mano se miden donde se VEN las fichas 3D:
  // con la cámara del jugador no coinciden con las <img> del DOM.
  const handTop = () => tiles.handTop() ?? domHandTop();

  let hovered = null;
  let pointer = null;   // última posición del puntero en px del escenario
  let press = null;     // { uid, x, y }: botón pulsado sobre una ficha (para arrastrar)
  let downUid = null;   // ficha bajo el último pointerdown (para que el clic sea de esa ficha)
  let dragging = null;  // uid de la ficha agarrada
  let captured = null;  // pointerId capturado durante el arrastre
  let suppressClick = false;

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
    if (uid === null) return;
    // El texto de ayuda va sobre la ficha tal como se ve.
    const tile = tiles.byUid(uid);
    hand.hoverPiece(Number(uid), tile ? tiles.screenRect(tile) : undefined);
  }

  function pieceUnder(event) {
    if (handLocked() || !isTableTarget(event.target)) return null;
    const { x, y } = toStage(event.clientX, event.clientY);
    return pick(x, y);
  }

  // ---- Arrastre ----

  const outside = (x, y) => x < 0 || y < 0 || x > STAGE_WIDTH || y > STAGE_HEIGHT;

  // 'play' / 'noPlay' sobre la mesa; null sobre la mano (cambiar de sitio) o fuera.
  function dropKind(uid, x, y) {
    if (outside(x, y) || y >= handTop() - TABLE_GAP) return null;
    return hand.isPlayable(Number(uid)) ? 'play' : 'noPlay';
  }

  function release() {
    if (captured === null) return;
    try {
      $('stage').releasePointerCapture(captured);
    } catch {
      // ya liberada
    }
    captured = null;
  }

  function startDrag(event) {
    const { uid, x, y } = press;
    if (!tiles.grab(uid, x, y)) return;
    dragging = uid;
    setHover(null);
    try {
      $('stage').setPointerCapture(event.pointerId);
      captured = event.pointerId;
    } catch {
      // sin captura también funciona mientras el ratón siga en el escenario
    }
    play('sonidoHoverDado', { volume: 0.5, from: 0 });
  }

  function moveDrag(x, y) {
    tiles.dragTo(x, y, dropKind(dragging, x, y));
  }

  function endDrag(x, y) {
    const uid = dragging;
    dragging = null;
    press = null;
    suppressClick = true;
    release();
    if (outside(x, y)) {
      tiles.drop();
    } else if (dropKind(uid, x, y) !== null) {
      // Sobre la mesa: se queda donde cayó mientras se intenta jugar. Si se juega, su
      // ficha de la mesa sale desde ahí; si no (no encaja), vuelve a la mano.
      tiles.drop({ hold: true });
      hand.clickPiece(Number(uid)).finally(() => tiles.settle(uid));
    } else {
      reorder(uid, x);
      tiles.drop();
      play('sonidoCreacionDados', { volume: 0.3 });
    }
  }

  // Cambia de sitio la ficha en la mano: delante de la primera cuyo centro esté a la derecha.
  function reorder(uid, x) {
    const others = [...document.querySelectorAll('#contenedor img.dado')].filter((img) => img.dataset.uid !== uid);
    const before = others.find((img) => {
      const seen = tiles.screenX(img);
      if (seen !== null) return seen > x;
      const rect = stageRect(img);
      return rect.left + rect.width / 2 > x;
    });
    hand.movePiece(Number(uid), before ? Number(before.dataset.uid) : null);
  }

  // El gesto se anula (pausa, ventana sin foco, la ficha ya no está): vuelve a la mano y
  // el clic que llegue al soltar el botón tampoco cuenta.
  function cancelDrag() {
    if (dragging === null) return;
    dragging = null;
    press = null;
    suppressClick = true;
    release();
    tiles.drop();
  }

  // ---- Eventos ----

  const listeners = {
    pointerdown(event) {
      if (event.button !== 0 || dragging !== null) return;
      suppressClick = false;
      const uid = pieceUnder(event);
      downUid = uid;
      press = uid === null ? null : { uid, ...toStage(event.clientX, event.clientY) };
    },
    pointermove(event) {
      pointer = toStage(event.clientX, event.clientY);
      if (dragging !== null) {
        // Soltado el izquierdo con otro botón aún pulsado: llega como pointermove.
        if (!(event.buttons & 1)) endDrag(pointer.x, pointer.y);
        else moveDrag(pointer.x, pointer.y);
        return;
      }
      if (press && (event.buttons & 1) && !handLocked()
        && Math.hypot(pointer.x - press.x, pointer.y - press.y) > DRAG_THRESHOLD) {
        startDrag(event);
        if (dragging !== null) {
          moveDrag(pointer.x, pointer.y);
          return;
        }
      }
      setHover(pieceUnder(event));
    },
    pointerup(event) {
      if (event.button !== 0) return;
      if (dragging !== null) {
        const p = toStage(event.clientX, event.clientY);
        endDrag(p.x, p.y);
        event.stopPropagation();
      }
      press = null;
    },
    pointercancel() {
      cancelDrag();
    },
    click(event) {
      if (suppressClick) {
        // El clic que el navegador manda al soltar un arrastre no es una jugada.
        suppressClick = false;
        event.stopPropagation();
        return;
      }
      const uid = pieceUnder(event);
      const pressed = downUid;
      downUid = null;
      if (uid === null) return;
      event.stopPropagation();
      // Como en 2D: solo cuenta si se pulsó y se soltó sobre la misma ficha.
      if (uid === pressed) hand.clickPiece(Number(uid));
    },
    dblclick(event) {
      if (pieceUnder(event) !== null) event.stopPropagation();
    },
    // Fuera del escenario (bandas negras, fuera de la ventana) no hay pointermove en
    // #stage: sin esto la ficha seguiría en hover, con su infoBox y su sonido en bucle.
    // (Con una ficha agarrada el puntero está capturado y esto no llega hasta soltar.)
    // En fase de captura también llegan los pointerleave de los hijos (#taptap,
    // #contenedor…) al pasar de uno a otro: solo cuenta salir del propio #stage.
    pointerleave(event) {
      if (event && event.target !== $('stage')) return;
      if (dragging !== null) return;
      pointer = null;
      press = null;
      setHover(null);
    },
  };

  const onBlur = () => {
    cancelDrag();
    listeners.pointerleave(null);
  };

  // Cada fotograma: la ficha puede moverse (o desaparecer) bajo un puntero quieto.
  function update() {
    if (dragging !== null) {
      // Pausa a mitad de arrastre (Escape) o la ficha ya no está: se suelta y vuelve.
      if (handLocked() || tiles.dragging() !== dragging) cancelDrag();
      // La zona (mesa o mano) puede cambiar con el puntero quieto: F4 a mitad de arrastre.
      else if (pointer) moveDrag(pointer.x, pointer.y);
      return;
    }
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
    cancelDrag();
    pointer = null;
    press = null;
    downUid = null;
    setHover(null);
  }

  return { attach, detach, update, pick, dragging: () => dragging };
}
