// Tests del turno de la rata (game/rat.js), ejercitado a través de la acción `pass`.
// Los valores esperados salen de las reglas, no del código:
// - docs/reglas/ia.md §2 (campana), §3.1 (tablas de cuántas fichas juega), §4.2 (cómo
//   coloca cada ficha), §4.3 (fórmulas) y §5 (qué no toca);
// - docs/reglas/decisiones.md: D5 (el récord solo se guarda al cerrar mano), D10 (pass solo
//   en playerTurn; inválida = mismo estado), D11 (turno entero dentro de pass) y D13
//   (el comodín lo consume la siguiente ficha del jugador);
// - docs/arquitectura-modelo.md: forma de `board`, eventos y orden del RNG en ratTurn
//   (una tirada 0..99 para el número de fichas y luego una 1..6 por ficha).

import { test, assert } from './harness.js';
import { newGame, dispatch } from '../engine.js';
import { createGame } from '../state.js';
import { randInt } from '../rng.js';
import { NORMAL_IDS } from '../pieces.js';
import { DEFAULT_CONFIG } from '../config.js';
import { ratPieceCount } from '../rat.js';

// ---- Tablas de las reglas (ia.md §3.1), escritas a mano como tramos [desde, hasta, fichas] ----

const RULE_TABLE = [[0, 50, 1], [51, 70, 2], [71, 80, 3], [81, 90, 4], [91, 99, 5]];
const RULE_TABLE_LUCK = [[0, 70, 1], [71, 80, 2], [81, 90, 3], [91, 95, 4], [96, 99, 5]];

// Probabilidades de 1..5 fichas según las reglas.
const RULE_PROBS = [0.51, 0.20, 0.10, 0.10, 0.09];
const RULE_PROBS_LUCK = [0.71, 0.10, 0.10, 0.05, 0.04];

// Medias de fichas por turno según las reglas (ia.md §3.1).
const RULE_MEAN = 2.06;
const RULE_MEAN_LUCK = 1.61;

function ruleCount(roll, luck) {
  const table = luck ? RULE_TABLE_LUCK : RULE_TABLE;
  const row = table.find(([from, to]) => roll >= from && roll <= to);
  if (!row) throw new Error(`tirada fuera de 0..99: ${roll}`);
  return row[2];
}

// ---- Utilidades ----

let cachedBase = null;

// Estado de partida recién empezada (fase playerTurn). Se clona en cada uso.
function baseState() {
  if (!cachedBase) cachedBase = newGame({ seed: 12345 }).state;
  return cachedBase;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

// Copia del estado base con campos sobrescritos (rngState, item, openEnd, score...).
function prepared(overrides = {}) {
  const state = clone(baseState());
  Object.assign(state, clone(overrides));
  return state;
}

function ofType(events, type) {
  return events.filter((event) => event.type === type);
}

// Predicción del turno de la rata según las reglas, usando solo el PRNG compartido
// (orden documentado: tirada 0..99 y luego una tirada 1..6 por ficha).
function predictRatTurn(rngState, openEnd, luck) {
  const probe = { rngState };
  const roll = randInt(probe, 0, 99);
  const count = ruleCount(roll, luck);
  const pieces = [];
  const points = [];
  let face = openEnd;
  for (let i = 0; i < count; i++) {
    const exit = randInt(probe, 1, 6);
    const lo = Math.min(face, exit);
    const hi = Math.max(face, exit);
    pieces.push({ id: `${lo}${hi}`, owner: 'rat', a: lo, b: hi, flipped: exit < face, x2: false });
    points.push(face); // se suma la cara de ENTRADA (ia.md §4.2.5)
    face = exit;
  }
  const total = points.reduce((sum, p) => sum + p, 0);
  return { roll, count, pieces, points, total, openEnd: face };
}

// Para cada tirada 0..99, un rngState cuya primera tirada randInt(0,99) da ese valor.
let rollStates = null;
function rngStateForRoll(roll) {
  if (!rollStates) {
    rollStates = new Map();
    for (let candidate = 1; candidate < 2000000 && rollStates.size < 100; candidate++) {
      const value = randInt({ rngState: candidate }, 0, 99);
      if (!rollStates.has(value)) rollStates.set(value, candidate);
    }
  }
  const found = rollStates.get(roll);
  if (found === undefined) throw new Error(`no se encontró rngState para la tirada ${roll}`);
  return found;
}

// rngState variado y reproducible para el muestreo.
function sampleRngState(i) {
  return Math.imul(i + 1, 0x9e3779b1) >>> 0;
}

function assertClose(actual, expected, tolerance, message) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${message}: ${actual.toFixed(4)} y se esperaba ${expected} ± ${tolerance}`,
  );
}

// Cara de entrada y de salida de una ficha de la rata en la mesa: si está volteada, la
// entrada es la cara mayor (b); si no, la menor (a). Ver ia.md §4.2.2.
function entryExit(piece) {
  return piece.flipped ? { entry: piece.b, exit: piece.a } : { entry: piece.a, exit: piece.b };
}

// Ejecuta pass y devuelve lo útil para los tests.
function doPass(state) {
  const before = state;
  const { state: after, events } = dispatch(state, { type: 'pass' });
  const ratPieces = after.board.slice(before.board.length);
  return { before, after, events, ratPieces, played: ofType(events, 'ratPiecePlayed') };
}

const SAMPLES = 4000;

// Juega SAMPLES turnos de la rata desde estados distintos y cuenta fichas y extremos.
function sampleTurns(item) {
  const counts = [0, 0, 0, 0, 0, 0];
  const openEnds = [0, 0, 0, 0, 0, 0, 0];
  let totalPieces = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const { after, played } = doPass(prepared({ rngState: sampleRngState(i), item }));
    const n = played.length;
    assert.ok(n >= 1 && n <= 5, `la rata debe jugar entre 1 y 5 fichas (jugó ${n})`);
    counts[n]++;
    openEnds[after.openEnd]++;
    totalPieces += n;
  }
  return { counts, openEnds, mean: totalPieces / SAMPLES };
}

// ---- Tablas de cuántas fichas juega ----

test('rata: ratPieceCount con las tablas por defecto reproduce los tramos de ia.md §3.1 para toda tirada 0..99', () => {
  for (let roll = 0; roll <= 99; roll++) {
    assert.equal(ratPieceCount(roll, DEFAULT_CONFIG.ratCountTable), ruleCount(roll, false), `sin suerte, tirada ${roll}`);
    assert.equal(ratPieceCount(roll, DEFAULT_CONFIG.ratCountTableLuck), ruleCount(roll, true), `con suerte, tirada ${roll}`);
  }
});

test('rata: sin suerte, pass juega las fichas que marca la tabla en los bordes de cada tramo', () => {
  for (const roll of [0, 50, 51, 70, 71, 80, 81, 90, 91, 99]) {
    const state = prepared({ rngState: rngStateForRoll(roll), item: null });
    const { events, ratPieces, played } = doPass(state);
    const expected = ruleCount(roll, false);
    assert.equal(played.length, expected, `tirada ${roll}: eventos ratPiecePlayed`);
    assert.equal(ratPieces.length, expected, `tirada ${roll}: fichas añadidas a la mesa`);
    const end = ofType(events, 'ratTurnEnd');
    assert.equal(end.length, 1, `tirada ${roll}: un solo ratTurnEnd`);
    assert.equal(end[0].count, expected, `tirada ${roll}: ratTurnEnd.count`);
  }
});

test('rata: con la suerte equipada, pass juega las fichas que marca la tabla favorable en los bordes de cada tramo', () => {
  for (const roll of [0, 70, 71, 80, 81, 90, 91, 95, 96, 99]) {
    const state = prepared({ rngState: rngStateForRoll(roll), item: 'luck' });
    const { events, ratPieces, played } = doPass(state);
    const expected = ruleCount(roll, true);
    assert.equal(played.length, expected, `tirada ${roll}: eventos ratPiecePlayed`);
    assert.equal(ratPieces.length, expected, `tirada ${roll}: fichas añadidas a la mesa`);
    assert.equal(ofType(events, 'ratTurnEnd')[0].count, expected, `tirada ${roll}: ratTurnEnd.count`);
  }
});

test('rata: con cualquier objeto que no sea la suerte se usa la tabla normal', () => {
  // Tirada 60: 2 fichas sin suerte y 1 con suerte (ia.md §3.1). Ningún otro objeto influye.
  const rngState = rngStateForRoll(60);
  for (const item of [null, 'demon', 'coin', 'blank', 'lastBurn', 'mirror', 'magnetic']) {
    const { played } = doPass(prepared({ rngState, item }));
    assert.equal(played.length, 2, `objeto ${item}`);
  }
  assert.equal(doPass(prepared({ rngState, item: 'luck' })).played.length, 1, 'con suerte');
});

test('rata: distribución del número de fichas sin suerte (51/20/10/10/9 % ± 3 %) y media ≈ 2,06', () => {
  const { counts, mean } = sampleTurns(null);
  for (let n = 1; n <= 5; n++) {
    assertClose(counts[n] / SAMPLES, RULE_PROBS[n - 1], 0.03, `proporción de turnos con ${n} fichas`);
  }
  assertClose(mean, RULE_MEAN, 0.1, 'media de fichas por turno');
});

test('rata: distribución del número de fichas con suerte (71/10/10/5/4 % ± 3 %) y media ≈ 1,61', () => {
  const { counts, mean } = sampleTurns('luck');
  for (let n = 1; n <= 5; n++) {
    assertClose(counts[n] / SAMPLES, RULE_PROBS_LUCK[n - 1], 0.03, `proporción de turnos con ${n} fichas`);
  }
  assertClose(mean, RULE_MEAN_LUCK, 0.1, 'media de fichas por turno');
});

test('rata: tras su turno el extremo abierto es uniforme de 1 a 6 (ia.md §4.3, ± 3 %)', () => {
  const { openEnds } = sampleTurns(null);
  for (let face = 1; face <= 6; face++) {
    assertClose(openEnds[face] / SAMPLES, 1 / 6, 0.03, `proporción de extremo final ${face}`);
  }
});

test('rata: la suerte solo cambia cuántas fichas juega, no las fichas ni los puntos (ia.md bug 11)', () => {
  // Tirada 30: 1 ficha con y sin suerte, así que el resultado debe ser idéntico.
  const rngState = rngStateForRoll(30);
  const normal = doPass(prepared({ rngState, item: null }));
  const lucky = doPass(prepared({ rngState, item: 'luck' }));
  assert.deepEqual(lucky.ratPieces, normal.ratPieces, 'mismas fichas');
  assert.equal(lucky.after.score.rat, normal.after.score.rat, 'mismos puntos');
  assert.equal(lucky.after.openEnd, normal.after.openEnd, 'mismo extremo');
});

// ---- Cómo coloca cada ficha ----

test('rata: cada ficha suma la cara de ENTRADA y la última cara no puntúa (comparado con la predicción por reglas)', () => {
  for (let i = 0; i < 200; i++) {
    const rngState = sampleRngState(i);
    const openEnd = (i % 6) + 1;
    const state = prepared({ rngState, openEnd, item: null, score: { player: 7, rat: 13 } });
    const expected = predictRatTurn(rngState, openEnd, false);
    const { after, events, played } = doPass(state);
    assert.equal(after.score.rat, 13 + expected.total, `muestra ${i}: puntos de la rata`);
    assert.deepEqual(played.map((e) => e.points), expected.points, `muestra ${i}: puntos por ficha`);
    let running = 13;
    played.forEach((event, k) => {
      running += expected.points[k];
      assert.equal(event.ratScore, running, `muestra ${i}, ficha ${k}: ratScore acumulado`);
    });
    assert.equal(ofType(events, 'ratTurnEnd')[0].ratScore, 13 + expected.total, `muestra ${i}: ratTurnEnd.ratScore`);
  }
});

test('rata: el extremo abierto final es la segunda cara de la última ficha que juega', () => {
  for (let i = 0; i < 200; i++) {
    const rngState = sampleRngState(1000 + i);
    const openEnd = ((i * 5) % 6) + 1;
    const expected = predictRatTurn(rngState, openEnd, false);
    const { after, ratPieces } = doPass(prepared({ rngState, openEnd, item: null }));
    assert.equal(after.openEnd, expected.openEnd, `muestra ${i}: openEnd predicho`);
    assert.equal(after.openEnd, entryExit(ratPieces[ratPieces.length - 1]).exit, `muestra ${i}: salida de la última ficha`);
  }
});

test('rata: sus fichas se añaden al final de board con owner rat, id canónico, flipped = salida < entrada y sin x2', () => {
  for (let i = 0; i < 200; i++) {
    const rngState = sampleRngState(5000 + i);
    const openEnd = ((i * 7) % 6) + 1;
    const state = prepared({ rngState, openEnd, item: null });
    const expected = predictRatTurn(rngState, openEnd, false);
    const { after, ratPieces } = doPass(state);
    assert.deepEqual(after.board.slice(0, state.board.length), state.board, `muestra ${i}: la mesa previa no cambia`);
    assert.deepEqual(ratPieces, expected.pieces, `muestra ${i}: fichas de la rata`);
  }
});

test('rata: las fichas forman cadena (entrada = extremo previo), son normales y los eventos coinciden con la mesa', () => {
  // Comprobación estructural, independiente del orden del PRNG.
  for (let i = 0; i < 300; i++) {
    const state = prepared({ rngState: sampleRngState(9000 + i), item: i % 2 ? 'luck' : null });
    const { after, ratPieces, played } = doPass(state);
    assert.equal(played.length, ratPieces.length, `muestra ${i}: un evento por ficha`);
    let face = state.openEnd;
    ratPieces.forEach((piece, k) => {
      assert.equal(piece.owner, 'rat', `muestra ${i}, ficha ${k}: owner`);
      assert.ok(NORMAL_IDS.includes(piece.id), `muestra ${i}, ficha ${k}: id normal (${piece.id})`);
      assert.ok(piece.a <= piece.b, `muestra ${i}, ficha ${k}: a <= b`);
      assert.equal(piece.id, `${piece.a}${piece.b}`, `muestra ${i}, ficha ${k}: id = a b`);
      assert.equal(piece.x2, false, `muestra ${i}, ficha ${k}: la rata nunca juega x2`);
      const { entry, exit } = entryExit(piece);
      assert.equal(entry, face, `muestra ${i}, ficha ${k}: entra por el extremo abierto`);
      assert.ok(exit >= 1 && exit <= 6, `muestra ${i}, ficha ${k}: salida 1..6`);
      if (entry === exit) assert.equal(piece.flipped, false, `muestra ${i}, ficha ${k}: un doble no se voltea`);
      const event = played[k];
      assert.equal(event.id, piece.id, `muestra ${i}, ficha ${k}: evento.id`);
      assert.equal(event.flipped, piece.flipped, `muestra ${i}, ficha ${k}: evento.flipped`);
      assert.equal(event.points, entry, `muestra ${i}, ficha ${k}: evento.points = cara de entrada`);
      face = exit;
    });
    assert.equal(after.openEnd, face, `muestra ${i}: extremo final`);
  }
});

// ---- Efectos de pass sobre el resto del estado ----

test('rata: pass marca bellTouched y la partida sigue en playerTurn', () => {
  const state = prepared({ bellTouched: false });
  assert.equal(state.phase, 'playerTurn', 'el estado base debe estar en playerTurn');
  const { after } = doPass(state);
  assert.equal(after.bellTouched, true);
  assert.equal(after.phase, 'playerTurn');
  assert.equal(after.handClosed, false);
});

test('rata: pass no toca la mano, las ocultas, el dinero, el récord, la apuesta, los puntos del jugador ni los objetos', () => {
  const state = prepared({ item: 'blank', wild: true, score: { player: 9, rat: 0 } });
  const { after } = doPass(state);
  assert.deepEqual(after.hand, state.hand, 'mano');
  assert.deepEqual(after.hidden, state.hidden, 'ocultas');
  assert.equal(after.cash, state.cash, 'dinero (la rata no hace daño)');
  assert.equal(after.record, state.record, 'récord (D5: solo al cerrar mano)');
  assert.equal(after.bet, state.bet, 'apuesta');
  assert.equal(after.betsWon, state.betsWon, 'apuestas ganadas');
  assert.equal(after.handNumber, state.handNumber, 'número de mano');
  assert.equal(after.score.player, 9, 'puntos del jugador');
  assert.equal(after.item, 'blank', 'objeto equipado');
  assert.deepEqual(after.itemState, state.itemState, 'usos de objetos');
  assert.equal(after.wild, true, 'el comodín sigue activo (D13: lo consume la siguiente ficha del jugador)');
  assert.equal(after.nextUid, state.nextUid, 'la rata no crea instancias de ficha del jugador');
});

test('rata: orden de eventos de pass = bell, ratPiecePlayed × n y ratTurnEnd', () => {
  for (let i = 0; i < 50; i++) {
    const { events, played } = doPass(prepared({ rngState: sampleRngState(20000 + i) }));
    const types = events.map((event) => event.type);
    const expectedTypes = ['bell', ...played.map(() => 'ratPiecePlayed'), 'ratTurnEnd'];
    assert.deepEqual(types, expectedTypes, `muestra ${i}`);
  }
});

test('rata: se puede pasar varias veces seguidas y los puntos y fichas se acumulan', () => {
  const start = prepared({ rngState: sampleRngState(42), score: { player: 0, rat: 0 } });
  const first = doPass(start);
  const second = doPass(first.after);
  assert.equal(second.after.phase, 'playerTurn');
  assert.equal(second.after.bellTouched, true);
  assert.equal(
    second.after.board.length,
    start.board.length + first.played.length + second.played.length,
    'fichas en la mesa',
  );
  const pointsFirst = first.played.reduce((sum, e) => sum + e.points, 0);
  const pointsSecond = second.played.reduce((sum, e) => sum + e.points, 0);
  assert.equal(second.after.score.rat, pointsFirst + pointsSecond, 'puntos acumulados');
  // La primera ficha del segundo turno entra por donde dejó el extremo el primero.
  assert.equal(entryExit(second.ratPieces[0]).entry, first.after.openEnd, 'continuidad del extremo');
});

test('rata: pass no muta el estado de entrada y es determinista con el mismo estado', () => {
  const state = prepared({ rngState: sampleRngState(77) });
  const snapshot = clone(state);
  const a = dispatch(state, { type: 'pass' });
  const b = dispatch(state, { type: 'pass' });
  assert.deepEqual(state, snapshot, 'la entrada no cambia');
  assert.notEqual(a.state, state, 'devuelve un estado nuevo');
  assert.deepEqual(a.state, b.state, 'mismo estado resultante');
  assert.deepEqual(a.events, b.events, 'mismos eventos');
  assert.notEqual(a.state.rngState, state.rngState, 'el PRNG avanza');
});

test('rata: pass fuera de playerTurn es inválido, devuelve el mismo estado y no avanza el PRNG (D10)', () => {
  const fresh = createGame({ seed: 3 });
  const onNew = dispatch(fresh, { type: 'pass' });
  assert.equal(onNew.state, fresh, 'fase new: mismo objeto');
  assert.deepEqual(onNew.events, [{ type: 'invalid', reason: 'wrongPhase' }], 'fase new: evento');
  for (const phase of ['roundEnd', 'box', 'won', 'lost']) {
    const state = prepared({ phase });
    const snapshot = clone(state);
    const result = dispatch(state, { type: 'pass' });
    assert.equal(result.state, state, `fase ${phase}: mismo objeto`);
    assert.deepEqual(result.events, [{ type: 'invalid', reason: 'wrongPhase' }], `fase ${phase}: evento`);
    assert.deepEqual(state, snapshot, `fase ${phase}: sin cambios (tampoco en el PRNG)`);
  }
});
