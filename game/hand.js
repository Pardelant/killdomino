// Mano del jugador: reparto, robar, jugar ficha (con su efecto por tipo), comodín, x2,
// quemas (fuego, TNT y lastBurn) y lista de jugadas legales.
// Las acciones devuelven null si son válidas o una cadena con el motivo si no lo son.

import { nextFloat, pickIndex, randInt, shuffle } from './rng.js';
import {
  fitsOpenEnd, hasSideChoice, inventPiece, isPlainDouble, makePiece, resolvePlacement,
} from './pieces.js';

// Bolsa de la mano: la completa o, con el espejo, sin los dobles normales.
export function handBag(state) {
  const bag = state.config.bag;
  return state.item === 'mirror' ? bag.filter((id) => !isPlainDouble(id)) : bag.slice();
}

// Reparte una mano nueva. Orden del PRNG: barajar la bolsa y luego una tirada de x2
// por cada ficha normal repartida (visibles y ocultas, en orden de reparto).
export function dealHand(state, events) {
  const { handSize, hiddenSize, x2Chance } = state.config;
  const dealt = shuffle(state, handBag(state)).slice(0, handSize + hiddenSize);
  const pieces = dealt.map((id) => makePiece(state, id));
  for (const piece of pieces) {
    if (piece.kind === 'normal') piece.x2 = nextFloat(state) < x2Chance;
  }
  state.hand = pieces.slice(0, handSize);
  state.hidden = pieces.slice(handSize);
  state.handClosed = false;
  events.push({
    type: 'handDealt',
    handNumber: state.handNumber,
    uids: state.hand.map((p) => p.uid),
    hiddenCount: state.hidden.length,
  });
}

// Roba la primera ficha oculta.
export function drawPiece(state, events) {
  if (state.hidden.length === 0) return 'noHidden';
  const piece = state.hidden.shift();
  state.hand.push(piece);
  events.push({ type: 'pieceDrawn', uid: piece.uid });
  return null;
}

// Juega la ficha `uid` de la mano. `side` ('a'/'b') solo se usa con comodín en normal/t;
// en otro caso se ignora.
export function playPiece(state, action, events) {
  const index = state.hand.findIndex((p) => p.uid === action.uid);
  if (index < 0) return 'noSuchPiece';
  const side = action.side;
  if (side != null && side !== 'a' && side !== 'b') return 'badSide';
  const piece = state.hand[index];
  if (!fitsOpenEnd(piece, state.openEnd, state.wild)) return 'doesNotFit';

  state.hand.splice(index, 1);
  const wild = state.wild;
  if (wild) {
    // D13: el comodín lo consume la siguiente ficha, sea del tipo que sea.
    state.wild = false;
    events.push({ type: 'wildUsed', uid: piece.uid });
  }
  PLAY_EFFECTS[piece.kind](state, piece, wild, side, events);
  return null;
}

// ---- Efecto por tipo de ficha ----

// Normal, transparente e imanes: se colocan en la cadena y puntúan la cara que queda abierta.
function playOnChain(state, piece, wild, side, events) {
  const { openEnd, flipped } = resolvePlacement(piece, state.openEnd, wild, side);
  placeOnBoard(state, piece, flipped);
  state.openEnd = openEnd;
  scorePiece(state, piece, openEnd, flipped, events);
}

// Fuego (D14): puntúa siempre su cara y, si queda alguna ficha, quema una al azar.
function playFire(state, piece, wild, side, events) {
  playOnChain(state, piece, wild, side, events);
  if (state.hand.length > 0) burnAt(state, pickIndex(state, state.hand.length), 'fire', events);
}

// TNT (D15): puntúa el extremo actual, quema floor(R/2) fichas al azar y sale de la mesa.
function playTnt(state, piece, wild, side, events) {
  scorePiece(state, piece, state.openEnd, false, events);
  const burns = Math.floor(state.hand.length / 2);
  for (let i = 0; i < burns; i++) {
    burnAt(state, pickIndex(state, state.hand.length), 'tnt', events);
  }
  events.push({ type: 'tntRemoved', uid: piece.uid });
}

// Cerveza (D16): pone en la mesa una ficha inventada de la cara anterior a X (1..6).
// La ficha `cX` se guarda como la de la rata: id canónico (cara menor primero) y
// `flipped = true` cuando entra por la cara b (es decir, cuando X < c).
function playBottle(state, piece, wild, side, events) {
  const previous = state.openEnd;
  const face = randInt(state, 1, 6);
  state.openEnd = face;
  scorePiece(state, piece, face, false, events);
  const invented = inventPiece(previous, face);
  state.board.push({
    id: invented.id, owner: 'player', a: invented.a, b: invented.b, flipped: invented.flipped, x2: false,
  });
  events.push({ type: 'bottlePiece', id: invented.id, flipped: invented.flipped, openEnd: face });
}

const PLAY_EFFECTS = {
  normal: playOnChain,
  t: playOnChain,
  n: playOnChain,
  p: playOnChain,
  f: playFire,
  e: playTnt,
  c: playBottle,
};

function placeOnBoard(state, piece, flipped) {
  state.board.push({ id: piece.id, owner: 'player', a: piece.a, b: piece.b, flipped, x2: piece.x2 });
}

// D1: x2 duplica solo los puntos de esa ficha.
function scorePiece(state, piece, face, flipped, events) {
  const points = face * (piece.x2 ? 2 : 1);
  state.score.player += points;
  events.push({
    type: 'piecePlayed',
    uid: piece.uid,
    id: piece.id,
    flipped,
    x2: piece.x2,
    points,
    openEnd: state.openEnd,
  });
}

// Quema la ficha de la mano en `index` (D17: sin reordenar la mano). No puntúa.
export function burnAt(state, index, cause, events) {
  const [burned] = state.hand.splice(index, 1);
  events.push({ type: 'pieceBurned', uid: burned.uid, cause });
}

// D18: con lastBurn, si queda exactamente 1 ficha y nada por robar, se quema al instante.
// No usa el PRNG (solo hay una ficha). Devuelve true si ha quemado.
export function checkLastBurn(state, events) {
  if (state.item !== 'lastBurn') return false;
  if (state.hand.length !== 1 || state.hidden.length !== 0) return false;
  burnAt(state, 0, 'lastBurn', events);
  return true;
}

// ---- Jugadas legales ----

// Puntos que daría la jugada. La cerveza da su esperanza (3,5) porque su cara es aleatoria.
function playPoints(state, piece, side) {
  const multiplier = piece.x2 ? 2 : 1;
  if (piece.kind === 'c') return 3.5 * multiplier;
  return resolvePlacement(piece, state.openEnd, state.wild, side).openEnd * multiplier;
}

// Lista de jugadas válidas: [{uid, side?, points}]. Con comodín, las normales y
// transparentes no dobles aparecen dos veces (side 'a' y 'b').
export function legalPlays(state) {
  if (state.phase !== 'playerTurn') return [];
  const plays = [];
  for (const piece of state.hand) {
    if (!fitsOpenEnd(piece, state.openEnd, state.wild)) continue;
    if (hasSideChoice(piece, state.wild)) {
      for (const side of ['a', 'b']) plays.push({ uid: piece.uid, side, points: playPoints(state, piece, side) });
    } else {
      plays.push({ uid: piece.uid, points: playPoints(state, piece) });
    }
  }
  return plays;
}
