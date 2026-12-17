// Tests de round.js: cierre de mano, ganancias, moneda, récord, apuestas, victoria,
// derrota y paso a la mano siguiente o a la caja.
// Los valores esperados salen de docs/reglas/decisiones.md (D2, D4, D5, D6, D7, D9, D12, D14,
// D18, D20, D22) y del orden de cierre de docs/arquitectura-modelo.md, no del código.

import { test, assert } from './harness.js';
import { newGame, dispatch } from '../engine.js';
import { endHand } from '../round.js';
import { makePiece } from '../pieces.js';
import { DEFAULT_CONFIG } from '../config.js';

// ---- Utilidades ----

// Partida recién empezada (fase playerTurn) con la mano lista para cerrarse:
// puntos, campana, dinero, récord y objeto a medida. La mano visible se vacía.
function handInProgress({
  seed = 7, config = {}, record = 0, cash, item = null, player = 0, rat = 0, bell = false,
} = {}) {
  const { state } = newGame({ seed, config, record });
  if (cash !== undefined) state.cash = cash;
  state.item = item;
  state.score = { player, rat };
  state.bellTouched = bell;
  state.hand = [];
  return state;
}

// Cierra la mano directamente (round.endHand) y devuelve los eventos emitidos.
function close(state) {
  const events = [];
  endHand(state, events);
  return events;
}

function ofType(events, type) {
  return events.filter((e) => e.type === type);
}

function types(events) {
  return events.map((e) => e.type);
}

function copy(value) {
  return JSON.parse(JSON.stringify(value));
}

// Doble normal ('11'…'66'), escrito aquí a partir de la regla del espejo, sin usar el código.
function isNormalDouble(id) {
  return id.length === 2 && id[0] === id[1];
}

// ---- Fórmula de la mano ----

test('ganancias: mano limpia cobra (jugador − rata) × betCombo × 3', () => {
  const state = handInProgress({ cash: 100, player: 10, rat: 0, bell: false });
  const events = close(state);
  // 10 × 0,5 × 3 = 15
  assert.equal(state.cash, 115);
  assert.deepEqual(ofType(events, 'handEnded'), [{ type: 'handEnded', diff: 10, clean: true, money: 15 }]);
});

test('ganancias: mano con campana cobra (jugador − rata) × betCombo, sin el ×3', () => {
  const state = handInProgress({ cash: 100, player: 10, rat: 4, bell: true });
  const events = close(state);
  // (10 − 4) × 0,5 = 3
  assert.equal(state.cash, 103);
  assert.deepEqual(ofType(events, 'handEnded'), [{ type: 'handEnded', diff: 6, clean: false, money: 3 }]);
});

test('ganancias: betCombo y cleanHandMultiplier se leen de la config', () => {
  const state = handInProgress({ config: { betCombo: 1, cleanHandMultiplier: 4 }, cash: 100, player: 7 });
  close(state);
  // 7 × 1 × 4 = 28
  assert.equal(state.cash, 128);
});

test('ganancias: lastHandResult guarda diff, clean, money, coinBonus y betsCrossed', () => {
  const state = handInProgress({ cash: 100, player: 10, rat: 4, bell: true });
  close(state);
  assert.deepEqual(state.lastHandResult, { diff: 6, clean: false, money: 3, coinBonus: 0, betsCrossed: 0 });
});

// ---- Redondeo (D2) ----

test('ganancias D2: las ganancias con decimales se redondean hacia arriba', () => {
  const dirty = handInProgress({ cash: 100, player: 5, bell: true });
  close(dirty);
  // 5 × 0,5 = 2,5 → 3
  assert.equal(dirty.cash, 103);
  assert.equal(dirty.lastHandResult.money, 3);

  const clean = handInProgress({ cash: 100, player: 1 });
  close(clean);
  // 1 × 0,5 × 3 = 1,5 → 2
  assert.equal(clean.cash, 102);
  assert.equal(clean.lastHandResult.money, 2);
});

test('ganancias D2: las pérdidas con decimales se reducen (ceil hacia cero)', () => {
  const state = handInProgress({ cash: 100, player: 2, rat: 7, bell: true });
  close(state);
  // (2 − 7) × 0,5 = −2,5 → −2
  assert.equal(state.lastHandResult.money, -2);
  assert.equal(state.cash, 98);
  assert.ok(Number.isInteger(state.cash), 'el dinero siempre es entero');
});

test('ganancias D2: una pérdida de medio punto se queda en 0 (no −0)', () => {
  const state = handInProgress({ cash: 100, player: 3, rat: 4, bell: true });
  const events = close(state);
  // (3 − 4) × 0,5 = −0,5 → ceil = 0
  assert.ok(Object.is(state.lastHandResult.money, 0), 'money es 0 y no −0');
  assert.ok(Object.is(ofType(events, 'handEnded')[0].money, 0), 'el evento lleva 0 y no −0');
  assert.equal(state.cash, 100);
});

test('ganancias: diferencia 0 no cambia el dinero', () => {
  const state = handInProgress({ cash: 100, player: 3, rat: 3, bell: true });
  close(state);
  assert.equal(state.cash, 100);
  assert.ok(Object.is(state.lastHandResult.money, 0), 'money es 0 (no −0)');
});

// ---- Cierre idempotente (D12) ----

test('fin de mano D12: endHand es idempotente (la segunda llamada no hace nada)', () => {
  const state = handInProgress({ cash: 100, player: 10 });
  close(state);
  const after = copy(state);
  const events = close(state);
  assert.deepEqual(events, [], 'la segunda llamada no emite eventos');
  assert.deepEqual(copy(state), after, 'la segunda llamada no cambia el estado');
  assert.equal(state.cash, 115, 'no hay doble cobro');
});

test('fin de mano D12: jugar la última ficha cierra la mano una vez y espera la confirmación', () => {
  const start = handInProgress({ cash: 100 });
  start.openEnd = 3;
  start.hand = [makePiece(start, '34')];
  start.hidden = [];
  const uid = start.hand[0].uid;

  const { state, events } = dispatch(start, { type: 'playPiece', uid });
  // Entra por el 3 y deja abierto el 4, que puntúa; mano limpia: 4 × 0,5 × 3 = 6.
  assert.equal(state.phase, 'roundEnd');
  assert.equal(state.cash, 106);
  assert.equal(ofType(events, 'handEnded').length, 1);
  assert.deepEqual(ofType(events, 'handEnded')[0], { type: 'handEnded', diff: 4, clean: true, money: 6 });
  assert.ok(types(events).indexOf('piecePlayed') < types(events).indexOf('handEnded'));
  assert.equal(state.handClosed, true);
  assert.equal(state.boxOffer, null, 'no se abre caja ni se reparte sin confirmar');

  // En roundEnd no se puede pasar: no hay segundo cobro.
  const again = dispatch(state, { type: 'pass' });
  assert.equal(again.state, state);
  assert.deepEqual(again.events, [{ type: 'invalid', reason: 'wrongPhase' }]);

  // Y llamar otra vez a endHand sobre ese estado tampoco cobra.
  const copyState = copy(state);
  assert.deepEqual(close(copyState), []);
  assert.equal(copyState.cash, 106);
});

test('fin de mano D12/D14: el fuego que quema la última ficha cobra una sola vez', () => {
  const start = handInProgress({ cash: 100 });
  start.openEnd = 5;
  start.hand = [makePiece(start, '03f'), makePiece(start, '66')];
  start.hidden = [];
  const fireUid = start.hand[0].uid;

  const { state, events } = dispatch(start, { type: 'playPiece', uid: fireUid });
  // D14: el fuego puntúa su cara (+3) y quema la otra, que no puntúa.
  // Mano limpia: 3 × 0,5 × 3 = 4,5 → 5 (D2).
  assert.equal(ofType(events, 'pieceBurned').length, 1);
  assert.equal(ofType(events, 'handEnded').length, 1, 'un solo cierre (antes había doble cobro, B2)');
  assert.deepEqual(ofType(events, 'handEnded')[0], { type: 'handEnded', diff: 3, clean: true, money: 5 });
  assert.equal(state.cash, 105);
  assert.equal(state.phase, 'roundEnd');
});

test('fin de mano D12/D18: lastBurn que deja la mano vacía cobra una sola vez', () => {
  const start = handInProgress({ cash: 100, item: 'lastBurn' });
  start.openEnd = 3;
  start.hand = [makePiece(start, '34'), makePiece(start, '12')];
  start.hidden = [];
  const uid = start.hand[0].uid;

  const { state, events } = dispatch(start, { type: 'playPiece', uid });
  // Queda 1 ficha y nada por robar: se quema sin puntuar. Solo cuentan los 4 de la '34'.
  assert.deepEqual(ofType(events, 'pieceBurned').map((e) => e.cause), ['lastBurn']);
  assert.equal(ofType(events, 'handEnded').length, 1);
  assert.deepEqual(ofType(events, 'handEnded')[0], { type: 'handEnded', diff: 4, clean: true, money: 6 });
  assert.equal(state.cash, 106);
  assert.equal(state.phase, 'roundEnd');
});

test('fin de mano D10: ackRoundEnd solo vale en roundEnd', () => {
  const { state } = newGame({ seed: 3 });
  const result = dispatch(state, { type: 'ackRoundEnd' });
  assert.equal(result.state, state);
  assert.deepEqual(result.events, [{ type: 'invalid', reason: 'wrongPhase' }]);
});

// ---- Derrota (D6) ----

test('derrota D6: si el dinero queda por debajo de 0 se recorta a 0 y se pierde', () => {
  const state = handInProgress({ cash: 3, player: 0, rat: 10, bell: true });
  const events = close(state);
  // 3 + (−10 × 0,5) = −2 → recorte a 0 → derrota
  assert.equal(state.cash, 0);
  assert.equal(state.phase, 'lost');
  assert.equal(ofType(events, 'lost').length, 1);
  assert.equal(types(events)[types(events).length - 1], 'lost');
});

test('derrota D6: también se pierde con dinero exactamente 0', () => {
  const state = handInProgress({ cash: 5, player: 0, rat: 10, bell: true });
  close(state);
  assert.equal(state.cash, 0);
  assert.equal(state.phase, 'lost');
});

test('derrota D6: con 1 $ tras la mano no se pierde', () => {
  const state = handInProgress({ cash: 6, player: 0, rat: 10, bell: true });
  close(state);
  assert.equal(state.cash, 1);
  assert.equal(state.phase, 'roundEnd');
});

test('derrota D6: pasar el turno a la rata nunca hace perder; solo se pierde al cerrar la mano', () => {
  const start = handInProgress({ cash: 1 });
  start.hand = [makePiece(start, '66')];
  const { state } = dispatch(start, { type: 'pass' });
  assert.equal(state.phase, 'playerTurn');
  assert.equal(state.cash, 1, 'la rata no quita dinero durante la mano');
  assert.ok(state.score.rat > 0, 'la rata ha sumado puntos');
});

test('derrota: no aplica la moneda ni cuenta apuestas', () => {
  const state = handInProgress({ cash: 3, item: 'coin', player: 0, rat: 10, bell: true });
  const events = close(state);
  assert.equal(state.phase, 'lost');
  assert.equal(state.cash, 0);
  assert.deepEqual(ofType(events, 'coinBonus'), []);
  assert.deepEqual(ofType(events, 'betWon'), []);
  assert.equal(state.betsWon, 0);
  assert.equal(state.pendingBoxes, 0);
  assert.deepEqual(state.lastHandResult, { diff: -10, clean: false, money: -5, coinBonus: 0, betsCrossed: 0 });
});

test('derrota D5: al perder el récord es max(récord, dinero) y no baja', () => {
  const state = handInProgress({ record: 500, cash: 3, player: 0, rat: 10, bell: true });
  const events = close(state);
  assert.equal(state.phase, 'lost');
  assert.equal(state.record, 500);
  assert.deepEqual(ofType(events, 'recordUpdated'), []);
});

test('derrota: la partida acaba; ackRoundEnd ya no es válido', () => {
  const lost = handInProgress({ cash: 3, player: 0, rat: 10, bell: true });
  close(lost);
  const result = dispatch(lost, { type: 'ackRoundEnd' });
  assert.equal(result.state, lost);
  assert.deepEqual(result.events, [{ type: 'invalid', reason: 'wrongPhase' }]);
});

// ---- Moneda (D7) ----

test('moneda D7: suma ceil(10 % del dinero)', () => {
  const state = handInProgress({ cash: 101, item: 'coin' });
  const events = close(state);
  // 10 % de 101 = 10,1 → 11
  assert.equal(state.cash, 112);
  assert.deepEqual(ofType(events, 'coinBonus'), [{ type: 'coinBonus', amount: 11 }]);
  assert.equal(state.lastHandResult.coinBonus, 11);
});

test('moneda D7: con un 10 % exacto no redondea de más (150 → +15)', () => {
  const state = handInProgress({ cash: 150, item: 'coin' });
  close(state);
  assert.equal(state.cash, 165);
});

test('moneda D7: da al menos +1 con poco dinero', () => {
  const five = handInProgress({ cash: 5, item: 'coin' });
  close(five);
  // ceil(0,5) = 1
  assert.equal(five.cash, 6);

  const one = handInProgress({ cash: 1, item: 'coin' });
  close(one);
  // ceil(0,1) = 1 (mínimo +1)
  assert.equal(one.cash, 2);
  assert.equal(one.lastHandResult.coinBonus, 1);
});

test('moneda D7: se calcula sobre el dinero después de las ganancias', () => {
  const state = handInProgress({ cash: 100, item: 'coin', player: 10 });
  close(state);
  // 100 + 15 = 115; 10 % = 11,5 → 12; total 127
  assert.equal(state.cash, 127);
  assert.equal(state.lastHandResult.coinBonus, 12);
});

test('moneda: sin el objeto moneda no hay bonus', () => {
  const state = handInProgress({ cash: 100, item: 'luck' });
  const events = close(state);
  assert.equal(state.cash, 100);
  assert.deepEqual(ofType(events, 'coinBonus'), []);
  assert.equal(state.lastHandResult.coinBonus, 0);
});

// ---- Récord (D5) ----

test('récord D5: sube al dinero al cerrar la mano', () => {
  const state = handInProgress({ record: 0, cash: 100, player: 10 });
  const events = close(state);
  assert.equal(state.record, 115);
  assert.deepEqual(ofType(events, 'recordUpdated'), [{ type: 'recordUpdated', record: 115 }]);
});

test('récord D5: no baja si el dinero es menor', () => {
  const state = handInProgress({ record: 1000, cash: 100, player: 10 });
  const events = close(state);
  assert.equal(state.record, 1000);
  assert.deepEqual(ofType(events, 'recordUpdated'), []);
});

test('récord D5: incluye la moneda', () => {
  const state = handInProgress({ record: 0, cash: 100, item: 'coin' });
  close(state);
  assert.equal(state.cash, 110);
  assert.equal(state.record, 110);
});

// ---- Apuestas, cajas y victoria (D4) ----

test('apuestas: superar la apuesta suma betsWon, una caja y multiplica la apuesta', () => {
  const state = handInProgress({ cash: 100, player: 100 });
  const events = close(state);
  // 100 + 150 = 250 ≥ 200
  assert.equal(state.cash, 250);
  assert.equal(state.betsWon, 1);
  assert.equal(state.pendingBoxes, 1);
  assert.equal(state.bet, DEFAULT_CONFIG.initialBet * DEFAULT_CONFIG.betMultiplier);
  assert.deepEqual(ofType(events, 'betWon'), [{ type: 'betWon', bet: 200, betsWon: 1 }]);
  assert.equal(state.lastHandResult.betsCrossed, 1);
  assert.equal(state.phase, 'roundEnd');
  assert.equal(state.boxOffer, null, 'la caja espera a ackRoundEnd (D12)');
});

test('apuestas: dinero igual a la apuesta también la supera (>=)', () => {
  const state = handInProgress({ cash: 100, player: 200, bell: true });
  close(state);
  // 100 + 100 = 200 = apuesta
  assert.equal(state.cash, 200);
  assert.equal(state.betsWon, 1);
});

test('apuestas: por debajo de la apuesta no hay caja', () => {
  const state = handInProgress({ cash: 100, player: 10 });
  const events = close(state);
  assert.equal(state.betsWon, 0);
  assert.equal(state.pendingBoxes, 0);
  assert.equal(state.bet, 200);
  assert.deepEqual(ofType(events, 'betWon'), []);
});

test('apuestas D4: varias apuestas superadas en una mano dan varias cajas, en orden', () => {
  const state = handInProgress({ config: { betsToWin: 10, betMultiplier: 2 }, cash: 100, player: 600 });
  const events = close(state);
  // 100 + 900 = 1000: supera 200, 400 y 800; la siguiente es 1600.
  assert.equal(state.cash, 1000);
  assert.equal(state.betsWon, 3);
  assert.equal(state.pendingBoxes, 3);
  assert.equal(state.bet, 1600);
  assert.deepEqual(ofType(events, 'betWon'), [
    { type: 'betWon', bet: 200, betsWon: 1 },
    { type: 'betWon', bet: 400, betsWon: 2 },
    { type: 'betWon', bet: 800, betsWon: 3 },
  ]);
  assert.equal(state.lastHandResult.betsCrossed, 3);
  assert.equal(state.phase, 'roundEnd');
});

test('apuestas: se comparan con el dinero después de la moneda', () => {
  const state = handInProgress({ cash: 182, item: 'coin' });
  close(state);
  // 182 + ceil(18,2) = 201 ≥ 200
  assert.equal(state.cash, 201);
  assert.equal(state.betsWon, 1);
});

test('apuestas: la apuesta y las superadas se conservan de una mano a la siguiente', () => {
  const first = handInProgress({ config: { initialBet: 120, betMultiplier: 2 }, cash: 100, player: 10 });
  close(first);
  // 100 + 15 = 115 < 120: sin apuesta.
  assert.equal(first.betsWon, 0);
  const { state: second } = dispatch(first, { type: 'ackRoundEnd' });
  assert.equal(second.phase, 'playerTurn');
  assert.equal(second.cash, 115);
  assert.equal(second.bet, 120);

  second.score = { player: 10, rat: 0 };
  second.hand = [];
  const events = close(second);
  // 115 + 15 = 130 ≥ 120 → 1.ª apuesta; la siguiente es 240. La mano nueva cobra (handClosed reiniciado).
  assert.equal(ofType(events, 'handEnded').length, 1);
  assert.equal(second.cash, 130);
  assert.equal(second.betsWon, 1);
  assert.equal(second.bet, 240);
  assert.equal(second.record, 130);
});

test('victoria: se gana al llegar a betsToWin apuestas', () => {
  const state = handInProgress({ cash: 700, player: 100 });
  state.betsWon = 2;
  state.bet = 800;
  const events = close(state);
  // 700 + 150 = 850 ≥ 800 → 3.ª apuesta
  assert.equal(state.betsWon, DEFAULT_CONFIG.betsToWin);
  assert.equal(state.phase, 'won');
  assert.equal(types(events)[types(events).length - 1], 'won');
});

test('victoria D5: orden de eventos al cerrar una mano ganadora (con récord y moneda)', () => {
  const state = handInProgress({ config: { betsToWin: 1 }, record: 0, cash: 100, item: 'coin', player: 100 });
  const events = close(state);
  // 100 + 150 = 250; moneda +25 = 275; récord 275; apuesta 200 → victoria.
  assert.deepEqual(types(events), ['handEnded', 'coinBonus', 'recordUpdated', 'betWon', 'won']);
  assert.equal(state.cash, 275);
  assert.equal(state.record, 275);
  assert.equal(state.phase, 'won');
});

test('victoria: la partida acaba; ackRoundEnd ya no es válido', () => {
  const won = handInProgress({ config: { betsToWin: 1 }, cash: 100, player: 100 });
  close(won);
  assert.equal(won.phase, 'won');
  const result = dispatch(won, { type: 'ackRoundEnd' });
  assert.equal(result.state, won);
  assert.deepEqual(result.events, [{ type: 'invalid', reason: 'wrongPhase' }]);
});

// Según el contrato (arquitectura-modelo.md, "Al cerrar la mano", paso 6: "mientras cash >= bet")
// y D4 ("cuenta todos"), la mano ganadora cuenta todas las apuestas superadas, aunque pasen
// de betsToWin.
test('victoria D4: la mano ganadora cuenta todas las apuestas superadas, aunque pasen de betsToWin', () => {
  const state = handInProgress({ config: { betsToWin: 2, betMultiplier: 2 }, cash: 100, player: 1000 });
  close(state);
  // 100 + 1500 = 1600: supera 200, 400, 800 y 1600.
  assert.equal(state.phase, 'won');
  assert.equal(state.betsWon, 4);
  assert.equal(state.bet, 3200);
});

// ---- Reinicio del estado de la mano ----

test('reinicio: al cerrar la mano se reinician puntos, campana, comodín, usos por mano y ocultas', () => {
  const state = handInProgress({ cash: 100, item: 'demon', player: 5, rat: 2, bell: true });
  state.wild = true;
  state.itemState = { blankUsedThisHand: true, magneticUsedThisHand: true, demonUsed: true };
  assert.ok(state.hidden.length > 0, 'quedan ocultas sin robar');
  close(state);
  assert.deepEqual(state.score, { player: 0, rat: 0 });
  assert.equal(state.bellTouched, false);
  assert.equal(state.wild, false, 'el comodín caduca al terminar la mano (D13)');
  assert.equal(state.itemState.blankUsedThisHand, false, 'la blanca vuelve a estar disponible (D19)');
  assert.equal(state.itemState.magneticUsedThisHand, false, 'el imán vuelve a estar disponible (D21)');
  assert.deepEqual(state.hidden, [], 'las ocultas no robadas se descartan');
  // D20: el demonio es de un uso por objeto obtenido, no por mano.
  assert.equal(state.itemState.demonUsed, true);
  assert.equal(state.item, 'demon', 'el objeto se conserva');
});

test('reinicio: la derrota también reinicia el estado de la mano', () => {
  const state = handInProgress({ cash: 3, player: 0, rat: 10, bell: true });
  state.wild = true;
  close(state);
  assert.equal(state.phase, 'lost');
  assert.deepEqual(state.score, { player: 0, rat: 0 });
  assert.equal(state.bellTouched, false);
  assert.equal(state.wild, false);
  assert.deepEqual(state.hidden, []);
});

// ---- ackRoundEnd: repartir o abrir caja ----

test('ackRoundEnd: sin cajas reparte la mano siguiente con el estado de mano limpio', () => {
  const closed = handInProgress({ cash: 100, player: 10, bell: true });
  close(closed);
  const handNumber = closed.handNumber;
  const { state, events } = dispatch(closed, { type: 'ackRoundEnd' });
  assert.equal(state.phase, 'playerTurn');
  assert.equal(state.hand.length, DEFAULT_CONFIG.handSize);
  assert.equal(state.hidden.length, DEFAULT_CONFIG.hiddenSize);
  assert.equal(state.handNumber, handNumber + 1);
  assert.equal(state.handClosed, false);
  assert.deepEqual(state.score, { player: 0, rat: 0 });
  assert.equal(state.bellTouched, false);
  assert.equal(state.wild, false);
  assert.deepEqual(types(events), ['handDealt']);
  // 100 + 10 × 0,5 = 105
  assert.equal(state.cash, 105, 'confirmar no vuelve a cobrar');
});

test('ackRoundEnd D22: con caja pendiente abre la caja sin repartir', () => {
  const closed = handInProgress({ cash: 100, player: 100, item: 'luck' });
  close(closed);
  assert.equal(closed.pendingBoxes, 1);
  const { state, events } = dispatch(closed, { type: 'ackRoundEnd' });
  assert.equal(state.phase, 'box');
  assert.equal(state.boxOffer.length, DEFAULT_CONFIG.itemsOffered);
  assert.equal(new Set(state.boxOffer).size, state.boxOffer.length, 'objetos distintos');
  assert.ok(state.boxOffer.every((id) => DEFAULT_CONFIG.itemCatalog.includes(id)), 'objetos del catálogo');
  assert.ok(!state.boxOffer.includes('luck'), 'sin el objeto equipado (D22)');
  assert.ok(!state.boxOffer.includes('tedTalk'), 'sin tedTalk (D23)');
  assert.deepEqual(types(events), ['boxOpened']);
  assert.deepEqual(events[0].offer, state.boxOffer);
  assert.deepEqual(state.hand, [], 'no se reparte hasta elegir');
});

test('ackRoundEnd D4: con dos cajas pendientes se elige dos veces y luego se reparte', () => {
  const closed = handInProgress({ config: { betsToWin: 10, betMultiplier: 2 }, cash: 100, player: 400 });
  close(closed);
  // 100 + 600 = 700: supera 200 y 400 → 2 cajas.
  assert.equal(closed.pendingBoxes, 2);
  const handNumber = closed.handNumber;

  const first = dispatch(closed, { type: 'ackRoundEnd' }).state;
  assert.equal(first.phase, 'box');

  const afterFirstPick = dispatch(first, { type: 'pickItem', index: 0 });
  const picked = first.boxOffer[0];
  assert.equal(afterFirstPick.state.item, picked);
  assert.equal(afterFirstPick.state.phase, 'box', 'queda otra caja');
  assert.ok(types(afterFirstPick.events).includes('boxOpened'));
  assert.ok(!types(afterFirstPick.events).includes('handDealt'), 'todavía no se reparte');
  assert.ok(!afterFirstPick.state.boxOffer.includes(picked), 'la 2.ª caja no ofrece el objeto recién elegido');
  assert.equal(afterFirstPick.state.handNumber, handNumber, 'todavía no hay mano nueva');

  const afterSecondPick = dispatch(afterFirstPick.state, { type: 'pickItem', index: 0 });
  const { state } = afterSecondPick;
  assert.equal(state.phase, 'playerTurn');
  assert.equal(state.pendingBoxes, 0);
  assert.equal(state.hand.length, DEFAULT_CONFIG.handSize);
  assert.equal(state.hidden.length, DEFAULT_CONFIG.hiddenSize);
  assert.equal(state.handNumber, handNumber + 1);
  assert.ok(types(afterSecondPick.events).includes('handDealt'));
});

test('ackRoundEnd: el objeto elegido en la caja se aplica antes del reparto (espejo sin dobles)', () => {
  const closed = handInProgress({ cash: 100, player: 100 });
  close(closed);
  const { state: box } = dispatch(closed, { type: 'ackRoundEnd' });
  assert.equal(box.phase, 'box');
  box.boxOffer = ['mirror', 'luck', 'coin'];

  const { state, events } = dispatch(box, { type: 'pickItem', index: 0 });
  assert.equal(state.item, 'mirror');
  assert.equal(state.phase, 'playerTurn');
  assert.deepEqual(types(events), ['itemPicked', 'handDealt']);
  const dealt = [...state.hand, ...state.hidden];
  assert.equal(dealt.length, DEFAULT_CONFIG.handSize + DEFAULT_CONFIG.hiddenSize);
  assert.ok(dealt.every((p) => !isNormalDouble(p.id)), 'la mano nueva ya sale sin dobles');
});

// ---- Mesa continua (D9) ----

test('mesa D9: la mesa y el extremo abierto pasan a la mano siguiente', () => {
  const closed = handInProgress({ cash: 100, player: 10, bell: true });
  closed.openEnd = 5;
  const boardBefore = copy(closed.board);
  close(closed);
  assert.deepEqual(closed.board, boardBefore, 'cerrar la mano no toca la mesa');
  assert.equal(closed.openEnd, 5, 'cerrar la mano no toca el extremo');

  const { state, events } = dispatch(closed, { type: 'ackRoundEnd' });
  assert.deepEqual(state.board, boardBefore, 'la mano nueva no añade ni quita fichas de la mesa');
  assert.equal(state.openEnd, 5);
  assert.deepEqual(ofType(events, 'startPiece'), [], 'solo hay una ficha inicial por partida');
  assert.equal(state.board.filter((p) => p.owner === 'start').length, 1);
});

test('mesa D9: las fichas jugadas en una mano siguen en la mesa en la siguiente', () => {
  const start = handInProgress({ cash: 100 });
  start.openEnd = 3;
  start.hand = [makePiece(start, '34')];
  start.hidden = [];
  const boardLength = start.board.length;
  const { state: closed } = dispatch(start, { type: 'playPiece', uid: start.hand[0].uid });
  assert.equal(closed.phase, 'roundEnd');
  assert.equal(closed.board.length, boardLength + 1);
  assert.equal(closed.openEnd, 4);

  const { state } = dispatch(closed, { type: 'ackRoundEnd' });
  assert.equal(state.board.length, boardLength + 1);
  assert.equal(state.board[state.board.length - 1].id, '34');
  assert.equal(state.openEnd, 4, 'la mano nueva continúa desde el extremo anterior');
});
