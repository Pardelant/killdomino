// Simulación de partidas automáticas, para tests y para calibrar la configuración.

import { dispatch, newGame } from './engine.js';
import { legalPlays } from './hand.js';
import { itemUnavailableReason } from './items.js';

function canUse(state, item) {
  return state.item === item && itemUnavailableReason(state) === null;
}

// Mejor jugada: la que más puntúa; a igualdad, el uid menor (y el primer lado listado).
function bestPlay(plays) {
  return plays.reduce((best, play) => (
    play.points > best.points || (play.points === best.points && play.uid < best.uid) ? play : best
  ));
}

// Turno del jugador: juega lo mejor; sin jugada usa el demonio, roba, usa la blanca o pasa.
function choosePlayerAction(state) {
  const plays = legalPlays(state);
  if (plays.length > 0) {
    const best = bestPlay(plays);
    return best.side ? { type: 'playPiece', uid: best.uid, side: best.side } : { type: 'playPiece', uid: best.uid };
  }
  if (canUse(state, 'demon')) return { type: 'useItem' };
  if (state.hidden.length > 0) return { type: 'drawPiece' };
  if (canUse(state, 'blank')) return { type: 'useItem' };
  return { type: 'pass' };
}

// Estrategia sencilla. En la caja elige siempre el primer objeto ofrecido.
export function greedyStrategy(state) {
  switch (state.phase) {
    case 'new': return { type: 'start' };
    case 'playerTurn': return choosePlayerAction(state);
    case 'roundEnd': return { type: 'ackRoundEnd' };
    case 'box': return { type: 'pickItem', index: 0 };
    default: return null;
  }
}

// Juega una partida completa. `maxActions` limita las acciones despachadas tras `start`.
export function simulate({ seed = 1, config = {}, strategy = greedyStrategy, maxActions = 10000 } = {}) {
  let { state } = newGame({ seed, config });
  let actions = 0;
  while (state.phase !== 'won' && state.phase !== 'lost' && actions < maxActions) {
    const action = strategy(state);
    if (!action) break;
    state = dispatch(state, action).state;
    actions += 1;
  }
  const result = state.phase === 'won' || state.phase === 'lost' ? state.phase : 'timeout';
  return { result, hands: state.handNumber, cash: state.cash, actions, betsWon: state.betsWon };
}
