// Ciclo de la partida: inicio, cierre de mano (ganancias, moneda, récord, apuestas,
// victoria y derrota) y paso a la mano siguiente o a la caja.

import { pickIndex } from './rng.js';
import { NORMAL_IDS, parsePiece } from './pieces.js';
import { dealHand } from './hand.js';
import { openBox } from './items.js';

// Redondeo hacia arriba tolerante a errores de coma flotante (p. ej. 150 * 0.1).
// La tolerancia crece con el valor (el error de coma flotante es relativo), pero es mucho
// menor que las fracciones reales (múltiplos de 0,1 o 0,5) hasta cantidades de ~1e11.
function ceilMoney(value) {
  const eps = Math.max(1e-9, 1e-12 * Math.abs(value));
  return Math.ceil(value - eps) || 0; // `|| 0` evita el -0
}

// Acción `start`: ficha inicial (uniforme entre las 21 normales, sin espejo; el extremo
// es su 2.ª cara) y reparto de la primera mano. Orden del PRNG: un índice y luego el reparto.
export function startGame(state, events) {
  const id = NORMAL_IDS[pickIndex(state, NORMAL_IDS.length)];
  const { a, b } = parsePiece(id);
  state.board.push({ id, owner: 'start', a, b, flipped: false, x2: false });
  state.openEnd = b;
  events.push({ type: 'startPiece', id, openEnd: b });
  dealHand(state, events);
  state.phase = 'playerTurn';
  return null;
}

// D5: récord = max(récord, dinero).
function updateRecord(state, events) {
  if (state.cash <= state.record) return;
  state.record = state.cash;
  events.push({ type: 'recordUpdated', record: state.record });
}

// D7: moneda = ceil(coinRate · dinero), mínimo +1 si hay dinero.
function applyCoin(state, events) {
  if (state.item !== 'coin' || state.cash <= 0) return 0;
  const amount = Math.max(1, ceilMoney(state.cash * state.config.coinRate));
  state.cash += amount;
  events.push({ type: 'coinBonus', amount });
  return amount;
}

// Siguiente apuesta: se redondea hacia abajo para que siempre sea entera (D2/D3).
export function nextBet(bet, config) {
  return Math.floor(bet * config.betMultiplier);
}

// Apuesta tras superar `k` apuestas desde initialBet.
export function betForStep(config, k) {
  let bet = config.initialBet;
  for (let i = 0; i < k; i++) bet = nextBet(bet, config);
  return bet;
}

// D4: cuenta todas las apuestas superadas (también las que pasan de betsToWin) y una caja
// por cada una. Si la config no hace crecer la apuesta (betMultiplier <= 1 o apuesta <= 0),
// se cuenta una sola para no entrar en un bucle infinito.
function countBets(state, events) {
  let crossed = 0;
  while (state.cash >= state.bet) {
    state.betsWon += 1;
    state.pendingBoxes += 1;
    crossed += 1;
    events.push({ type: 'betWon', bet: state.bet, betsWon: state.betsWon });
    const previous = state.bet;
    state.bet = nextBet(state.bet, state.config);
    if (!(state.bet > previous)) break;
  }
  return crossed;
}

// Reinicio del estado de la mano (el comodín y los usos por mano caducan).
function resetHandState(state) {
  state.score = { player: 0, rat: 0 };
  state.bellTouched = false;
  state.wild = false;
  state.itemState.blankUsedThisHand = false;
  state.itemState.magneticUsedThisHand = false;
  state.hand = [];
  state.hidden = [];
}

// Cierra la mano una sola vez (D12). Orden: ganancias, recorte, derrota, moneda, récord,
// apuestas, victoria y reinicio de la mano.
export function endHand(state, events) {
  if (state.handClosed) return;
  state.handClosed = true;
  const cfg = state.config;

  const diff = state.score.player - state.score.rat;
  const clean = !state.bellTouched;
  const money = ceilMoney(diff * (clean ? cfg.cleanHandMultiplier : 1) * cfg.betCombo);
  state.cash = Math.max(0, state.cash + money);
  events.push({ type: 'handEnded', diff, clean, money });
  const result = { diff, clean, money, coinBonus: 0, betsCrossed: 0 };
  state.lastHandResult = result;

  if (state.cash <= 0) {
    // D6: único punto de derrota.
    updateRecord(state, events);
    state.phase = 'lost';
    events.push({ type: 'lost' });
    resetHandState(state);
    return;
  }

  result.coinBonus = applyCoin(state, events);
  updateRecord(state, events);
  result.betsCrossed = countBets(state, events);

  if (state.betsWon >= cfg.betsToWin) {
    state.phase = 'won';
    events.push({ type: 'won' });
  } else {
    state.phase = 'roundEnd';
  }
  resetHandState(state);
}

// Reparte la mano siguiente y devuelve el turno al jugador.
export function startNextHand(state, events) {
  state.handNumber += 1;
  dealHand(state, events);
  state.phase = 'playerTurn';
}

// Tras confirmar el resultado o elegir un objeto: otra caja si quedan, o la mano siguiente.
export function continueAfterRound(state, events) {
  if (state.pendingBoxes > 0 && openBox(state, events)) return null;
  startNextHand(state, events);
  return null;
}

// Acción `ackRoundEnd`.
export function ackRoundEnd(state, events) {
  return continueAfterRound(state, events);
}
