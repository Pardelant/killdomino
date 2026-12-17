// Tests de sim.js: simulate termina, el estado cumple los invariantes tras cada acción y
// greedyStrategy devuelve siempre una acción válida.
// Los valores esperados salen de docs/reglas/decisiones.md (D1-D24), de docs/reglas/partida.md,
// docs/reglas/ia.md y del contrato de docs/arquitectura-modelo.md (forma del estado, acciones,
// orden de endHand y descripción de greedyStrategy), no del código.

import { test, assert } from './harness.js';
import { newGame, dispatch, validActions } from '../engine.js';
import { createGame } from '../state.js';
import { legalPlays } from '../hand.js';
import { makePiece } from '../pieces.js';
import { DEFAULT_CONFIG } from '../config.js';
import { simulate, greedyStrategy } from '../sim.js';
import { betForStep } from '../round.js';

const SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
const MAX_ACTIONS = 10000;
const RESULTS = ['won', 'lost', 'timeout'];
const PHASES = ['playerTurn', 'roundEnd', 'box', 'won', 'lost'];
// Transiciones permitidas por el contrato (tabla de acciones y orden de endHand).
const NEXT_PHASES = {
  playerTurn: ['playerTurn', 'roundEnd', 'won', 'lost'],
  roundEnd: ['box', 'playerTurn'],
  box: ['box', 'playerTurn'],
};
// partida.md §4 y "Se mantienen igual": mano de 7 visibles + 3 ocultas.
const VISIBLE = 7;
const HIDDEN = 3;
// "Fórmula de la mano": (jugador − rata) × 0,5, ×3 si no se tocó la campana.
const BET_COMBO = 0.5;
const CLEAN_MULTIPLIER = 3;
// D22: la caja ofrece 3 objetos.
const OFFERED = 3;

// ---- Utilidades ----

function isTerminal(state) {
  return state.phase === 'won' || state.phase === 'lost';
}

function ofType(events, type) {
  return events.filter((e) => e.type === type);
}

function total(events, type, field = 'points') {
  return ofType(events, type).reduce((sum, e) => sum + e[field], 0);
}

function livePieces(state) {
  return state.hand.concat(state.hidden);
}

function isPlainDouble(id) {
  return id.length === 2 && id[0] === id[1];
}

function sameAction(a, b) {
  return a.type === b.type && a.uid === b.uid && a.side === b.side && a.index === b.index;
}

function isListed(state, action) {
  return validActions(state).some((candidate) => sameAction(candidate, action));
}

// D19 y D20: blanca una vez por mano, demonio una vez por objeto obtenido.
function blankUsable(state) {
  return state.item === 'blank' && !state.itemState.blankUsedThisHand;
}

function demonUsable(state) {
  return state.item === 'demon' && !state.itemState.demonUsed;
}

// D7: moneda = ceil(10 % del dinero), mínimo +1. Se redondea el producto a 1e-6 para que
// el error de coma flotante (150 × 0,1 = 15,000000000000002) no cambie el resultado.
function expectedCoin(cash) {
  return Math.max(1, Math.ceil(Math.round(cash * 0.1 * 1e6) / 1e6));
}

// Generador pseudoaleatorio local (LCG) para elegir acciones variadas sin Math.random.
function makeChooser(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return (n) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s % n;
  };
}

// Juega una partida con greedyStrategy, igual que simulate, avisando en cada paso.
// onStep(before, action, after, events, step). Con `immutable` comprueba que dispatch
// no muta el estado de entrada.
function playGreedy(seed, { config = {}, maxActions = MAX_ACTIONS, onStart, onStep, immutable = false } = {}) {
  let { state } = newGame({ seed, config });
  if (onStart) onStart(state);
  let actions = 0;
  while (!isTerminal(state) && actions < maxActions) {
    const action = greedyStrategy(state);
    const snapshot = immutable ? JSON.stringify(state) : null;
    const { state: next, events } = dispatch(state, action);
    if (immutable) {
      assert.equal(JSON.stringify(state), snapshot, `semilla ${seed}, acción ${actions}: dispatch ha mutado su entrada`);
    }
    if (onStep) onStep(state, action, next, events, actions);
    state = next;
    actions += 1;
  }
  return { state, actions };
}

// ---- Invariantes de un estado ----

function checkOffer(state, where) {
  const offer = state.boxOffer;
  assert.ok(Array.isArray(offer), `${where}: en la caja debe haber oferta`);
  assert.equal(offer.length, OFFERED, `${where}: la caja ofrece 3 objetos (D22)`);
  assert.equal(new Set(offer).size, offer.length, `${where}: objetos repetidos en la oferta (D22)`);
  for (const item of offer) {
    assert.ok(state.config.itemCatalog.includes(item), `${where}: objeto fuera del catálogo (${item})`);
    assert.notEqual(item, state.item, `${where}: la caja ofrece el objeto equipado (D22)`);
    assert.notEqual(item, 'tedTalk', `${where}: tedTalk está fuera del catálogo (D23)`);
  }
  assert.ok(state.pendingBoxes >= 1, `${where}: caja abierta sin cajas pendientes`);
}

function checkState(state, where) {
  const cfg = state.config;
  assert.ok(PHASES.includes(state.phase), `${where}: fase no válida (${state.phase})`);
  assert.ok(Number.isInteger(state.cash) && state.cash >= 0, `${where}: el dinero debe ser entero y >= 0 (${state.cash})`);
  assert.ok(
    Number.isInteger(state.openEnd) && state.openEnd >= 1 && state.openEnd <= 6,
    `${where}: el extremo abierto debe ser un entero de 1 a 6 (${state.openEnd})`,
  );

  const pieces = livePieces(state);
  const uids = pieces.map((p) => p.uid);
  assert.equal(new Set(uids).size, uids.length, `${where}: uids repetidos en mano + ocultas`);
  for (const piece of pieces) {
    assert.ok(
      Number.isInteger(piece.uid) && piece.uid >= 1 && piece.uid < state.nextUid,
      `${where}: uid fuera de rango (${piece.uid})`,
    );
    assert.ok(!piece.x2 || piece.kind === 'normal', `${where}: x2 en una ficha que no es normal (${piece.id}, D1)`);
  }
  assert.ok(state.hidden.length <= HIDDEN, `${where}: más de 3 ocultas`);
  assert.ok(pieces.length <= VISIBLE + HIDDEN, `${where}: más de 10 fichas entre mano y ocultas`);

  assert.equal(state.bet, betForStep(cfg, state.betsWon), `${where}: la apuesta no sigue la progresión (D3)`);
  assert.ok(Number.isInteger(state.pendingBoxes) && state.pendingBoxes >= 0, `${where}: cajas pendientes no válidas`);
  if (state.phase === 'won') {
    assert.ok(state.betsWon >= cfg.betsToWin, `${where}: victoria sin las apuestas necesarias`);
  } else {
    assert.ok(state.betsWon < cfg.betsToWin, `${where}: apuestas suficientes y la partida no está ganada`);
  }
  if (state.phase === 'lost') assert.equal(state.cash, 0, `${where}: al perder el dinero se recorta a 0 (D6)`);
  // D5: el récord se guarda al cerrar cada mano; en la 1.ª mano aún no se ha cerrado ninguna.
  if (state.phase !== 'playerTurn' || state.handNumber > 1) {
    assert.ok(state.record >= state.cash, `${where}: récord (${state.record}) menor que el dinero (${state.cash}) (D5)`);
  }

  if (state.phase === 'playerTurn') {
    assert.ok(state.hand.length >= 1, `${where}: turno del jugador con la mano vacía (la mano termina al vaciarse)`);
    assert.equal(state.pendingBoxes, 0, `${where}: se ha repartido con cajas pendientes`);
    assert.ok(Number.isInteger(state.score.player) && state.score.player >= 0, `${where}: puntos del jugador no válidos`);
    assert.ok(Number.isInteger(state.score.rat) && state.score.rat >= 0, `${where}: puntos de la rata no válidos`);
  } else {
    assert.equal(state.hand.length, 0, `${where}: mano sin vaciar fuera del turno del jugador`);
    assert.equal(state.hidden.length, 0, `${where}: ocultas sin descartar al cerrar la mano`);
    assert.deepEqual(state.score, { player: 0, rat: 0 }, `${where}: puntos sin reiniciar al cerrar la mano`);
    assert.equal(state.bellTouched, false, `${where}: campana sin reiniciar al cerrar la mano`);
    assert.equal(state.wild, false, `${where}: el comodín caduca al terminar la mano (D13)`);
  }
  if (state.phase === 'box') checkOffer(state, where);
  if (state.phase === 'roundEnd') assert.equal(state.boxOffer, null, `${where}: oferta abierta antes de confirmar`);
}

// ---- Reglas de cada transición ----

function checkHandClose(before, after, events, ended, where) {
  assert.equal(ended.length, 1, `${where}: la mano se ha cerrado más de una vez (D12)`);
  const { diff, clean, money } = ended[0];
  const player = before.score.player + total(events, 'piecePlayed');
  const rat = before.score.rat + total(events, 'ratPiecePlayed');
  assert.equal(diff, player - rat, `${where}: diff no es puntos del jugador − puntos de la rata`);
  assert.equal(clean, !before.bellTouched, `${where}: mano limpia = no se tocó la campana`);
  // D2: ceil de las ganancias (diff entero × 1,5 o × 0,5 da medios exactos).
  assert.equal(money, Math.ceil(diff * (clean ? CLEAN_MULTIPLIER : 1) * BET_COMBO), `${where}: ganancias mal calculadas (D2)`);

  const clipped = Math.max(0, before.cash + money);
  const coins = ofType(events, 'coinBonus');
  if (before.item === 'coin' && clipped > 0) {
    assert.equal(coins.length, 1, `${where}: la moneda debe sumar al cerrar la mano (D7)`);
    assert.equal(coins[0].amount, expectedCoin(clipped), `${where}: importe de la moneda (D7)`);
  } else {
    assert.equal(coins.length, 0, `${where}: moneda sin el objeto o sin dinero`);
  }
  assert.equal(after.cash, clipped + total(events, 'coinBonus', 'amount'), `${where}: dinero tras cerrar la mano`);
  assert.equal(after.record, Math.max(before.record, after.cash), `${where}: récord = max(récord, dinero) (D5)`);

  const bets = ofType(events, 'betWon');
  if (clipped === 0) {
    assert.equal(after.phase, 'lost', `${where}: con dinero <= 0 al cerrar la mano se pierde (D6)`);
    assert.equal(bets.length, 0, `${where}: no se superan apuestas al perder`);
    return;
  }
  assert.equal(after.betsWon, before.betsWon + bets.length, `${where}: apuestas superadas`);
  assert.equal(after.pendingBoxes, before.pendingBoxes + bets.length, `${where}: una caja por apuesta superada (D4)`);
  for (const ev of bets) assert.ok(ev.bet <= after.cash, `${where}: apuesta ${ev.bet} superada con ${after.cash}`);
  // D4: se cuentan todas las apuestas superadas, también al ganar.
  assert.ok(after.cash < after.bet, `${where}: quedan apuestas superadas sin contar (D4)`);
  if (after.betsWon >= before.config.betsToWin) {
    assert.equal(after.phase, 'won', `${where}: con las apuestas necesarias se gana`);
  } else {
    assert.equal(after.phase, 'roundEnd', `${where}: sin ganar ni perder, la mano espera confirmación (D12)`);
  }
}

function checkPass(before, after, events, where) {
  assert.equal(after.phase, 'playerTurn', `${where}: el turno de la rata se resuelve dentro de pass (D11)`);
  assert.equal(after.bellTouched, true, `${where}: pasar toca la campana`);
  const played = ofType(events, 'ratPiecePlayed');
  assert.ok(played.length >= 1 && played.length <= 5, `${where}: la rata juega de 1 a 5 fichas (ia.md)`);
  for (const ev of played) {
    assert.ok(Number.isInteger(ev.points) && ev.points >= 1 && ev.points <= 6, `${where}: la rata suma una cara de 1 a 6`);
  }
  assert.equal(played[0].points, before.openEnd, `${where}: la rata suma la cara de entrada (ia.md §4)`);
  assert.equal(after.score.rat, before.score.rat + total(events, 'ratPiecePlayed'), `${where}: puntos de la rata`);
  assert.equal(after.score.player, before.score.player, `${where}: pasar no da puntos al jugador`);
  assert.deepEqual(after.hand, before.hand, `${where}: la rata no toca la mano del jugador`);
}

function checkDraw(before, after, where) {
  assert.equal(after.hidden.length, before.hidden.length - 1, `${where}: robar quita una oculta`);
  assert.equal(after.hand.length, before.hand.length + 1, `${where}: robar añade una ficha a la mano`);
  assert.deepEqual(after.hand[after.hand.length - 1], before.hidden[0], `${where}: se roba la primera oculta (cola)`);
}

// Confirmar el resultado o elegir objeto: no se juega nada y la mesa sigue igual (D9).
function checkBetweenHands(before, action, after, events, where) {
  assert.equal(after.openEnd, before.openEnd, `${where}: el extremo abierto pasa a la mano siguiente (D9)`);
  assert.equal(after.board.length, before.board.length, `${where}: entre manos no se añade nada a la mesa (D9)`);
  let remaining = before.pendingBoxes;
  if (action.type === 'pickItem') {
    assert.equal(after.item, before.boxOffer[action.index], `${where}: el objeto elegido sustituye al anterior (D24)`);
    remaining -= 1;
    assert.equal(after.pendingBoxes, remaining, `${where}: elegir objeto consume una caja`);
  }
  if (remaining > 0) {
    assert.equal(after.phase, 'box', `${where}: con cajas pendientes se abre otra (D4)`);
    return;
  }
  assert.equal(after.phase, 'playerTurn', `${where}: sin cajas pendientes se reparte la mano siguiente`);
  assert.equal(ofType(events, 'handDealt').length, 1, `${where}: falta el reparto`);
  assert.equal(after.hand.length, VISIBLE, `${where}: se reparten 7 visibles`);
  assert.equal(after.hidden.length, HIDDEN, `${where}: se reparten 3 ocultas`);
  if (after.item === 'mirror') {
    assert.ok(!livePieces(after).some((p) => isPlainDouble(p.id)), `${where}: con el espejo no salen dobles normales`);
  }
}

function checkTransition(before, action, after, events, where) {
  assert.equal(ofType(events, 'invalid').length, 0, `${where}: acción ${JSON.stringify(action)} rechazada`);
  assert.ok(
    NEXT_PHASES[before.phase].includes(after.phase),
    `${where}: transición ${before.phase} -> ${after.phase} no permitida`,
  );
  assert.ok(after.board.length >= before.board.length, `${where}: la mesa ha perdido fichas`);
  assert.ok(after.betsWon >= before.betsWon, `${where}: las apuestas superadas no bajan`);
  assert.ok(after.record >= before.record, `${where}: el récord no baja`);
  assert.equal(after.handNumber, before.handNumber + ofType(events, 'handDealt').length, `${where}: número de mano`);

  const ended = ofType(events, 'handEnded');
  if (before.phase === 'playerTurn' && after.phase !== 'playerTurn') {
    assert.equal(ended.length, 1, `${where}: el turno del jugador solo termina al cerrar la mano`);
  }
  if (ended.length > 0) {
    checkHandClose(before, after, events, ended, where);
  } else {
    assert.equal(after.cash, before.cash, `${where}: el dinero solo cambia al cerrar la mano`);
    assert.equal(after.record, before.record, `${where}: el récord solo cambia al cerrar la mano`);
    assert.equal(after.betsWon, before.betsWon, `${where}: las apuestas solo se superan al cerrar la mano`);
    if (after.phase === 'playerTurn' && before.phase === 'playerTurn') {
      assert.equal(after.score.player, before.score.player + total(events, 'piecePlayed'), `${where}: puntos del jugador`);
      assert.equal(after.score.rat, before.score.rat + total(events, 'ratPiecePlayed'), `${where}: puntos de la rata`);
    }
  }
  if (action.type === 'pass') checkPass(before, after, events, where);
  if (action.type === 'drawPiece') checkDraw(before, after, where);
  if (before.phase !== 'playerTurn') checkBetweenHands(before, action, after, events, where);
}

// greedyStrategy sobre `state`: no muta, la acción está en validActions y dispatch la acepta.
function checkGreedyAccepted(state, where) {
  const snapshot = JSON.stringify(state);
  const action = greedyStrategy(state);
  assert.equal(JSON.stringify(state), snapshot, `${where}: greedyStrategy ha mutado el estado`);
  assert.ok(action && typeof action === 'object', `${where}: greedyStrategy no devolvió una acción`);
  assert.ok(isListed(state, action), `${where}: ${JSON.stringify(action)} no está en validActions`);
  const { events } = dispatch(state, action);
  assert.equal(ofType(events, 'invalid').length, 0, `${where}: dispatch rechazó ${JSON.stringify(action)}`);
  return action;
}

// Partida recién empezada con la mano y las ocultas a medida (turno del jugador).
function craftedState({ seed = 4, openEnd = 1, hand = [], hidden = [], item = null } = {}) {
  const { state } = newGame({ seed });
  state.openEnd = openEnd;
  state.hand = hand.map((id) => makePiece(state, id));
  state.hidden = hidden.map((id) => makePiece(state, id));
  state.item = item;
  return state;
}

// ---- simulate ----

let cachedRuns = null;

// simulate con la config por defecto para las 20 semillas (se calcula una sola vez).
function runAllSeeds() {
  if (!cachedRuns) {
    cachedRuns = SEEDS.map((seed) => {
      try {
        return { seed, summary: simulate({ seed, maxActions: MAX_ACTIONS }), error: null };
      } catch (err) {
        return { seed, summary: null, error: String(err && err.stack ? err.stack : err) };
      }
    });
  }
  return cachedRuns;
}

test('sim: simulate termina con won, lost o timeout en 20 semillas sin lanzar excepciones', () => {
  for (const { seed, summary, error } of runAllSeeds()) {
    assert.equal(error, null, `semilla ${seed}: simulate lanzó una excepción`);
    assert.ok(RESULTS.includes(summary.result), `semilla ${seed}: resultado no válido (${summary.result})`);
    assert.ok(
      Number.isInteger(summary.actions) && summary.actions >= 0 && summary.actions <= MAX_ACTIONS,
      `semilla ${seed}: número de acciones fuera de rango (${summary.actions})`,
    );
  }
});

test('sim: el resumen de simulate es coherente con las reglas de victoria y derrota', () => {
  const cfg = DEFAULT_CONFIG;
  const lastBet = betForStep(cfg, cfg.betsToWin - 1);
  for (const { seed, summary, error } of runAllSeeds()) {
    if (error) continue; // ya lo señala el test anterior
    const where = `semilla ${seed} (${summary.result})`;
    assert.ok(Number.isInteger(summary.hands) && summary.hands >= 1, `${where}: número de manos no válido`);
    assert.ok(Number.isInteger(summary.cash) && summary.cash >= 0, `${where}: el dinero debe ser entero y >= 0 (D2)`);
    if (summary.result === 'lost') {
      assert.equal(summary.cash, 0, `${where}: al perder el dinero se recorta a 0 (D6)`);
    }
    if (summary.result === 'won') {
      // Para superar la última apuesta hace falta tener al menos esa cantidad (D3, D4).
      assert.ok(summary.cash >= lastBet, `${where}: victoria con ${summary.cash} < ${lastBet}`);
    }
    if (summary.result === 'timeout') {
      // greedyStrategy siempre tiene acción en una partida en curso: agota el límite.
      assert.equal(summary.actions, MAX_ACTIONS, `${where}: timeout antes de agotar maxActions`);
    }
  }
});

test('sim: simulate es determinista (misma semilla, mismo resultado)', () => {
  for (const seed of [1, 7, 13]) {
    const first = simulate({ seed, maxActions: MAX_ACTIONS });
    const second = simulate({ seed, maxActions: MAX_ACTIONS });
    assert.deepEqual(second, first, `semilla ${seed}`);
  }
});

test('sim: simulate coincide con jugar a mano con greedyStrategy', () => {
  for (const seed of [2, 5, 11]) {
    const { state, actions } = playGreedy(seed);
    const summary = simulate({ seed, maxActions: MAX_ACTIONS });
    const where = `semilla ${seed}`;
    assert.equal(summary.result, isTerminal(state) ? state.phase : 'timeout', `${where}: resultado`);
    assert.equal(summary.hands, state.handNumber, `${where}: manos`);
    assert.equal(summary.cash, state.cash, `${where}: dinero`);
    assert.equal(summary.actions, actions, `${where}: acciones`);
  }
});

test('sim: con maxActions = 1 la partida acaba en timeout en la primera mano con el dinero inicial', () => {
  // Una acción quita como mucho 1 + floor(6/2) = 4 de las 7 fichas visibles (TNT, D15):
  // la mano no puede cerrarse, así que el dinero sigue en 100 (partida.md §3.3).
  for (const seed of [1, 2, 3]) {
    const summary = simulate({ seed, maxActions: 1 });
    const where = `semilla ${seed}`;
    assert.equal(summary.result, 'timeout', `${where}: resultado`);
    assert.equal(summary.actions, 1, `${where}: acciones`);
    assert.equal(summary.hands, 1, `${where}: manos`);
    assert.equal(summary.cash, 100, `${where}: dinero`);
  }
});

test('sim: con initialBet 1 y betsToWin 1 la partida se decide al cerrar la primera mano', () => {
  // D6: si el dinero queda <= 0 se pierde; si no, es >= 1 y supera la apuesta de 1 (D4).
  const config = { initialBet: 1, betsToWin: 1 };
  for (const seed of [1, 2, 3, 4, 5]) {
    const summary = simulate({ seed, config, maxActions: MAX_ACTIONS });
    const where = `semilla ${seed}`;
    assert.ok(summary.result === 'won' || summary.result === 'lost', `${where}: resultado ${summary.result}`);
    assert.equal(summary.hands, 1, `${where}: debe decidirse en la mano 1`);
    if (summary.result === 'won') assert.ok(summary.cash >= 1, `${where}: victoria sin dinero`);
    if (summary.result === 'lost') assert.equal(summary.cash, 0, `${where}: derrota con dinero`);
  }
});

// ---- Invariantes tras cada acción ----

test('sim: tras cada acción de una partida simulada el estado cumple los invariantes', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const retired = new Set();
    let live = new Set();
    playGreedy(seed, {
      immutable: true,
      onStart(state) {
        checkState(state, `semilla ${seed}, inicio`);
        assert.equal(state.phase, 'playerTurn', `semilla ${seed}: start deja el turno al jugador`);
        live = new Set(livePieces(state).map((p) => p.uid));
      },
      onStep(before, action, after, events, step) {
        const where = `semilla ${seed}, acción ${step} (${action.type})`;
        checkState(after, where);
        // Una ficha que sale de la mano (jugada o quemada) no vuelve, y cada reparto trae uids nuevos.
        const now = new Set(livePieces(after).map((p) => p.uid));
        for (const uid of now) assert.ok(!retired.has(uid), `${where}: reaparece la ficha con uid ${uid}`);
        for (const uid of live) if (!now.has(uid)) retired.add(uid);
        live = now;
      },
    });
  }
});

test('sim: cada transición de una partida simulada respeta las reglas (dinero, récord, apuestas, fases, mesa)', () => {
  for (const seed of [6, 7, 8, 9, 10]) {
    playGreedy(seed, {
      onStep(before, action, after, events, step) {
        checkTransition(before, action, after, events, `semilla ${seed}, acción ${step} (${action.type})`);
      },
    });
  }
});

// ---- greedyStrategy ----

test('sim: greedyStrategy empieza la partida con start en la fase new', () => {
  const state = createGame({ seed: 3 });
  const action = greedyStrategy(state);
  assert.deepEqual(action, { type: 'start' });
  const { state: next, events } = dispatch(state, action);
  assert.equal(ofType(events, 'invalid').length, 0, 'start rechazado');
  assert.equal(next.phase, 'playerTurn');
});

test('sim: greedyStrategy devuelve siempre una acción de validActions que dispatch acepta', () => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    playGreedy(seed, {
      onStep(before, action, after, events, step) {
        const where = `semilla ${seed}, acción ${step}`;
        assert.ok(isListed(before, action), `${where}: ${JSON.stringify(action)} no está en validActions`);
        assert.equal(ofType(events, 'invalid').length, 0, `${where}: dispatch rechazó ${JSON.stringify(action)}`);
      },
    });
  }
});

test('sim: greedyStrategy devuelve una acción válida en partidas con acciones variadas', () => {
  // Recorre partidas eligiendo al azar entre validActions (objetos, comodín, imán, cajas...)
  // y comprueba greedyStrategy en cada estado visitado.
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const choose = makeChooser(seed);
    let { state } = newGame({ seed: seed + 100 });
    for (let step = 0; step < 1500 && !isTerminal(state); step++) {
      const where = `paseo ${seed}, paso ${step} (${state.phase})`;
      checkState(state, where);
      checkGreedyAccepted(state, where);
      const options = validActions(state);
      assert.ok(options.length > 0, `${where}: partida en curso sin acciones válidas`);
      const action = options[choose(options.length)];
      const { state: next, events } = dispatch(state, action);
      checkTransition(state, action, next, events, `${where} -> ${action.type}`);
      state = next;
    }
  }
});

test('sim: greedyStrategy juega la ficha legal que más puntúa y desempata por el uid menor', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    playGreedy(seed, {
      onStep(before, action, after, events, step) {
        if (before.phase !== 'playerTurn') return;
        const plays = legalPlays(before);
        if (plays.length === 0) return;
        const where = `semilla ${seed}, acción ${step}`;
        assert.equal(action.type, 'playPiece', `${where}: con jugada legal debe jugar (${action.type})`);
        const best = Math.max(...plays.map((p) => p.points));
        const chosen = plays.find((p) => p.uid === action.uid && p.side === action.side);
        assert.ok(chosen, `${where}: la jugada elegida no está en legalPlays`);
        assert.equal(chosen.points, best, `${where}: no es la jugada que más puntúa`);
        const minUid = Math.min(...plays.filter((p) => p.points === best).map((p) => p.uid));
        assert.equal(action.uid, minUid, `${where}: empate no resuelto por el uid menor`);
      },
    });
  }
});

test('sim: sin jugada greedyStrategy roba, usa demonio o blanca, y pasa solo como último recurso', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    playGreedy(seed, {
      onStep(before, action, after, events, step) {
        if (before.phase !== 'playerTurn' || legalPlays(before).length > 0) return;
        const where = `semilla ${seed}, acción ${step} (${action.type})`;
        assert.ok(['drawPiece', 'useItem', 'pass'].includes(action.type), `${where}: acción inesperada sin jugada`);
        if (action.type === 'drawPiece') assert.ok(before.hidden.length > 0, `${where}: robar sin ocultas`);
        if (action.type === 'useItem') {
          assert.ok(blankUsable(before) || demonUsable(before), `${where}: usa un objeto que no es blanca ni demonio`);
          if (before.item === 'blank') assert.equal(before.hidden.length, 0, `${where}: la blanca solo si no puede robar`);
        }
        if (action.type === 'pass') {
          assert.equal(before.hidden.length, 0, `${where}: pasa pudiendo robar`);
          assert.ok(!blankUsable(before) && !demonUsable(before), `${where}: pasa pudiendo usar blanca o demonio`);
        }
      },
    });
  }
});

test('sim: greedyStrategy no muta el estado que recibe', () => {
  for (const seed of [1, 2, 3]) {
    playGreedy(seed, {
      maxActions: 300,
      onStep(before, action, after, events, step) {
        if (isTerminal(after)) return; // partida terminada: no hay acción que pedir
        checkGreedyAccepted(after, `semilla ${seed}, tras la acción ${step}`);
      },
    });
  }
});

test('sim: greedyStrategy sin jugada ni ocultas pasa', () => {
  // Extremo 1: ni 22 ni 33 encajan y no hay objeto ni ocultas.
  const state = craftedState({ openEnd: 1, hand: ['22', '33'] });
  assert.equal(legalPlays(state).length, 0, 'no debería haber jugadas');
  assert.deepEqual(checkGreedyAccepted(state, 'pasar'), { type: 'pass' });
});

test('sim: greedyStrategy sin jugada roba si quedan ocultas (antes de usar la blanca)', () => {
  const state = craftedState({ openEnd: 1, hand: ['22', '33'], hidden: ['44'], item: 'blank' });
  assert.deepEqual(checkGreedyAccepted(state, 'robar'), { type: 'drawPiece' });
  const { state: next } = dispatch(state, { type: 'drawPiece' });
  assert.equal(next.hand[next.hand.length - 1].id, '44', 'se roba la primera oculta');
});

test('sim: greedyStrategy atascada usa la blanca y luego juega con el comodín', () => {
  const state = craftedState({ openEnd: 1, hand: ['22', '33'], item: 'blank' });
  assert.deepEqual(checkGreedyAccepted(state, 'blanca'), { type: 'useItem' });
  const { state: wild } = dispatch(state, { type: 'useItem' });
  assert.equal(wild.wild, true, 'la blanca activa el comodín (D13)');
  const action = checkGreedyAccepted(wild, 'comodín');
  assert.equal(action.type, 'playPiece', 'con comodín todo encaja: debe jugar');
  const { state: after } = dispatch(wild, action);
  assert.equal(after.wild, false, 'el comodín lo consume la siguiente ficha (D13)');
});

test('sim: greedyStrategy no usa la blanca dos veces en la misma mano (D19)', () => {
  const state = craftedState({ openEnd: 1, hand: ['22', '33'], item: 'blank' });
  state.itemState.blankUsedThisHand = true;
  assert.deepEqual(checkGreedyAccepted(state, 'blanca usada'), { type: 'pass' });
});

test('sim: greedyStrategy sin jugada usa el demonio y después juega (D20)', () => {
  const state = craftedState({ openEnd: 1, hand: ['22', '33'], item: 'demon' });
  assert.deepEqual(checkGreedyAccepted(state, 'demonio'), { type: 'useItem' });
  const { state: next } = dispatch(state, { type: 'useItem' });
  assert.equal(next.openEnd, 6, 'el demonio pone el extremo en 6 (D20)');
  assert.ok(next.hand.every((p) => p.id === '66'), 'el demonio convierte la mano en 66 (D20)');
  assert.equal(checkGreedyAccepted(next, 'tras el demonio').type, 'playPiece', 'tras el demonio debe poder jugar');

  const used = craftedState({ openEnd: 1, hand: ['22', '33'], item: 'demon' });
  used.itemState.demonUsed = true;
  assert.deepEqual(checkGreedyAccepted(used, 'demonio usado'), { type: 'pass' }, 'un solo uso por objeto (D20)');
});

test('sim: greedyStrategy con comodín activo devuelve una jugada aceptada', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const { state } = newGame({ seed });
    state.item = 'blank';
    const { state: wild, events } = dispatch(state, { type: 'useItem' });
    assert.equal(ofType(events, 'invalid').length, 0, `semilla ${seed}: no se pudo usar la blanca`);
    const action = checkGreedyAccepted(wild, `semilla ${seed}`);
    assert.equal(action.type, 'playPiece', `semilla ${seed}: con comodín toda ficha encaja (D13)`);
  }
});

test('sim: greedyStrategy elige un objeto válido cuando se abre una caja', () => {
  // Apuesta inicial 1: al cerrar la 1.ª mano con dinero se supera y queda una caja (D4).
  // La siguiente apuesta es enorme para que la partida no se gane.
  const config = { initialBet: 1, betMultiplier: 1000000, betsToWin: 2 };
  let boxes = 0;
  for (const seed of [1, 2, 3, 4, 5]) {
    playGreedy(seed, {
      config,
      maxActions: 400,
      onStep(before, action, after, events, step) {
        if (before.phase !== 'box') return;
        boxes += 1;
        const where = `semilla ${seed}, acción ${step}`;
        checkGreedyAccepted(before, where);
        assert.equal(action.type, 'pickItem', `${where}: en la caja hay que elegir objeto`);
        assert.equal(after.item, before.boxOffer[action.index], `${where}: el objeto elegido queda equipado (D24)`);
      },
    });
  }
  assert.ok(boxes > 0, 'ninguna partida llegó a abrir una caja');
});
