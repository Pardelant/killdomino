// Tests de los objetos (items.js) y de su efecto en el resto del modelo: oferta de la caja,
// elección, sustitución y uso de los activos, más el efecto de los pasivos.
// Todo pasa por dispatch, salvo el cierre de mano, que se fuerza con endHand.
// Los valores esperados salen de docs/reglas/decisiones.md (D4, D6, D7, D13, D14, D15 y
// D18-D24) y de docs/reglas/objetos.md (§1, §2, §4), no del código.
//
// Los escenarios se montan sobre una partida real (newGame) sustituyendo la mano, las
// ocultas, el extremo y el objeto: el estado es JSON puro y se puede preparar a mano.

import { test, assert } from './harness.js';
import { newGame, dispatch, validActions } from '../engine.js';
import { DEFAULT_CONFIG } from '../config.js';
import { createGame } from '../state.js';
import { makePiece } from '../pieces.js';
import { handBag, legalPlays } from '../hand.js';
import { endHand } from '../round.js';
import { PASSIVE_ITEMS } from '../items.js';
import { randInt } from '../rng.js';

// ---- Datos de las reglas ----

// Catálogo original de 8 (objetos.md §1) sin tedTalk (D23).
const RULE_CATALOG = ['luck', 'demon', 'coin', 'blank', 'lastBurn', 'mirror', 'magnetic'];
// Pasivos y activos (objetos.md §4.9, sin tedTalk).
const RULE_PASSIVE = ['luck', 'coin', 'mirror', 'lastBurn'];
// D22: cada caja ofrece 3 objetos distintos.
const RULE_OFFER_SIZE = 3;
// Mano de 7 visibles + 3 ocultas (decisiones.md, "Se mantienen igual").
const RULE_HAND = 7;
const RULE_HIDDEN = 3;
// Dobles normales que quita el espejo (objetos.md §4.3).
const PLAIN_DOUBLES = ['11', '22', '33', '44', '55', '66'];
// Estado de usos recién obtenido un objeto (contrato: itemState).
const FRESH_ITEM_STATE = { blankUsedThisHand: false, magneticUsedThisHand: false, demonUsed: false };

// Fichas que juega la rata según la tirada 0..99 (objetos.md §4.1, ia.md §3.1).
function ratCountByRules(roll, lucky) {
  const limits = lucky ? [70, 80, 90, 95, 99] : [50, 70, 80, 90, 99];
  return limits.findIndex((limit) => roll <= limit) + 1;
}

// ---- Utilidades ----

const sorted = (list) => list.slice().sort();

// Partida en el turno del jugador con la mano, las ocultas, el extremo y el objeto indicados.
// La apuesta se pone muy alta para que cerrar la mano no abra cajas ni gane la partida.
function setup({ hand = [], hidden = [], openEnd = 3, item = null, seed = 7 } = {}) {
  const { state } = newGame({ seed });
  state.hand = hand.map((id) => makePiece(state, id));
  state.hidden = hidden.map((id) => makePiece(state, id));
  state.openEnd = openEnd;
  state.item = item;
  state.itemState = { ...FRESH_ITEM_STATE };
  state.wild = false;
  state.score = { player: 0, rat: 0 };
  state.bellTouched = false;
  state.bet = 1000000;
  return state;
}

function uidOf(state, id) {
  const found = state.hand.find((p) => p.id === id);
  if (!found) throw new Error(`No hay ninguna ${id} en la mano`);
  return found.uid;
}

function playUid(state, uid, side) {
  const action = { type: 'playPiece', uid };
  if (side !== undefined) action.side = side;
  return dispatch(state, action);
}

function play(state, id, side) {
  return playUid(state, uidOf(state, id), side);
}

function useItem(state) {
  return dispatch(state, { type: 'useItem' });
}

function ofType(events, type) {
  return events.filter((e) => e.type === type);
}

function types(events) {
  return events.map((e) => e.type);
}

function canUseItem(state) {
  return validActions(state).some((a) => a.type === 'useItem');
}

// Comprueba una acción inválida: mismo objeto de estado, un único evento `invalid` y la
// entrada sin tocar (tampoco el PRNG).
function expectInvalid(state, action, reason) {
  const before = JSON.stringify(state);
  const result = dispatch(state, action);
  assert.ok(result.state === state, `${action.type}: devuelve el mismo estado`);
  assert.deepEqual(result.events, [{ type: 'invalid', reason }], `${action.type}: evento invalid`);
  assert.equal(JSON.stringify(state), before, `${action.type}: no cambia el estado`);
}

// Cierra la mano a mano (endHand) con los puntos indicados y devuelve los eventos.
function closeHand(state, { player = 0, rat = 0, bell = false } = {}) {
  state.hand = [];
  state.hidden = [];
  state.score = { player, rat };
  state.bellTouched = bell;
  const events = [];
  endHand(state, events);
  return events;
}

// Partida en roundEnd con `boxes` cajas pendientes (D4): el dinero alcanza justo esas apuestas.
function roundEndWithBoxes({ seed = 7, item = null, boxes = 1 } = {}) {
  const { state } = newGame({ seed });
  state.item = item;
  state.itemState = { ...FRESH_ITEM_STATE };
  let cash = state.bet;
  for (let i = 1; i < boxes; i++) cash *= state.config.betMultiplier;
  state.cash = cash;
  closeHand(state);
  if (state.phase !== 'roundEnd' || state.pendingBoxes !== boxes) {
    throw new Error(`Preparación fallida: fase ${state.phase}, cajas ${state.pendingBoxes}`);
  }
  return state;
}

// Igual, pero ya con la caja abierta (ackRoundEnd). Devuelve {state, events}.
function openedBox(opts) {
  return dispatch(roundEndWithBoxes(opts), { type: 'ackRoundEnd' });
}

// Primer estado del PRNG cuya primera tirada 0..99 cumple `predicate`.
function rngStateWithRoll(predicate) {
  for (let s = 1; s < 100000; s++) {
    if (predicate(randInt({ rngState: s }, 0, 99))) return s;
  }
  throw new Error('No se encontró ningún estado del PRNG con esa tirada');
}

// ---- Catálogo y oferta de la caja (D22, D23) ----

test('objetos: el catálogo por defecto son los 7 objetos originales sin tedTalk y la caja ofrece 3 (D22, D23)', () => {
  assert.deepEqual(sorted(DEFAULT_CONFIG.itemCatalog), sorted(RULE_CATALOG));
  assert.ok(!DEFAULT_CONFIG.itemCatalog.includes('tedTalk'));
  assert.equal(DEFAULT_CONFIG.itemsOffered, RULE_OFFER_SIZE);
  assert.deepEqual(sorted(PASSIVE_ITEMS), sorted(RULE_PASSIVE), 'pasivos: suerte, moneda, espejo y lastBurn');
});

test('objetos: al confirmar una mano con caja pendiente se abre la caja con 3 objetos distintos del catálogo, sin tedTalk', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 80; seed++) {
    const { state, events } = openedBox({ seed });
    const offer = state.boxOffer;
    assert.equal(state.phase, 'box', `semilla ${seed}: fase`);
    assert.equal(offer.length, RULE_OFFER_SIZE, `semilla ${seed}: tamaño de la oferta`);
    assert.equal(new Set(offer).size, RULE_OFFER_SIZE, `semilla ${seed}: objetos distintos`);
    assert.ok(!offer.includes('tedTalk'), `semilla ${seed}: sin tedTalk`);
    for (const item of offer) {
      assert.ok(RULE_CATALOG.includes(item), `semilla ${seed}: ${item} no está en el catálogo`);
      seen.add(item);
    }
    assert.deepEqual(ofType(events, 'boxOpened'), [{ type: 'boxOpened', offer }], `semilla ${seed}: evento`);
    assert.equal(ofType(events, 'handDealt').length, 0, `semilla ${seed}: con la caja abierta no se reparte`);
    assert.deepEqual(state.hand, [], `semilla ${seed}: sin mano mientras se elige`);
  }
  assert.deepEqual(sorted([...seen]), sorted(RULE_CATALOG), 'todos los objetos salen alguna vez');
});

test('objetos: la caja nunca ofrece el objeto equipado y sí todos los demás (D22)', () => {
  for (const item of RULE_CATALOG) {
    const seen = new Set();
    for (let seed = 1; seed <= 40; seed++) {
      const offer = openedBox({ seed, item }).state.boxOffer;
      assert.equal(offer.length, RULE_OFFER_SIZE, `${item}, semilla ${seed}: tamaño`);
      assert.equal(new Set(offer).size, RULE_OFFER_SIZE, `${item}, semilla ${seed}: distintos`);
      assert.ok(!offer.includes(item), `${item}, semilla ${seed}: ofrece el equipado`);
      offer.forEach((x) => seen.add(x));
    }
    const others = RULE_CATALOG.filter((x) => x !== item);
    assert.deepEqual(sorted([...seen]), sorted(others), `${item}: deben salir los otros 6`);
  }
});

test('objetos: el barajado de la caja es justo: cada objeto sale en ~3/7 de las ofertas y en ~1/7 de los primeros puestos (D22)', () => {
  const runs = 1400;
  const inOffer = Object.fromEntries(RULE_CATALOG.map((x) => [x, 0]));
  const first = Object.fromEntries(RULE_CATALOG.map((x) => [x, 0]));
  for (let seed = 1; seed <= runs; seed++) {
    const offer = openedBox({ seed }).state.boxOffer;
    offer.forEach((x) => { inOffer[x] += 1; });
    first[offer[0]] += 1;
  }
  for (const item of RULE_CATALOG) {
    const pOffer = inOffer[item] / runs;
    const pFirst = first[item] / runs;
    assert.ok(Math.abs(pOffer - 3 / 7) < 0.05, `${item}: sale en ${pOffer.toFixed(3)} de las ofertas`);
    assert.ok(Math.abs(pFirst - 1 / 7) < 0.04, `${item}: primero en ${pFirst.toFixed(3)} de las ofertas`);
  }
});

test('objetos: la oferta es reproducible con la misma semilla y no muta el estado de entrada', () => {
  const state = roundEndWithBoxes({ seed: 21 });
  const before = JSON.stringify(state);
  const a = dispatch(state, { type: 'ackRoundEnd' });
  const b = dispatch(state, { type: 'ackRoundEnd' });
  assert.deepEqual(a.state.boxOffer, b.state.boxOffer);
  assert.equal(a.state.rngState, b.state.rngState);
  assert.equal(JSON.stringify(state), before);
  assert.equal(state.boxOffer, null);
  assert.equal(state.phase, 'roundEnd');
});

test('objetos: con la caja abierta elegir es obligatorio: jugar, robar, pasar, usar objeto y confirmar son inválidos', () => {
  const { state } = openedBox({ seed: 3, item: 'blank' });
  for (const action of [
    { type: 'playPiece', uid: 1 },
    { type: 'drawPiece' },
    { type: 'pass' },
    { type: 'useItem' },
    { type: 'ackRoundEnd' },
  ]) {
    expectInvalid(state, action, 'wrongPhase');
  }
  assert.deepEqual(validActions(state), state.boxOffer.map((_, index) => ({ type: 'pickItem', index })));
});

// ---- Elección (pickItem) ----

test('objetos: pickItem equipa el objeto elegido, lo anuncia y después reparte la mano siguiente', () => {
  const { state: box } = openedBox({ seed: 5 });
  const chosen = box.boxOffer[1];
  const { state, events } = dispatch(box, { type: 'pickItem', index: 1 });
  assert.equal(state.item, chosen);
  assert.equal(state.boxOffer, null);
  assert.equal(state.pendingBoxes, 0);
  assert.equal(state.phase, 'playerTurn');
  assert.equal(state.handNumber, box.handNumber + 1);
  assert.equal(state.hand.length, RULE_HAND);
  assert.equal(state.hidden.length, RULE_HIDDEN);
  assert.deepEqual(ofType(events, 'itemPicked'), [{ type: 'itemPicked', item: chosen }]);
  const order = types(events);
  assert.ok(order.indexOf('itemPicked') < order.indexOf('handDealt'), 'equipa antes de repartir');
});

test('objetos: pickItem con un índice fuera de la oferta es inválido (badIndex)', () => {
  const { state } = openedBox({ seed: 8 });
  for (const index of [-1, RULE_OFFER_SIZE, 1.5, undefined]) {
    expectInvalid(state, { type: 'pickItem', index }, 'badIndex');
  }
});

test('objetos: pickItem fuera de la caja es inválido (wrongPhase)', () => {
  expectInvalid(setup({ hand: ['12'] }), { type: 'pickItem', index: 0 }, 'wrongPhase');
  expectInvalid(roundEndWithBoxes({ seed: 2 }), { type: 'pickItem', index: 0 }, 'wrongPhase');
});

test('objetos: el espejo elegido en la caja ya quita los dobles en el reparto de la mano siguiente (§2.4, §4.3)', () => {
  let tried = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const { state: box } = openedBox({ seed });
    const index = box.boxOffer.indexOf('mirror');
    if (index < 0) continue;
    tried += 1;
    const { state } = dispatch(box, { type: 'pickItem', index });
    const dealt = [...state.hand, ...state.hidden].map((p) => p.id);
    assert.equal(dealt.length, RULE_HAND + RULE_HIDDEN, `semilla ${seed}: tamaño del reparto`);
    assert.ok(dealt.every((id) => !PLAIN_DOUBLES.includes(id)), `semilla ${seed}: repartió dobles: ${dealt}`);
    assert.deepEqual(
      handBag(state),
      DEFAULT_CONFIG.bag.filter((id) => !PLAIN_DOUBLES.includes(id)),
      `semilla ${seed}: bolsa sin los 6 dobles normales`,
    );
  }
  assert.ok(tried >= 10, `solo se probó el espejo ${tried} veces`);
});

test('objetos: con dos cajas pendientes se elige dos veces antes de repartir y la 2.ª oferta excluye lo recién elegido (D4, D22)', () => {
  const { state: box1 } = openedBox({ seed: 13, boxes: 2 });
  assert.equal(box1.pendingBoxes, 2);
  const first = box1.boxOffer[0];

  const r1 = dispatch(box1, { type: 'pickItem', index: 0 });
  assert.equal(r1.state.item, first);
  assert.equal(r1.state.phase, 'box', 'queda otra caja');
  assert.equal(r1.state.pendingBoxes, 1);
  assert.equal(ofType(r1.events, 'handDealt').length, 0, 'no reparte entre cajas');
  assert.equal(ofType(r1.events, 'boxOpened').length, 1);
  assert.equal(r1.state.boxOffer.length, RULE_OFFER_SIZE);
  assert.ok(!r1.state.boxOffer.includes(first), 'la 2.ª caja no ofrece el objeto recién equipado');

  const second = r1.state.boxOffer[2];
  const r2 = dispatch(r1.state, { type: 'pickItem', index: 2 });
  assert.equal(r2.state.item, second, 'el segundo sustituye al primero (D24)');
  assert.equal(r2.state.phase, 'playerTurn');
  assert.equal(r2.state.pendingBoxes, 0);
  assert.equal(r2.state.handNumber, box1.handNumber + 1, 'una sola mano nueva');
  assert.equal(ofType(r2.events, 'handDealt').length, 1);
});

// ---- Sustitución de objeto (D24) ----

test('objetos: elegir un objeto nuevo sustituye al espejo y la bolsa vuelve a tener los dobles (D24)', () => {
  const { state: box } = openedBox({ seed: 11, item: 'mirror' });
  const { state } = dispatch(box, { type: 'pickItem', index: 0 });
  assert.equal(state.item, box.boxOffer[0]);
  assert.notEqual(state.item, 'mirror');
  assert.deepEqual(handBag(state), DEFAULT_CONFIG.bag.slice());
});

test('objetos: elegir un objeto nuevo sustituye a la moneda y deja de cobrarse el bonus (D24)', () => {
  const { state: box } = openedBox({ seed: 4, item: 'coin' });
  const { state } = dispatch(box, { type: 'pickItem', index: 0 });
  assert.notEqual(state.item, 'coin');
  state.cash = 100;
  state.bet = 1000000;
  const events = closeHand(state);
  assert.equal(ofType(events, 'coinBonus').length, 0);
  assert.equal(state.cash, 100);
});

test('objetos: elegir un objeto nuevo sustituye a la suerte y la rata vuelve a la tabla normal (D24)', () => {
  // Tirada entre 51 y 70: 2 fichas sin suerte y 1 con suerte.
  const rng = rngStateWithRoll((roll) => roll > 50 && roll <= 70);

  const lucky = setup({ item: 'luck' });
  lucky.rngState = rng;
  assert.equal(ofType(dispatch(lucky, { type: 'pass' }).events, 'ratPiecePlayed').length, 1, 'con suerte');

  const { state: box } = openedBox({ seed: 9, item: 'luck' });
  const { state } = dispatch(box, { type: 'pickItem', index: 0 });
  assert.notEqual(state.item, 'luck');
  state.rngState = rng;
  assert.equal(ofType(dispatch(state, { type: 'pass' }).events, 'ratPiecePlayed').length, 2, 'sin suerte');
});

test('objetos: al obtener un objeto sus usos empiezan de cero', () => {
  const box = roundEndWithBoxes({ seed: 6, item: 'demon' });
  box.itemState = { blankUsedThisHand: true, magneticUsedThisHand: true, demonUsed: true };
  const { state: opened } = dispatch(box, { type: 'ackRoundEnd' });
  const { state } = dispatch(opened, { type: 'pickItem', index: 0 });
  assert.deepEqual(state.itemState, FRESH_ITEM_STATE);
});

// ---- Suerte (§4.1) ----

test('objetos: con la suerte equipada la rata juega según la tabla favorable al pasar (§4.1)', () => {
  const plain = setup({ item: null });
  const lucky = setup({ item: 'luck' });
  let differing = 0;
  for (let rng = 1; rng <= 400; rng++) {
    plain.rngState = rng;
    lucky.rngState = rng;
    const roll = randInt({ rngState: rng }, 0, 99);
    const normalCount = ofType(dispatch(plain, { type: 'pass' }).events, 'ratPiecePlayed').length;
    const luckyCount = ofType(dispatch(lucky, { type: 'pass' }).events, 'ratPiecePlayed').length;
    assert.equal(normalCount, ratCountByRules(roll, false), `tirada ${roll} sin suerte`);
    assert.equal(luckyCount, ratCountByRules(roll, true), `tirada ${roll} con suerte`);
    assert.ok(luckyCount <= normalCount, `tirada ${roll}: la suerte nunca da más fichas a la rata`);
    if (luckyCount !== normalCount) differing += 1;
  }
  assert.ok(differing > 0, 'la suerte debe cambiar el número de fichas en alguna tirada');
});

// ---- Moneda (D7) ----

test('objetos: la moneda suma ceil(10 %) del dinero al cerrar cada mano mientras sigue equipada (D7)', () => {
  const state = setup({ item: 'coin' });
  state.cash = 100;
  let events = closeHand(state);
  assert.deepEqual(ofType(events, 'coinBonus'), [{ type: 'coinBonus', amount: 10 }]);
  assert.equal(state.cash, 110);
  assert.equal(state.phase, 'roundEnd');

  const next = dispatch(state, { type: 'ackRoundEnd' }).state;
  assert.equal(next.item, 'coin', 'sigue equipada en la mano siguiente');
  events = closeHand(next);
  assert.deepEqual(ofType(events, 'coinBonus'), [{ type: 'coinBonus', amount: 11 }], '10 % de 110');
  assert.equal(next.cash, 121);
});

test('objetos: la moneda da +1 como mínimo con poco dinero (D7)', () => {
  const state = setup({ item: 'coin' });
  state.cash = 3;
  const events = closeHand(state);
  assert.deepEqual(ofType(events, 'coinBonus'), [{ type: 'coinBonus', amount: 1 }]);
  assert.equal(state.cash, 4);
});

test('objetos: la moneda no salva de la derrota (D6, objetos.md §2.1)', () => {
  const state = setup({ item: 'coin' });
  state.cash = 5;
  // (0 − 20) × 0,5 = −10 → dinero 0 → derrota.
  const events = closeHand(state, { player: 0, rat: 20, bell: true });
  assert.equal(state.phase, 'lost');
  assert.equal(state.cash, 0);
  assert.equal(ofType(events, 'coinBonus').length, 0);
});

// ---- lastBurn (D18) ----

test('objetos: lastBurn quema al instante la última ficha si no quedan ocultas y la mano termina sin puntuarla (D18)', () => {
  const state = setup({ item: 'lastBurn', hand: ['34', '45'], openEnd: 3 });
  const burnedUid = uidOf(state, '45');
  const { state: next, events } = play(state, '34');
  assert.deepEqual(ofType(events, 'pieceBurned'), [{ type: 'pieceBurned', uid: burnedUid, cause: 'lastBurn' }]);
  const ended = ofType(events, 'handEnded');
  assert.equal(ended.length, 1, 'la mano termina una sola vez');
  assert.equal(ended[0].diff, 4, 'solo puntúa la 34 (deja 4); la 45 quemada no');
  const order = types(events);
  assert.ok(order.indexOf('piecePlayed') < order.indexOf('pieceBurned'));
  assert.ok(order.indexOf('pieceBurned') < order.indexOf('handEnded'));
  assert.deepEqual(next.hand, []);
  assert.notEqual(next.phase, 'playerTurn');
});

test('objetos: lastBurn no actúa mientras queden ocultas, ni al robar la última, y sí al quedar 1 sin ocultas (D18)', () => {
  const state = setup({ item: 'lastBurn', hand: ['34', '45'], hidden: ['11'], openEnd: 3 });
  const r1 = play(state, '34');
  assert.equal(ofType(r1.events, 'pieceBurned').length, 0, 'queda 1 en mano pero hay 1 oculta');
  assert.equal(r1.state.phase, 'playerTurn');
  assert.equal(r1.state.hand.length, 1);

  const r2 = dispatch(r1.state, { type: 'drawPiece' });
  assert.equal(ofType(r2.events, 'pieceBurned').length, 0, 'tras robar hay 2 en mano');
  assert.equal(r2.state.hand.length, 2);
  assert.equal(r2.state.hidden.length, 0);

  const burnedUid = uidOf(r2.state, '11');
  const r3 = play(r2.state, '45');
  assert.deepEqual(ofType(r3.events, 'pieceBurned'), [{ type: 'pieceBurned', uid: burnedUid, cause: 'lastBurn' }]);
  assert.equal(ofType(r3.events, 'handEnded').length, 1);
  assert.equal(ofType(r3.events, 'handEnded')[0].diff, 4 + 5);
});

test('objetos: sin lastBurn equipado la última ficha no se quema', () => {
  for (const item of [null, 'coin', 'blank']) {
    const { state, events } = play(setup({ item, hand: ['34', '45'], openEnd: 3 }), '34');
    assert.equal(ofType(events, 'pieceBurned').length, 0, `objeto ${item}`);
    assert.equal(state.phase, 'playerTurn', `objeto ${item}`);
    assert.equal(state.hand.length, 1, `objeto ${item}`);
  }
});

test('objetos: lastBurn actúa una sola vez tras la quema del fuego y la mano se cierra una vez (D14, D18)', () => {
  const state = setup({ item: 'lastBurn', hand: ['03f', '11', '22'], openEnd: 5 });
  const { state: next, events } = play(state, '03f');
  const burns = ofType(events, 'pieceBurned');
  assert.deepEqual(burns.map((e) => e.cause), ['fire', 'lastBurn']);
  assert.equal(new Set(burns.map((e) => e.uid)).size, 2, 'quema dos fichas distintas');
  const ended = ofType(events, 'handEnded');
  assert.equal(ended.length, 1);
  assert.equal(ended[0].diff, 3, 'solo puntúa el fuego (+3)');
  assert.deepEqual(next.hand, []);
});

test('objetos: lastBurn actúa tras la TNT que deja 1 ficha (D15, D18)', () => {
  // Tras jugar la TNT quedan R = 2: quema floor(2/2) = 1 y deja 1, que quema lastBurn.
  const state = setup({ item: 'lastBurn', hand: ['00e', '11', '22'], openEnd: 5 });
  const { state: next, events } = play(state, '00e');
  assert.deepEqual(ofType(events, 'pieceBurned').map((e) => e.cause), ['tnt', 'lastBurn']);
  const ended = ofType(events, 'handEnded');
  assert.equal(ended.length, 1);
  assert.equal(ended[0].diff, 5, 'la TNT puntúa el extremo (5)');
  assert.deepEqual(next.hand, []);
});

// ---- Ficha blanca (D13, D19) ----

test('objetos: la blanca activa el comodín y pone una ficha en la mesa sin puntuar ni mover el extremo (D19, §4.7)', () => {
  const state = setup({ item: 'blank', hand: ['12', '45'], openEnd: 3 });
  const { state: next, events } = useItem(state);
  assert.deepEqual(ofType(events, 'itemUsed'), [{ type: 'itemUsed', item: 'blank' }]);
  assert.equal(next.wild, true);
  assert.equal(next.board.length, state.board.length + 1);
  assert.equal(next.board[next.board.length - 1].owner, 'item');
  assert.equal(next.openEnd, 3, 'el extremo no cambia');
  assert.deepEqual(next.score, { player: 0, rat: 0 }, 'no puntúa');
  assert.deepEqual(next.hand.map((p) => p.id), ['12', '45'], 'la mano no cambia');
  assert.equal(next.phase, 'playerTurn');
  // Con el comodín, las dos encajan aunque ninguna tenga un 3.
  assert.deepEqual(
    sorted([...new Set(legalPlays(next).map((p) => p.uid))]),
    sorted(next.hand.map((p) => p.uid)),
  );
});

test('objetos: la blanca se usa una sola vez por mano (D19)', () => {
  const state = setup({ item: 'blank', hand: ['12', '45', '66'], openEnd: 3 });
  const used = useItem(state).state;
  assert.ok(!canUseItem(used), 'validActions no ofrece useItem');
  expectInvalid(used, { type: 'useItem' }, 'itemUsed');
  // Tampoco después de gastar el comodín en la misma mano.
  const played = play(used, '12').state;
  assert.equal(played.wild, false);
  expectInvalid(played, { type: 'useItem' }, 'itemUsed');
});

test('objetos: la blanca se recarga en la mano siguiente y el comodín sin usar caduca al cerrar la mano (D13, D19)', () => {
  const used = useItem(setup({ item: 'blank', hand: ['12', '45'], openEnd: 3 })).state;
  assert.equal(used.wild, true);
  closeHand(used);
  assert.equal(used.wild, false, 'el comodín caduca al terminar la mano');
  assert.equal(used.phase, 'roundEnd');

  const next = dispatch(used, { type: 'ackRoundEnd' }).state;
  assert.equal(next.phase, 'playerTurn');
  assert.equal(next.wild, false, 'la mano nueva empieza sin comodín');
  assert.ok(canUseItem(next), 'validActions vuelve a ofrecer useItem');
  const again = useItem(next);
  assert.deepEqual(ofType(again.events, 'itemUsed'), [{ type: 'itemUsed', item: 'blank' }]);
  assert.equal(again.state.wild, true);
});

test('objetos: tras la blanca, una normal que no encaja se juega y deja abierta su cara mayor; el comodín se gasta (D13)', () => {
  const state = useItem(setup({ item: 'blank', hand: ['35', '22'], openEnd: 1 })).state;
  const { state: next, events } = play(state, '35');
  assert.equal(next.openEnd, 5);
  assert.equal(ofType(events, 'piecePlayed')[0].points, 5);
  assert.equal(next.score.player, 5);
  assert.equal(next.wild, false);
  expectInvalid(next, { type: 'playPiece', uid: uidOf(next, '22') }, 'doesNotFit');
});

test('objetos: tras la blanca el jugador elige con side la cara que queda abierta (D13)', () => {
  const state = useItem(setup({ item: 'blank', hand: ['35', '22'], openEnd: 1 })).state;
  const { state: next } = play(state, '35', 'a');
  assert.equal(next.openEnd, 3);
  assert.equal(next.score.player, 3);
  assert.equal(next.wild, false);
});

test('objetos: tras la blanca un imán encaja aunque la paridad no le toque y gasta el comodín (D13)', () => {
  const state = useItem(setup({ item: 'blank', hand: ['02p', '01n'], openEnd: 3 })).state;
  const { state: next } = play(state, '02p');
  assert.equal(next.openEnd, 2, 'el imán deja abierta su X');
  assert.equal(next.score.player, 2);
  assert.equal(next.wild, false);
  // 01n sobre par: sin comodín ya no encaja.
  expectInvalid(next, { type: 'playPiece', uid: uidOf(next, '01n') }, 'doesNotFit');
});

test('objetos: el comodín de la blanca lo gasta también un fuego (D13)', () => {
  const state = useItem(setup({ item: 'blank', hand: ['03f', '11', '22', '44'], openEnd: 6 })).state;
  const { state: next, events } = play(state, '03f');
  assert.equal(next.wild, false);
  assert.equal(next.openEnd, 3);
  assert.equal(ofType(events, 'piecePlayed')[0].points, 3);
  assert.equal(next.hand.length, 2, 'el fuego quema una');
  for (const p of next.hand) {
    expectInvalid(next, { type: 'playPiece', uid: p.uid }, 'doesNotFit');
  }
});

// ---- Demonio (D20) ----

test('objetos: el demonio convierte toda la mano en 66, pone el extremo en 6 y no toca las ocultas (D20, §4.6)', () => {
  const state = setup({
    item: 'demon', hand: ['12', '03f', '01n', '00e', '00c', '34t'], hidden: ['15', '02p'], openEnd: 1,
  });
  const handUids = state.hand.map((p) => p.uid);
  const { state: next, events } = useItem(state);
  assert.deepEqual(next.hand.map((p) => p.uid), handUids, 'mismas fichas, en el mismo orden');
  for (const p of next.hand) {
    assert.equal(p.id, '66');
    assert.equal(p.kind, 'normal');
    assert.equal(p.a, 6);
    assert.equal(p.b, 6);
  }
  assert.deepEqual(next.hidden, state.hidden, 'las ocultas no cambian');
  assert.equal(next.openEnd, 6);
  assert.deepEqual(next.score, { player: 0, rat: 0 }, 'no puntúa');
  assert.deepEqual(ofType(events, 'itemUsed'), [{ type: 'itemUsed', item: 'demon' }]);
  assert.deepEqual(ofType(events, 'piecesTransformed'), [
    { type: 'piecesTransformed', uids: handUids, cause: 'demon', openEnd: 6 },
  ]);
  assert.equal(next.phase, 'playerTurn');
});

test('objetos: el demonio quita el x2 de las fichas que convierte (§4.6: className = "dado 66")', () => {
  const state = setup({ item: 'demon', hand: ['12', '34', '03f'], openEnd: 1 });
  state.hand[0].x2 = true;
  state.hand[1].x2 = true;
  const { state: next } = useItem(state);
  for (const p of next.hand) assert.equal(p.x2, false, `ficha ${p.uid}`);
  const { events } = playUid(next, next.hand[0].uid);
  assert.equal(ofType(events, 'piecePlayed')[0].points, 6, 'un 66 convertido puntúa 6, no 12');
});

test('objetos: tras el demonio toda la mano se juega en cadena al momento, +6 por ficha (D20)', () => {
  let state = useItem(setup({ item: 'demon', hand: ['12', '03f', '45'], openEnd: 1 })).state;
  const uidList = state.hand.map((p) => p.uid);
  assert.equal(legalPlays(state).length, uidList.length, 'todas se pueden jugar ya');
  let lastEvents = [];
  for (const uid of uidList) {
    const r = playUid(state, uid);
    assert.equal(ofType(r.events, 'invalid').length, 0, `la ficha ${uid} debe encajar`);
    assert.equal(ofType(r.events, 'piecePlayed')[0].points, 6);
    assert.equal(r.state.openEnd, 6);
    state = r.state;
    lastEvents = r.events;
  }
  const ended = ofType(lastEvents, 'handEnded');
  assert.equal(ended.length, 1);
  assert.equal(ended[0].diff, 18);
});

test('objetos: el demonio tiene un solo uso por objeto obtenido: no se recarga en la mano siguiente (D20)', () => {
  const used = useItem(setup({ item: 'demon', hand: ['12', '45'], openEnd: 1 })).state;
  assert.ok(!canUseItem(used));
  expectInvalid(used, { type: 'useItem' }, 'itemUsed');
  closeHand(used);
  const next = dispatch(used, { type: 'ackRoundEnd' }).state;
  assert.equal(next.phase, 'playerTurn');
  assert.equal(next.item, 'demon');
  assert.ok(!canUseItem(next), 'tampoco en la mano siguiente');
  expectInvalid(next, { type: 'useItem' }, 'itemUsed');
});

test('objetos: volver a obtener el demonio en otra caja da un uso nuevo (D20, D24)', () => {
  let found = false;
  for (let seed = 1; seed <= 60 && !found; seed++) {
    const box = roundEndWithBoxes({ seed, item: 'demon', boxes: 2 });
    box.itemState.demonUsed = true;
    const box1 = dispatch(box, { type: 'ackRoundEnd' }).state;
    assert.ok(!box1.boxOffer.includes('demon'), 'la 1.ª caja no ofrece el equipado');
    const box2 = dispatch(box1, { type: 'pickItem', index: 0 }).state;
    const index = box2.boxOffer.indexOf('demon');
    if (index < 0) continue;
    found = true;
    const { state } = dispatch(box2, { type: 'pickItem', index });
    assert.equal(state.item, 'demon');
    assert.equal(state.phase, 'playerTurn');
    assert.ok(canUseItem(state), 'el demonio recién obtenido se puede usar');
    const r = useItem(state);
    assert.deepEqual(ofType(r.events, 'itemUsed'), [{ type: 'itemUsed', item: 'demon' }]);
  }
  assert.ok(found, 'ninguna semilla volvió a ofrecer el demonio');
});

// ---- Imán (D21) ----

test('objetos: el imán invierte n↔p en la mano y no toca las ocultas, el resto de fichas, el extremo ni los puntos (D21, §4.5)', () => {
  const state = setup({
    item: 'magnetic', hand: ['01n', '02p', '05n', '12', '03f', '34t', '00e'], hidden: ['04p', '03n'], openEnd: 3,
  });
  const magnets = state.hand.filter((p) => p.kind === 'n' || p.kind === 'p').map((p) => p.uid);
  const { state: next, events } = useItem(state);
  assert.deepEqual(next.hand.map((p) => p.id), ['01p', '02n', '05p', '12', '03f', '34t', '00e']);
  assert.deepEqual(next.hand.map((p) => p.kind), ['p', 'n', 'p', 'normal', 'f', 't', 'e']);
  assert.deepEqual(next.hand.map((p) => p.uid), state.hand.map((p) => p.uid));
  assert.deepEqual(next.hidden, state.hidden, 'las ocultas no cambian');
  assert.equal(next.openEnd, 3);
  assert.deepEqual(next.score, { player: 0, rat: 0 });
  assert.deepEqual(ofType(events, 'itemUsed'), [{ type: 'itemUsed', item: 'magnetic' }]);
  assert.deepEqual(ofType(events, 'piecesTransformed'), [
    { type: 'piecesTransformed', uids: magnets, cause: 'magnetic' },
  ]);
});

test('objetos: tras el imán cambia sobre qué paridad encaja cada imán (D21, §4.5)', () => {
  const state = setup({ item: 'magnetic', hand: ['01n', '02p', '66'], openEnd: 3 });
  const n01 = uidOf(state, '01n');
  const p02 = uidOf(state, '02p');
  const flipped = useItem(state).state;
  // Sobre 3 (impar): la antigua 01n (ahora p) ya no encaja; la antigua 02p (ahora n) sí.
  expectInvalid(flipped, { type: 'playPiece', uid: n01 }, 'doesNotFit');
  const r1 = playUid(flipped, p02);
  assert.equal(r1.state.openEnd, 2, 'deja abierta su X');
  assert.equal(r1.state.score.player, 2);
  // Sobre 2 (par): la 01p encaja y deja 1.
  const r2 = playUid(r1.state, n01);
  assert.equal(r2.state.openEnd, 1);
  assert.equal(r2.state.score.player, 3);
});

test('objetos: las fichas robadas después del imán conservan su polaridad (§4.5)', () => {
  const used = useItem(setup({ item: 'magnetic', hand: ['01n', '12'], hidden: ['04p'], openEnd: 3 })).state;
  const { state } = dispatch(used, { type: 'drawPiece' });
  const drawn = state.hand[state.hand.length - 1];
  assert.equal(drawn.id, '04p');
  assert.equal(drawn.kind, 'p');
});

test('objetos: el imán se usa una vez por mano y se recarga en la mano siguiente (D21)', () => {
  const used = useItem(setup({ item: 'magnetic', hand: ['01n', '12'], openEnd: 3 })).state;
  assert.ok(!canUseItem(used));
  expectInvalid(used, { type: 'useItem' }, 'itemUsed');
  closeHand(used);
  const next = dispatch(used, { type: 'ackRoundEnd' }).state;
  assert.equal(next.phase, 'playerTurn');
  assert.ok(canUseItem(next), 'vuelve a estar disponible');
  const r = useItem(next);
  assert.deepEqual(ofType(r.events, 'itemUsed'), [{ type: 'itemUsed', item: 'magnetic' }]);
});

// ---- useItem inválido ----

test('objetos: useItem sin objeto equipado es inválido (noItem)', () => {
  const state = setup({ item: null, hand: ['12'] });
  assert.ok(!canUseItem(state));
  expectInvalid(state, { type: 'useItem' }, 'noItem');
});

test('objetos: useItem con un objeto pasivo es inválido (passiveItem)', () => {
  for (const item of RULE_PASSIVE) {
    const state = setup({ item, hand: ['12', '45'] });
    assert.ok(!canUseItem(state), `${item}: validActions no ofrece useItem`);
    expectInvalid(state, { type: 'useItem' }, 'passiveItem');
  }
});

test('objetos: useItem fuera del turno del jugador es inválido (wrongPhase) aunque el objeto tenga usos (D10)', () => {
  const fresh = createGame({ seed: 1 });
  fresh.item = 'blank';
  assert.equal(fresh.phase, 'new');

  const roundEnd = setup({ item: 'blank', hand: ['12'] });
  closeHand(roundEnd);
  assert.equal(roundEnd.phase, 'roundEnd');

  const box = openedBox({ seed: 2, item: 'blank' }).state;
  assert.equal(box.phase, 'box');

  const lost = setup({ item: 'magnetic', hand: ['12'] });
  lost.cash = 1;
  closeHand(lost, { player: 0, rat: 10, bell: true });
  assert.equal(lost.phase, 'lost');

  const won = setup({ item: 'demon', hand: ['12'] });
  won.bet = won.config.initialBet;
  won.cash = won.bet * won.config.betMultiplier ** (won.config.betsToWin - 1);
  closeHand(won);
  assert.equal(won.phase, 'won');

  for (const state of [fresh, roundEnd, box, lost, won]) {
    assert.ok(!canUseItem(state), `${state.phase}: validActions no ofrece useItem`);
    expectInvalid(state, { type: 'useItem' }, 'wrongPhase');
  }
});
