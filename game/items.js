// Objetos: oferta de la caja, elección y uso de los objetos activos.
// Los pasivos (luck, coin, mirror, lastBurn) no tienen acción: los demás módulos leen state.item.

import { shuffle } from './rng.js';
import { freshItemState } from './state.js';

export const PASSIVE_ITEMS = Object.freeze(['luck', 'coin', 'mirror', 'lastBurn']);

// Abre una caja (D22): 3 objetos distintos del catálogo, sin el equipado, con Fisher-Yates.
// Devuelve false si no hay nada que ofrecer (entonces se descartan las cajas pendientes).
export function openBox(state, events) {
  const candidates = state.config.itemCatalog.filter((id) => id !== state.item);
  const offer = shuffle(state, candidates).slice(0, state.config.itemsOffered);
  if (offer.length === 0) {
    state.pendingBoxes = 0;
    return false;
  }
  state.boxOffer = offer;
  state.phase = 'box';
  events.push({ type: 'boxOpened', offer: offer.slice() });
  return true;
}

// Equipa el objeto `index` de la oferta (D24: sustituye al anterior y a sus pasivos).
// No reparte: eso lo decide round.js.
export function pickItem(state, action, events) {
  const offer = state.boxOffer || [];
  const index = action.index;
  if (!Number.isInteger(index) || index < 0 || index >= offer.length) return 'badIndex';
  const item = offer[index];
  state.item = item;
  state.itemState = freshItemState();
  state.boxOffer = null;
  state.pendingBoxes = Math.max(0, state.pendingBoxes - 1);
  events.push({ type: 'itemPicked', item });
  return null;
}

// ---- Objetos activos ----

// Ficha blanca (D19): una vez por mano. Activa el comodín y deja una ficha blanca en la mesa.
function useBlank(state, events) {
  state.itemState.blankUsedThisHand = true;
  state.wild = true;
  state.board.push({ id: 'blank', owner: 'item', a: 0, b: 0, flipped: false, x2: false });
  events.push({ type: 'itemUsed', item: 'blank' });
}

// Imán (D21): una vez por mano. Invierte n <-> p en las fichas de la mano (no en las ocultas).
function useMagnetic(state, events) {
  const uids = [];
  for (const piece of state.hand) {
    if (piece.kind !== 'n' && piece.kind !== 'p') continue;
    piece.kind = piece.kind === 'n' ? 'p' : 'n';
    piece.id = `${piece.id.slice(0, 2)}${piece.kind}`;
    uids.push(piece.uid);
  }
  state.itemState.magneticUsedThisHand = true;
  events.push({ type: 'itemUsed', item: 'magnetic' });
  events.push({ type: 'piecesTransformed', uids, cause: 'magnetic' });
}

// Demonio (D20): un uso por objeto obtenido. Toda la mano pasa a 66 y el extremo a 6.
// Como en el original (objetos.md §4.6: `className = "dado 66"`), la ficha pierde su x2.
function useDemon(state, events) {
  for (const piece of state.hand) {
    piece.id = '66';
    piece.kind = 'normal';
    piece.a = 6;
    piece.b = 6;
    piece.x2 = false;
  }
  state.openEnd = 6;
  state.itemState.demonUsed = true;
  events.push({ type: 'itemUsed', item: 'demon' });
  events.push({
    type: 'piecesTransformed', uids: state.hand.map((p) => p.uid), cause: 'demon', openEnd: 6,
  });
}

const ACTIVE_ITEMS = {
  blank: { used: (itemState) => itemState.blankUsedThisHand, apply: useBlank },
  magnetic: { used: (itemState) => itemState.magneticUsedThisHand, apply: useMagnetic },
  demon: { used: (itemState) => itemState.demonUsed, apply: useDemon },
};

// Motivo por el que no se puede usar el objeto equipado, o null si se puede.
export function itemUnavailableReason(state) {
  if (!state.item) return 'noItem';
  const active = ACTIVE_ITEMS[state.item];
  if (!active) return 'passiveItem';
  if (active.used(state.itemState)) return 'itemUsed';
  return null;
}

// Acción `useItem`.
export function useItem(state, events) {
  const reason = itemUnavailableReason(state);
  if (reason) return reason;
  ACTIVE_ITEMS[state.item].apply(state, events);
  return null;
}
