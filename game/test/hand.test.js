// Tests de la mano del jugador (hand.js), siempre a través de dispatch.
// Los valores esperados salen de las reglas, no del código:
// - docs/reglas/decisiones.md: D1 (x2), D9 (mesa continua), D10 (acción inválida), D12
//   (la mano se cierra una vez), D13 (comodín), D14 (fuego), D15 (TNT), D16 (cerveza),
//   D17 (quema por índice, sin reordenar) y D18 (lastBurn);
// - docs/reglas/fichas.md: §0 (la mano termina al vaciar las visibles), §0.1 (reparto 7 + 3,
//   espejo), §4 (normal), §5.1 (transparente), §5.3-5.4 (imanes), §5.2, §5.5 y §5.6;
// - docs/reglas/objetos.md §4.3 (espejo) y §4.4 (lastBurn);
// - docs/arquitectura-modelo.md: forma del estado, eventos y acciones.
//
// Los escenarios se montan sobre una partida real (newGame) sustituyendo la mano, las
// ocultas y el extremo abierto: el estado es JSON puro, así que se puede preparar a mano.

import { test, assert } from './harness.js';
import { newGame, dispatch } from '../engine.js';
import { DEFAULT_CONFIG } from '../config.js';
import { makePiece, isPlainDouble } from '../pieces.js';
import { handBag, legalPlays } from '../hand.js';
import { endHand } from '../round.js';

// ---- Utilidades ----

// Ficha a partir de un id ('34') o de un objeto ({id: '34', x2: true}).
function piece(state, spec) {
  const { id, ...extra } = typeof spec === 'string' ? { id: spec } : spec;
  return makePiece(state, id, extra);
}

// Partida en el turno del jugador con la mano, las ocultas y el extremo indicados.
function setup({
  hand = [], hidden = [], openEnd = 3, item = null, wild = false, seed = 7, score = null,
} = {}) {
  const { state } = newGame({ seed });
  state.hand = hand.map((spec) => piece(state, spec));
  state.hidden = hidden.map((spec) => piece(state, spec));
  state.openEnd = openEnd;
  state.item = item;
  state.wild = wild;
  state.score = score ? { ...score } : { player: 0, rat: 0 };
  return state;
}

function uidOf(state, id) {
  const found = state.hand.find((p) => p.id === id);
  if (!found) throw new Error(`No hay ninguna ${id} en la mano`);
  return found.uid;
}

function play(state, id, side) {
  const action = { type: 'playPiece', uid: uidOf(state, id) };
  if (side !== undefined) action.side = side;
  return dispatch(state, action);
}

function ofType(events, type) {
  return events.filter((e) => e.type === type);
}

function uids(pieces) {
  return pieces.map((p) => p.uid);
}

function lastOnBoard(state) {
  return state.board[state.board.length - 1];
}

// Cara por la que entra y cara que deja abierta una ficha de la mesa.
function entryFace(placed) {
  return placed.flipped ? placed.b : placed.a;
}
function exitFace(placed) {
  return placed.flipped ? placed.a : placed.b;
}

// D10: una acción inválida devuelve el mismo objeto, sin tocarlo, y un solo evento `invalid`.
function expectInvalid(state, action, reason) {
  const before = JSON.stringify(state);
  const result = dispatch(state, action);
  assert.ok(result.state === state, 'una acción inválida devuelve el mismo objeto de estado');
  assert.deepEqual(result.events, [{ type: 'invalid', reason }]);
  assert.equal(JSON.stringify(state), before, 'una acción inválida no muta el estado');
}

function countBy(ids) {
  const counts = {};
  for (const id of ids) counts[id] = (counts[id] || 0) + 1;
  return counts;
}

const byNumber = (x, y) => x - y;

// Fuerza un reparto nuevo con el objeto indicado (fin de mano confirmado, sin cajas).
function dealWithItem(seed, item) {
  const { state } = newGame({ seed });
  state.phase = 'roundEnd';
  state.item = item;
  state.hand = [];
  state.hidden = [];
  state.pendingBoxes = 0;
  return dispatch(state, { type: 'ackRoundEnd' }).state;
}

// Activa el comodín con la ficha blanca (acción useItem).
function withWild(options) {
  const state = setup({ ...options, item: 'blank' });
  const { state: next } = dispatch(state, { type: 'useItem' });
  assert.equal(next.wild, true, 'la ficha blanca activa el comodín');
  return next;
}

// ---- Reparto (fichas.md §0.1, D1) ----

test('reparto: 7 fichas visibles y 3 ocultas, sacadas de la bolsa sin reemplazo', () => {
  const bagCounts = countBy(DEFAULT_CONFIG.bag);
  for (let seed = 1; seed <= 30; seed++) {
    const { state, events } = newGame({ seed });
    assert.equal(state.phase, 'playerTurn');
    assert.equal(state.hand.length, 7, 'visibles');
    assert.equal(state.hidden.length, 3, 'ocultas');
    const all = [...state.hand, ...state.hidden];
    assert.equal(new Set(uids(all)).size, 10, 'uids distintos');
    const dealtCounts = countBy(all.map((p) => p.id));
    for (const [id, n] of Object.entries(dealtCounts)) {
      assert.ok(bagCounts[id] !== undefined, `la ficha ${id} está en la bolsa`);
      assert.ok(n <= bagCounts[id], `la ficha ${id} no sale más veces de las que hay en la bolsa`);
    }
    const dealt = ofType(events, 'handDealt');
    assert.equal(dealt.length, 1);
    assert.deepEqual(dealt[0].uids, uids(state.hand));
    assert.equal(dealt[0].hiddenCount, 3);
  }
});

test('reparto: la misma semilla da exactamente la misma mano', () => {
  for (const seed of [1, 42, 'killdomino']) {
    const first = newGame({ seed }).state;
    const second = newGame({ seed }).state;
    assert.deepEqual(first.hand, second.hand, `visibles con semilla ${seed}`);
    assert.deepEqual(first.hidden, second.hidden, `ocultas con semilla ${seed}`);
  }
});

test('reparto: x2 solo en fichas normales y con una frecuencia cercana al 10 % (D1)', () => {
  let normals = 0;
  let doubled = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const { state } = newGame({ seed });
    for (const p of [...state.hand, ...state.hidden]) {
      assert.equal(typeof p.x2, 'boolean');
      if (p.kind !== 'normal') {
        assert.equal(p.x2, false, `la ficha especial ${p.id} no puede ser x2`);
      } else {
        normals += 1;
        if (p.x2) doubled += 1;
      }
    }
  }
  const rate = doubled / normals;
  assert.ok(rate > 0.05 && rate < 0.15, `frecuencia de x2 = ${rate}`);
});

test('reparto: con x2Chance = 0 ninguna ficha es x2 y con x2Chance = 1 lo son todas las normales', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const none = newGame({ seed, config: { x2Chance: 0 } }).state;
    assert.ok([...none.hand, ...none.hidden].every((p) => p.x2 === false));
    const all = newGame({ seed, config: { x2Chance: 1 } }).state;
    for (const p of [...all.hand, ...all.hidden]) {
      assert.equal(p.x2, p.kind === 'normal', `${p.id}: x2 solo si es normal`);
    }
  }
});

// ---- Espejo (objetos.md §4.3) ----

test('espejo: la bolsa pierde los 6 dobles normales y conserva TNT y cervezas', () => {
  const bag = handBag({ config: DEFAULT_CONFIG, item: 'mirror' });
  assert.equal(bag.length, 35);
  assert.ok(!bag.some((id) => isPlainDouble(id)), 'sin dobles normales');
  for (const id of ['11', '22', '33', '44', '55', '66']) assert.ok(!bag.includes(id), `sin ${id}`);
  assert.equal(bag.filter((id) => id === '00e').length, 1);
  assert.equal(bag.filter((id) => id === '00c').length, 2);
  assert.equal(handBag({ config: DEFAULT_CONFIG, item: null }).length, 41);
});

test('espejo: los repartos con el espejo equipado no traen dobles normales', () => {
  let specials = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const state = dealWithItem(seed, 'mirror');
    assert.equal(state.phase, 'playerTurn');
    assert.equal(state.hand.length, 7);
    assert.equal(state.hidden.length, 3);
    for (const p of [...state.hand, ...state.hidden]) {
      assert.ok(!isPlainDouble(p.id), `el espejo no debe repartir ${p.id}`);
      if (p.id === '00e' || p.id === '00c') specials += 1;
    }
  }
  assert.ok(specials > 0, 'TNT y cervezas siguen saliendo con el espejo');
});

test('sin espejo los dobles normales sí salen en el reparto', () => {
  let doubles = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const state = dealWithItem(seed, null);
    doubles += [...state.hand, ...state.hidden].filter((p) => isPlainDouble(p.id)).length;
  }
  assert.ok(doubles > 0);
});

// ---- Ficha normal (fichas.md §4) ----

test('normal: entra por la cara a, deja abierta la b sin voltear y puntúa la cara abierta', () => {
  const state = setup({ hand: ['34', '66'], openEnd: 3 });
  const target = uidOf(state, '34');
  const { state: next, events } = play(state, '34');
  assert.equal(next.openEnd, 4);
  assert.equal(next.score.player, 4);
  const played = ofType(events, 'piecePlayed');
  assert.deepEqual(played, [{
    type: 'piecePlayed', uid: target, id: '34', flipped: false, x2: false, points: 4, openEnd: 4,
  }]);
  assert.deepEqual(lastOnBoard(next), { id: '34', owner: 'player', a: 3, b: 4, flipped: false, x2: false });
  assert.equal(next.board.length, state.board.length + 1);
  assert.deepEqual(next.hand.map((p) => p.id), ['66']);
  assert.equal(next.phase, 'playerTurn', 'se pueden jugar varias fichas seguidas (fichas.md §0)');
});

test('normal: entra por la cara b, queda volteada y deja abierta la a', () => {
  const state = setup({ hand: ['34', '66'], openEnd: 4 });
  const { state: next, events } = play(state, '34');
  assert.equal(next.openEnd, 3);
  assert.equal(next.score.player, 3);
  assert.equal(ofType(events, 'piecePlayed')[0].flipped, true);
  assert.equal(ofType(events, 'piecePlayed')[0].points, 3);
  assert.equal(lastOnBoard(next).flipped, true);
  assert.equal(entryFace(lastOnBoard(next)), 4);
  assert.equal(exitFace(lastOnBoard(next)), 3);
});

test('normal doble: el extremo no cambia y puntúa esa cara', () => {
  const state = setup({ hand: ['33', '66'], openEnd: 3 });
  const { state: next, events } = play(state, '33');
  assert.equal(next.openEnd, 3);
  assert.equal(next.score.player, 3);
  assert.equal(ofType(events, 'piecePlayed')[0].points, 3);
});

test('normal: varias jugadas seguidas acumulan la cara abierta de cada una', () => {
  const state = setup({ hand: ['34', '45', '56', '11'], openEnd: 3 });
  const a = play(state, '34').state;
  const b = play(a, '45').state;
  const c = play(b, '56').state;
  assert.equal(c.openEnd, 6);
  assert.equal(c.score.player, 4 + 5 + 6);
  assert.deepEqual(c.board.slice(-3).map((p) => p.id), ['34', '45', '56']);
});

// ---- x2 (D1) ----

test('x2: la ficha puntúa el doble solo ella, sin duplicar el combo acumulado (D1)', () => {
  const state = setup({
    hand: [{ id: '34', x2: true }, '45', '66'], openEnd: 3, score: { player: 10, rat: 0 },
  });
  const first = play(state, '34');
  const played = ofType(first.events, 'piecePlayed')[0];
  assert.equal(played.x2, true);
  assert.equal(played.points, 8, '4 × 2');
  assert.equal(first.state.score.player, 18, '10 + 8, no (10 + 4) × 2');
  assert.equal(first.state.openEnd, 4, 'x2 no cambia la cara abierta');
  assert.equal(lastOnBoard(first.state).x2, true);

  const second = play(first.state, '45');
  assert.equal(ofType(second.events, 'piecePlayed')[0].points, 5, 'la siguiente ficha no se duplica');
  assert.equal(second.state.score.player, 23);
});

test('x2: también duplica cuando la ficha entra volteada', () => {
  const state = setup({ hand: [{ id: '34', x2: true }, '66'], openEnd: 4 });
  const { state: next } = play(state, '34');
  assert.equal(next.openEnd, 3);
  assert.equal(next.score.player, 6);
});

// ---- Transparente (fichas.md §5.1) ----

test('transparente: encaja por la cara a, el extremo no cambia y puntúa ese extremo', () => {
  const state = setup({ hand: ['34t', '66'], openEnd: 3 });
  const { state: next, events } = play(state, '34t');
  assert.equal(next.openEnd, 3);
  assert.equal(next.score.player, 3);
  assert.equal(ofType(events, 'piecePlayed')[0].flipped, false);
  assert.equal(ofType(events, 'piecePlayed')[0].openEnd, 3);
  assert.equal(lastOnBoard(next).id, '34t');
});

test('transparente: encaja por la cara b, queda volteada y el extremo no cambia', () => {
  const state = setup({ hand: ['34t', '66'], openEnd: 4 });
  const { state: next, events } = play(state, '34t');
  assert.equal(next.openEnd, 4);
  assert.equal(next.score.player, 4);
  assert.equal(ofType(events, 'piecePlayed')[0].flipped, true);
});

test('transparente: si ninguna cara coincide no encaja', () => {
  const state = setup({ hand: ['34t', '66'], openEnd: 5 });
  expectInvalid(state, { type: 'playPiece', uid: uidOf(state, '34t') }, 'doesNotFit');
});

// ---- Imanes (fichas.md §5.3 y §5.4) ----

test('imán n: solo encaja sobre impar y deja abierta su cara', () => {
  for (const openEnd of [1, 3, 5]) {
    const state = setup({ hand: ['03n', '66'], openEnd });
    const { state: next, events } = play(state, '03n');
    assert.equal(next.openEnd, 3, `sobre ${openEnd}`);
    assert.equal(next.score.player, 3);
    assert.equal(ofType(events, 'piecePlayed')[0].flipped, false, 'nunca va volteado');
  }
  for (const openEnd of [2, 4, 6]) {
    const state = setup({ hand: ['03n', '66'], openEnd });
    expectInvalid(state, { type: 'playPiece', uid: uidOf(state, '03n') }, 'doesNotFit');
  }
});

test('imán p: solo encaja sobre par y deja abierta su cara', () => {
  for (const openEnd of [2, 4, 6]) {
    const state = setup({ hand: ['04p', '11'], openEnd });
    const { state: next } = play(state, '04p');
    assert.equal(next.openEnd, 4, `sobre ${openEnd}`);
    assert.equal(next.score.player, 4);
  }
  for (const openEnd of [1, 3, 5]) {
    const state = setup({ hand: ['04p', '11'], openEnd });
    expectInvalid(state, { type: 'playPiece', uid: uidOf(state, '04p') }, 'doesNotFit');
  }
});

test('imán invertido por el objeto: 02n va sobre impar y deja par; 01p va sobre par y deja impar', () => {
  const n = setup({ hand: ['02n', '66'], openEnd: 5 });
  const afterN = play(n, '02n').state;
  assert.equal(afterN.openEnd, 2);
  assert.equal(afterN.score.player, 2);
  const nOnEven = setup({ hand: ['02n', '66'], openEnd: 4 });
  expectInvalid(nOnEven, { type: 'playPiece', uid: uidOf(nOnEven, '02n') }, 'doesNotFit');

  const p = setup({ hand: ['01p', '66'], openEnd: 4 });
  const afterP = play(p, '01p').state;
  assert.equal(afterP.openEnd, 1);
  assert.equal(afterP.score.player, 1);
  const pOnOdd = setup({ hand: ['01p', '66'], openEnd: 3 });
  expectInvalid(pOnOdd, { type: 'playPiece', uid: uidOf(pOnOdd, '01p') }, 'doesNotFit');
});

// ---- Fuego (D14, D17) ----

test('fuego: encaja siempre, deja su cara, puntúa +X y quema una ficha visible al azar que no puntúa', () => {
  for (let openEnd = 1; openEnd <= 6; openEnd++) {
    const state = setup({ hand: ['04f', '34', '56', '11'], hidden: ['22'], openEnd, seed: 40 + openEnd });
    const others = uids(state.hand.slice(1));
    const hiddenBefore = uids(state.hidden);
    const { state: next, events } = play(state, '04f');
    assert.equal(next.openEnd, 4);
    assert.equal(next.score.player, 4, 'solo puntúa el fuego');
    assert.equal(ofType(events, 'piecePlayed')[0].points, 4);
    const burned = ofType(events, 'pieceBurned');
    assert.equal(burned.length, 1);
    assert.equal(burned[0].cause, 'fire');
    assert.ok(others.includes(burned[0].uid), 'quema una ficha de la mano visible');
    // D17: la mano no se reordena.
    assert.deepEqual(uids(next.hand), others.filter((uid) => uid !== burned[0].uid));
    assert.deepEqual(uids(next.hidden), hiddenBefore, 'las ocultas no se tocan');
    assert.equal(next.phase, 'playerTurn');
  }
});

test('fuego como última ficha: puntúa igualmente y cierra la mano (D14)', () => {
  const state = setup({ hand: ['05f'], hidden: ['11', '22'], openEnd: 2 });
  const { state: next, events } = play(state, '05f');
  assert.equal(ofType(events, 'piecePlayed')[0].points, 5);
  assert.equal(ofType(events, 'pieceBurned').length, 0);
  const ended = ofType(events, 'handEnded');
  assert.equal(ended.length, 1);
  assert.equal(ended[0].diff, 5);
  assert.equal(next.phase, 'roundEnd');
});

test('fuego con una sola ficha más: la quema y la mano se cierra una sola vez (D12)', () => {
  const state = setup({ hand: ['02f', '66'], openEnd: 1 });
  const target = uidOf(state, '66');
  const { events } = play(state, '02f');
  const burned = ofType(events, 'pieceBurned');
  assert.equal(burned.length, 1);
  assert.equal(burned[0].uid, target);
  const ended = ofType(events, 'handEnded');
  assert.equal(ended.length, 1);
  assert.equal(ended[0].diff, 2, 'la quemada no puntúa');
});

// ---- TNT (D15) ----

test('TNT: quema floor(R/2) fichas al azar, no cambia el extremo y puntúa ese extremo', () => {
  const fillers = ['11', '12', '13', '14', '15', '16'];
  for (let r = 0; r <= fillers.length; r++) {
    const state = setup({ hand: ['00e', ...fillers.slice(0, r)], hidden: ['66'], openEnd: 3, seed: 100 + r });
    const others = uids(state.hand.slice(1));
    const { state: next, events } = play(state, '00e');
    const played = ofType(events, 'piecePlayed');
    assert.equal(played.length, 1);
    assert.equal(played[0].points, 3, `R = ${r}`);
    const burned = ofType(events, 'pieceBurned');
    assert.equal(burned.length, Math.floor(r / 2), `R = ${r}`);
    const burnedUids = burned.map((e) => e.uid);
    assert.equal(new Set(burnedUids).size, burnedUids.length, 'no quema dos veces la misma');
    for (const e of burned) {
      assert.equal(e.cause, 'tnt');
      assert.ok(others.includes(e.uid));
    }
    assert.equal(next.openEnd, 3, 'el extremo no cambia');
    if (r > 0) {
      assert.equal(next.score.player, 3, 'las quemadas no puntúan');
      assert.deepEqual(uids(next.hand), others.filter((uid) => !burnedUids.includes(uid)), 'D17');
      assert.equal(next.hand.length, Math.ceil(r / 2));
      assert.equal(next.hidden.length, 1, 'la TNT no toca las ocultas');
    } else {
      // La TNT era la última ficha: puntúa y cierra la mano.
      assert.equal(ofType(events, 'handEnded')[0].diff, 3);
    }
  }
});

test('TNT: desaparece de la mesa (D15)', () => {
  const state = setup({ hand: ['00e', '11', '22', '33'], openEnd: 5 });
  const boardBefore = JSON.stringify(state.board);
  const { state: next, events } = play(state, '00e');
  assert.equal(JSON.stringify(next.board), boardBefore, 'la mesa queda como estaba');
  assert.ok(!next.board.some((p) => p.id === '00e'));
  assert.equal(ofType(events, 'tntRemoved').length, 1);
});

// ---- Cerveza (D16) ----

test('cerveza: pone en la mesa la ficha cX (c = extremo anterior), deja X abierta y puntúa +X', () => {
  const seen = new Set();
  for (let i = 0; i < 60; i++) {
    const c = (i % 6) + 1;
    const state = setup({ hand: ['00c', '66'], openEnd: c, seed: 500 + i });
    const boardBefore = state.board.length;
    const { state: next, events } = play(state, '00c');
    const x = next.openEnd;
    assert.ok(Number.isInteger(x) && x >= 1 && x <= 6, `X = ${x}`);
    seen.add(x);
    assert.equal(next.score.player, x);
    assert.equal(ofType(events, 'piecePlayed')[0].points, x);
    assert.equal(next.board.length, boardBefore + 1, 'solo se añade la ficha cX');
    const placed = lastOnBoard(next);
    // La ficha cX se compara por caras (entrada c, salida X); el id puede ir en forma
    // canónica (cara menor primero) con `flipped`, como las demás fichas de la mesa.
    assert.equal(entryFace(placed), c, 'entra por el extremo anterior');
    assert.equal(exitFace(placed), x, 'deja abierta X');
    assert.deepEqual([placed.a, placed.b].sort(byNumber), [c, x].sort(byNumber), 'caras c y X');
    assert.ok(!next.board.some((p) => p.id === '00c'), 'la botella no va a la mesa');
    const bottle = ofType(events, 'bottlePiece');
    assert.equal(bottle.length, 1);
    assert.equal(bottle[0].openEnd, x);
    assert.equal(bottle[0].id, placed.id);
    assert.equal(bottle[0].flipped, placed.flipped, 'el evento lleva la orientación de la ficha cX');
  }
  assert.ok(seen.size >= 4, `X debe variar (salieron ${[...seen]})`);
});

// ---- Comodín (D13) ----

test('comodín: una normal que no encaja se juega y por defecto deja abierta la cara mayor', () => {
  const state = withWild({ hand: ['34', '66'], openEnd: 1 });
  const target = uidOf(state, '34');
  const { state: next, events } = play(state, '34');
  assert.equal(next.openEnd, 4);
  assert.equal(next.score.player, 4);
  assert.equal(ofType(events, 'piecePlayed')[0].flipped, false);
  assert.equal(next.wild, false, 'se consume');
  assert.deepEqual(ofType(events, 'wildUsed').map((e) => e.uid), [target]);
});

test('comodín con side: en una normal el jugador elige la cara que queda abierta', () => {
  const a = play(withWild({ hand: ['34', '66'], openEnd: 1 }), '34', 'a');
  assert.equal(a.state.openEnd, 3);
  assert.equal(a.state.score.player, 3);
  assert.equal(ofType(a.events, 'piecePlayed')[0].flipped, true, 'deja la a: entra por la b');
  assert.equal(a.state.wild, false);

  const b = play(withWild({ hand: ['34', '66'], openEnd: 1 }), '34', 'b');
  assert.equal(b.state.openEnd, 4);
  assert.equal(b.state.score.player, 4);
  assert.equal(ofType(b.events, 'piecePlayed')[0].flipped, false);
  assert.equal(b.state.wild, false);
});

test('comodín con side: en una transparente el jugador elige la cara que queda abierta', () => {
  const a = play(withWild({ hand: ['34t', '66'], openEnd: 1 }), '34t', 'a');
  assert.equal(a.state.openEnd, 3);
  assert.equal(a.state.score.player, 3);
  assert.equal(ofType(a.events, 'piecePlayed')[0].flipped, false, 'cara a abierta: sin voltear');

  const b = play(withWild({ hand: ['34t', '66'], openEnd: 1 }), '34t', 'b');
  assert.equal(b.state.openEnd, 4);
  assert.equal(ofType(b.events, 'piecePlayed')[0].flipped, true, 'cara b abierta: volteada');

  const byDefault = play(withWild({ hand: ['34t', '66'], openEnd: 1 }), '34t');
  assert.equal(byDefault.state.openEnd, 4, 'por defecto, la mayor');
  assert.equal(byDefault.state.wild, false);
});

test('comodín: lo consume la siguiente ficha sea del tipo que sea', () => {
  const cases = [
    { id: '55', openEnd: 1, expectedEnd: 5 },
    { id: '35', openEnd: 3, expectedEnd: 5 }, // ya encajaba sin comodín: también lo gasta
    { id: '34t', openEnd: 1, expectedEnd: 4 },
    { id: '03n', openEnd: 2, expectedEnd: 3 }, // imán n sobre par: encaja con comodín
    { id: '04p', openEnd: 3, expectedEnd: 4 }, // imán p sobre impar: encaja con comodín
    { id: '05f', openEnd: 1, expectedEnd: 5 },
    { id: '00e', openEnd: 1, expectedEnd: 1 },
    { id: '00c', openEnd: 1, expectedEnd: null },
  ];
  for (const { id, openEnd, expectedEnd } of cases) {
    const state = withWild({ hand: [id, '11', '22', '66'], openEnd });
    const { state: next, events } = play(state, id);
    assert.equal(ofType(events, 'invalid').length, 0, `${id} se puede jugar con comodín`);
    assert.equal(next.wild, false, `${id} consume el comodín`);
    assert.equal(ofType(events, 'wildUsed').length, 1, id);
    assert.equal(next.phase, 'playerTurn', id);
    if (expectedEnd !== null) assert.equal(next.openEnd, expectedEnd, id);

    // La ficha siguiente ya no tiene comodín: 11, 22 y 66 solo encajan por su cara.
    const nonFitting = ['11', '22', '66'].find((other) => (
      next.hand.some((p) => p.id === other) && !String(next.openEnd).includes(other[0])
    ));
    if (nonFitting) {
      expectInvalid(next, { type: 'playPiece', uid: uidOf(next, nonFitting) }, 'doesNotFit');
    }
  }
});

test('comodín: con un imán, side no cambia la cara que deja el imán', () => {
  const state = withWild({ hand: ['03n', '66'], openEnd: 2 });
  const result = play(state, '03n', 'a');
  // D13 solo define side para normales y transparentes: se acepta ignorarlo o rechazarlo,
  // pero nunca puede dejar abierta otra cara que no sea la del imán.
  const rejected = result.events.length === 1 && result.events[0].type === 'invalid';
  assert.ok(rejected || result.state.openEnd === 3, 'el imán 03n deja abierto el 3');
  if (!rejected) assert.equal(result.state.score.player, 3);
});

test('comodín: pasar (turno de la rata) no lo consume', () => {
  const state = withWild({ hand: ['34', '66'], openEnd: 1 });
  const { state: next } = dispatch(state, { type: 'pass' });
  assert.equal(next.phase, 'playerTurn');
  assert.equal(next.wild, true);
});

test('comodín: caduca al acabar la mano y no pasa a la mano siguiente (D13)', () => {
  // En el flujo normal toda ficha jugada lo gasta, así que se cierra la mano directamente
  // (round.js) con el comodín aún activo.
  const state = JSON.parse(JSON.stringify(withWild({ hand: ['34', '66'], openEnd: 1 })));
  state.hand = [];
  endHand(state, []);
  assert.equal(state.wild, false);
  assert.equal(state.phase, 'roundEnd');
  const { state: nextHand } = dispatch(state, { type: 'ackRoundEnd' });
  assert.equal(nextHand.phase, 'playerTurn');
  assert.equal(nextHand.wild, false, 'la mano nueva empieza sin comodín');
});

test('side sin comodín no permite colocar la ficha al revés', () => {
  const state = setup({ hand: ['34', '66'], openEnd: 3 });
  const result = play(state, '34', 'a');
  const rejected = result.events.length === 1 && result.events[0].type === 'invalid';
  assert.ok(rejected || result.state.openEnd === 4, 'sin comodín, 34 sobre 3 solo puede dejar el 4');
});

test('side con un valor que no es a ni b: acción inválida (badSide)', () => {
  const state = withWild({ hand: ['34', '66'], openEnd: 1 });
  expectInvalid(state, { type: 'playPiece', uid: uidOf(state, '34'), side: 'c' }, 'badSide');
});

// ---- Robar (partida.md §5.1, arquitectura: drawPiece) ----

test('robar: la primera oculta pasa al final de la mano y se acaba con noHidden', () => {
  let { state } = newGame({ seed: 3 });
  const hiddenUids = uids(state.hidden);
  for (let i = 0; i < 3; i++) {
    const handBefore = uids(state.hand);
    const result = dispatch(state, { type: 'drawPiece' });
    assert.deepEqual(result.events, [{ type: 'pieceDrawn', uid: hiddenUids[i] }]);
    assert.deepEqual(uids(result.state.hand), [...handBefore, hiddenUids[i]]);
    assert.deepEqual(uids(result.state.hidden), hiddenUids.slice(i + 1));
    assert.equal(result.state.phase, 'playerTurn');
    assert.equal(result.state.bellTouched, false, 'robar no toca la campana');
    assert.equal(result.state.openEnd, state.openEnd, 'robar no cambia el extremo');
    state = result.state;
  }
  expectInvalid(state, { type: 'drawPiece' }, 'noHidden');
});

test('robar: la ficha robada se puede jugar; las ocultas no se pueden jugar sin robarlas', () => {
  const state = setup({ hand: ['66'], hidden: ['34'], openEnd: 3 });
  expectInvalid(state, { type: 'playPiece', uid: state.hidden[0].uid }, 'noSuchPiece');
  const drawn = dispatch(state, { type: 'drawPiece' }).state;
  const { state: next } = play(drawn, '34');
  assert.equal(next.openEnd, 4);
  assert.equal(next.score.player, 4);
});

// ---- Fin de mano (fichas.md §0 y §7) ----

test('vaciar la mano visible cierra la mano aunque queden ocultas', () => {
  const state = setup({ hand: ['34'], hidden: ['11', '22'], openEnd: 3 });
  const { state: next, events } = play(state, '34');
  const ended = ofType(events, 'handEnded');
  assert.equal(ended.length, 1);
  assert.equal(ended[0].diff, 4);
  assert.equal(next.phase, 'roundEnd');
  assert.equal(next.hidden.length, 0, 'las ocultas que quedan se descartan');
  assert.equal(next.openEnd, 4, 'el extremo pasa a la mano siguiente (D9)');
});

// ---- lastBurn (D18) ----

test('lastBurn: con 1 ficha en mano y sin ocultas se quema sin puntuar y la mano termina', () => {
  const state = setup({ hand: ['34', '56'], hidden: [], openEnd: 3, item: 'lastBurn' });
  const target = uidOf(state, '56');
  const { state: next, events } = play(state, '34');
  assert.deepEqual(ofType(events, 'pieceBurned'), [{ type: 'pieceBurned', uid: target, cause: 'lastBurn' }]);
  const ended = ofType(events, 'handEnded');
  assert.equal(ended.length, 1);
  assert.equal(ended[0].diff, 4, 'la quemada no puntúa');
  assert.equal(next.phase, 'roundEnd');
});

test('lastBurn: no actúa mientras queden fichas por robar', () => {
  const state = setup({ hand: ['34', '45'], hidden: ['11'], openEnd: 3, item: 'lastBurn' });
  const first = play(state, '34');
  assert.equal(ofType(first.events, 'pieceBurned').length, 0);
  assert.equal(first.state.phase, 'playerTurn');
  assert.equal(first.state.hand.length, 1);

  const drawn = dispatch(first.state, { type: 'drawPiece' });
  assert.equal(ofType(drawn.events, 'pieceBurned').length, 0);
  assert.equal(drawn.state.hand.length, 2);
  assert.equal(drawn.state.hidden.length, 0);

  // Ahora sí: queda 1 ficha y nada por robar.
  const last = play(drawn.state, '45');
  const burned = ofType(last.events, 'pieceBurned');
  assert.equal(burned.length, 1);
  assert.equal(burned[0].cause, 'lastBurn');
  assert.equal(ofType(last.events, 'handEnded')[0].diff, 9, '4 + 5');
});

test('lastBurn: sin el objeto equipado la última ficha no se quema', () => {
  const state = setup({ hand: ['34', '56'], hidden: [], openEnd: 3 });
  const { state: next, events } = play(state, '34');
  assert.equal(ofType(events, 'pieceBurned').length, 0);
  assert.equal(next.phase, 'playerTurn');
  assert.deepEqual(next.hand.map((p) => p.id), ['56']);
});

test('lastBurn: una jugada inválida no lo dispara (D10)', () => {
  const state = setup({ hand: ['56'], hidden: [], openEnd: 3, item: 'lastBurn' });
  expectInvalid(state, { type: 'playPiece', uid: uidOf(state, '56') }, 'doesNotFit');
});

test('lastBurn: actúa una sola vez tras la quema del fuego o de la TNT', () => {
  const fire = setup({ hand: ['05f', '34', '56'], hidden: [], openEnd: 1, item: 'lastBurn' });
  const afterFire = play(fire, '05f');
  assert.deepEqual(ofType(afterFire.events, 'pieceBurned').map((e) => e.cause), ['fire', 'lastBurn']);
  assert.equal(ofType(afterFire.events, 'handEnded').length, 1);
  assert.equal(ofType(afterFire.events, 'handEnded')[0].diff, 5);

  const tnt = setup({ hand: ['00e', '34', '56'], hidden: [], openEnd: 2, item: 'lastBurn' });
  const afterTnt = play(tnt, '00e');
  assert.deepEqual(ofType(afterTnt.events, 'pieceBurned').map((e) => e.cause), ['tnt', 'lastBurn']);
  assert.equal(ofType(afterTnt.events, 'handEnded').length, 1);
  assert.equal(ofType(afterTnt.events, 'handEnded')[0].diff, 2);
});

// ---- Jugadas legales ----

test('jugadas legales: solo las fichas de la mano que encajan, con los puntos de la cara abierta', () => {
  const state = setup({
    hand: ['34', '56', '03n', '04p', '05f', '00e', '00c', '12t'], hidden: ['11'], openEnd: 3,
  });
  const plays = legalPlays(state);
  const expected = ['34', '03n', '05f', '00e', '00c'].map((id) => uidOf(state, id)).sort(byNumber);
  assert.deepEqual([...new Set(plays.map((p) => p.uid))].sort(byNumber), expected);
  const pointsOf = (id) => plays.find((p) => p.uid === uidOf(state, id)).points;
  assert.equal(pointsOf('34'), 4);
  assert.equal(pointsOf('03n'), 3);
  assert.equal(pointsOf('05f'), 5);
  assert.equal(pointsOf('00e'), 3);
  // Cada jugada listada es válida en dispatch.
  for (const p of plays) {
    const action = { type: 'playPiece', uid: p.uid };
    if (p.side) action.side = p.side;
    assert.equal(ofType(dispatch(state, action).events, 'invalid').length, 0, `uid ${p.uid}`);
  }
});

test('jugadas legales: con comodín encajan todas las fichas de la mano', () => {
  const state = withWild({ hand: ['34', '56t', '03n', '04p', '00e'], openEnd: 2 });
  const listed = new Set(legalPlays(state).map((p) => p.uid));
  for (const p of state.hand) assert.ok(listed.has(p.uid), `${p.id} se puede jugar con comodín`);
});

// ---- Jugadas inválidas (D10) ----

test('jugada inválida: una ficha que no encaja no cambia el estado', () => {
  const state = setup({ hand: ['56', '12', '34'], openEnd: 3 });
  expectInvalid(state, { type: 'playPiece', uid: uidOf(state, '56') }, 'doesNotFit');
  expectInvalid(state, { type: 'playPiece', uid: uidOf(state, '12') }, 'doesNotFit');
});

test('jugada inválida: una ficha que no está en la mano no cambia el estado', () => {
  const state = setup({ hand: ['34'], openEnd: 3 });
  expectInvalid(state, { type: 'playPiece', uid: 9999 }, 'noSuchPiece');
  expectInvalid(state, { type: 'playPiece' }, 'noSuchPiece');
});

test('jugada inválida: jugar o robar fuera del turno del jugador no cambia el estado', () => {
  const state = setup({ hand: ['34', '66'], hidden: ['11'], openEnd: 3 });
  state.phase = 'roundEnd';
  expectInvalid(state, { type: 'playPiece', uid: uidOf(state, '34') }, 'wrongPhase');
  expectInvalid(state, { type: 'drawPiece' }, 'wrongPhase');
});

test('jugada válida: devuelve un estado nuevo y no muta el de entrada', () => {
  const state = setup({ hand: ['04f', '34', '56'], openEnd: 3 });
  const before = JSON.stringify(state);
  const { state: next } = play(state, '04f');
  assert.ok(next !== state);
  assert.equal(JSON.stringify(state), before);
});
