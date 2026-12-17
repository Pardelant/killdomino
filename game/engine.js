// API pública del modelo: dispatch(state, action) -> {state, events}.
// Nunca muta la entrada: trabaja sobre una copia. Si la acción no es válida devuelve
// el mismo objeto de estado (ni siquiera avanza el PRNG) y un único evento `invalid`.

import { createGame } from './state.js';
import { checkLastBurn, drawPiece, legalPlays, playPiece } from './hand.js';
import { passTurn } from './rat.js';
import { ackRoundEnd, continueAfterRound, endHand, startGame } from './round.js';
import { itemUnavailableReason, pickItem, useItem } from './items.js';

function cloneState(state) {
  return typeof structuredClone === 'function'
    ? structuredClone(state)
    : JSON.parse(JSON.stringify(state));
}

// Tras una acción del jugador en su turno: lastBurn (D18) y fin de mano si está vacía.
function settleHand(state, events) {
  checkLastBurn(state, events);
  if (state.hand.length === 0) endHand(state, events);
}

// Envuelve una acción de la mano para que, si es válida, se resuelva el final.
function thenSettle(run) {
  return (state, action, events) => {
    const reason = run(state, action, events);
    if (reason) return reason;
    settleHand(state, events);
    return null;
  };
}

// Tabla de acciones: fase en la que son válidas y función que las ejecuta.
const ACTIONS = {
  start: { phase: 'new', run: (state, action, events) => startGame(state, events) },
  playPiece: { phase: 'playerTurn', run: thenSettle(playPiece) },
  drawPiece: { phase: 'playerTurn', run: thenSettle((state, action, events) => drawPiece(state, events)) },
  // `pass` también es una acción del jugador: D18 se comprueba tras ella (solo puede
  // actuar con configs de mano mínima, p. ej. handSize 1 y hiddenSize 0).
  pass: { phase: 'playerTurn', run: thenSettle((state, action, events) => passTurn(state, events)) },
  useItem: { phase: 'playerTurn', run: thenSettle((state, action, events) => useItem(state, events)) },
  ackRoundEnd: { phase: 'roundEnd', run: (state, action, events) => ackRoundEnd(state, events) },
  pickItem: {
    phase: 'box',
    run: (state, action, events) => pickItem(state, action, events) || continueAfterRound(state, events),
  },
};

function invalid(state, reason) {
  return { state, events: [{ type: 'invalid', reason }] };
}

// Motivo de rechazo previo a ejecutar la acción, o null.
function precheck(state, action) {
  if (!action || typeof action !== 'object' || typeof action.type !== 'string') return 'badAction';
  const entry = Object.prototype.hasOwnProperty.call(ACTIONS, action.type) ? ACTIONS[action.type] : null;
  if (!entry) return 'unknownAction';
  if (state.phase !== entry.phase) return 'wrongPhase';
  return null;
}

export function dispatch(state, action) {
  const rejected = precheck(state, action);
  if (rejected) return invalid(state, rejected);
  const next = cloneState(state);
  const events = [];
  const reason = ACTIONS[action.type].run(next, action, events);
  if (reason) return invalid(state, reason);
  return { state: next, events };
}

// createGame + dispatch({type:'start'}). Devuelve {state, events}.
export function newGame(opts = {}) {
  return dispatch(createGame(opts), { type: 'start' });
}

// Acciones del jugador posibles en su turno.
function playerActions(state) {
  const actions = legalPlays(state).map(({ uid, side }) => (
    side ? { type: 'playPiece', uid, side } : { type: 'playPiece', uid }
  ));
  if (state.hidden.length > 0) actions.push({ type: 'drawPiece' });
  actions.push({ type: 'pass' });
  if (!itemUnavailableReason(state)) actions.push({ type: 'useItem' });
  return actions;
}

// Lista de acciones válidas en el estado actual.
export function validActions(state) {
  switch (state.phase) {
    case 'new': return [{ type: 'start' }];
    case 'playerTurn': return playerActions(state);
    case 'roundEnd': return [{ type: 'ackRoundEnd' }];
    case 'box': return (state.boxOffer || []).map((item, index) => ({ type: 'pickItem', index }));
    default: return [];
  }
}
