// Tests de la API pública (engine.js e index.js): dispatch sin mutar la entrada, rechazo
// de acciones fuera de fase, determinismo, partida nueva, validActions y estado JSON puro.
// Los valores esperados salen de docs/arquitectura-modelo.md (contrato), de
// docs/reglas/decisiones.md (D1, D2, D6, D10, D13, D19-D23) y de docs/reglas/partida.md
// (§2, §3, §5, §6) y fichas.md (§0, §5), no del código.
//
// Los escenarios se montan sobre partidas reales (newGame) retocando el estado a mano:
// el estado es JSON puro, así que se puede preparar sin pasar por las acciones.

import { test, assert } from './harness.js';
import * as api from '../index.js';
import { newGame, dispatch, validActions, legalPlays, DEFAULT_CONFIG } from '../index.js';
import * as engine from '../engine.js';
import { legalPlays as handLegalPlays } from '../hand.js';
import { DEFAULT_CONFIG as CONFIG_MODULE_DEFAULT } from '../config.js';
import { createGame } from '../state.js';
import { makePiece } from '../pieces.js';

// ---- Utilidades ----

// Fases del contrato una vez empezada la partida.
const PHASES = ['playerTurn', 'roundEnd', 'box', 'won', 'lost'];

// Acciones del turno del jugador (D10).
const PLAYER_ACTION_TYPES = ['playPiece', 'drawPiece', 'pass', 'useItem'];

// Las 21 fichas normales ('11'…'66', cara menor primero), construidas aquí y no importadas.
const NORMAL_IDS = (() => {
  const ids = [];
  for (let a = 1; a <= 6; a++) {
    for (let b = a; b <= 6; b++) ids.push(`${a}${b}`);
  }
  return ids;
})();

// Copia JSON profunda, para comparar el antes y el después.
function snapshot(value) {
  return JSON.parse(JSON.stringify(value));
}

function hasInvalid(events) {
  return events.some((e) => e.type === 'invalid');
}

// Regla de encaje según fichas.md §8 y D13 (con comodín, cualquier ficha encaja):
// normal y transparente por cara; imán n sobre impar y p sobre par; fuego, TNT y cerveza siempre.
function fitsByRules(piece, openEnd, wild) {
  switch (piece.kind) {
    case 'normal':
    case 't':
      return wild || piece.a === openEnd || piece.b === openEnd;
    case 'n':
      return wild || openEnd % 2 === 1;
    case 'p':
      return wild || openEnd % 2 === 0;
    case 'f':
    case 'e':
    case 'c':
      return true;
    default:
      throw new Error(`Tipo de ficha desconocido en el test: ${piece.kind}`);
  }
}

// ¿Se puede usar el objeto equipado según las reglas? Blanca una vez por mano (D19),
// imán una vez por mano (D21), demonio una vez por objeto (D20). Los pasivos no se usan.
function itemUsableByRules(state) {
  switch (state.item) {
    case 'blank': return !state.itemState.blankUsedThisHand;
    case 'magnetic': return !state.itemState.magneticUsedThisHand;
    case 'demon': return !state.itemState.demonUsed;
    default: return false;
  }
}

// Comprueba que una acción se rechaza como dice el contrato: mismo estado (el mismo
// objeto, sin cambios, ni siquiera en el PRNG) y un único evento `invalid` con motivo.
function assertRejected(state, action, label) {
  const before = snapshot(state);
  const result = dispatch(state, action);
  assert.ok(result.state === state, `${label}: debe devolver el mismo objeto de estado`);
  assert.deepEqual(state, before, `${label}: el estado de entrada ha cambiado`);
  assert.ok(Array.isArray(result.events), `${label}: events debe ser un array`);
  assert.equal(result.events.length, 1, `${label}: debe emitir un único evento`);
  assert.equal(result.events[0].type, 'invalid', `${label}: el evento debe ser invalid`);
  const reason = result.events[0].reason;
  assert.ok(typeof reason === 'string' && reason.length > 0, `${label}: invalid debe llevar un motivo`);
}

// Comprueba que una acción se acepta: estado nuevo y ningún evento `invalid`.
function assertAccepted(state, action, label) {
  const result = dispatch(state, action);
  assert.ok(!hasInvalid(result.events), `${label}: se rechazó ${JSON.stringify(result.events)}`);
  assert.ok(result.state !== state, `${label}: debe devolver un estado nuevo`);
  return result;
}

// Partida en el turno del jugador con una sola ficha en mano (el doble del extremo abierto,
// que encaja seguro) y sin ocultas: al jugarla se cierra la mano (partida.md §6).
// Puntos de la mano = cara abierta (1..6); mano limpia salvo `bell`.
function closingState({
  seed = 5, cash, nearBet = false, belowBet = false, bell = false, ratScore = 0, config = {}, item = null,
} = {}) {
  const { state } = newGame({ seed, config });
  const face = state.openEnd;
  const piece = makePiece(state, `${face}${face}`);
  state.hand = [piece];
  state.hidden = [];
  state.item = item;
  if (cash !== undefined) state.cash = cash;
  if (nearBet) state.cash = state.bet - 1;
  if (belowBet) state.cash = Math.max(1, state.bet - 20);
  state.score = { player: 0, rat: ratScore };
  state.bellTouched = bell;
  return { state, uid: piece.uid };
}

// Cierra la mano jugando la última ficha y devuelve {state, events}.
function closeHand(opts) {
  const { state, uid } = closingState(opts);
  return dispatch(state, { type: 'playPiece', uid });
}

// Fin de mano sin apuesta superada: la mano limpia da ceil(cara × 3 × 0,5) <= 9, y el
// dinero empieza 20 por debajo de la apuesta.
function roundEndState() {
  const { state } = closeHand({ seed: 5, belowBet: true });
  assert.equal(state.phase, 'roundEnd', 'preparación: la mano debería quedar en roundEnd');
  return state;
}

// Caja: el dinero queda justo por encima de la apuesta (D4: una caja por apuesta superada).
function boxState() {
  const { state: ended } = closeHand({ seed: 6, nearBet: true });
  assert.equal(ended.phase, 'roundEnd', 'preparación: tras superar la apuesta se espera roundEnd');
  assert.ok(ended.pendingBoxes > 0, 'preparación: debería haber una caja pendiente');
  const { state } = dispatch(ended, { type: 'ackRoundEnd' });
  assert.equal(state.phase, 'box', 'preparación: ackRoundEnd con caja pendiente debería abrir la caja');
  return state;
}

// Victoria: basta una apuesta superada.
function wonState() {
  const { state } = closeHand({ seed: 8, nearBet: true, config: { betsToWin: 1 } });
  assert.equal(state.phase, 'won', 'preparación: la partida debería estar ganada');
  return state;
}

// Derrota (D6): con campana y la rata muy por delante, el dinero cae a 0.
function lostState() {
  const { state } = closeHand({ seed: 9, cash: 1, bell: true, ratScore: 100 });
  assert.equal(state.phase, 'lost', 'preparación: la partida debería estar perdida');
  return state;
}

// Copia del estado en la que todas las acciones serían posibles salvo por la fase:
// fuego en mano (encaja siempre), una oculta, ficha blanca sin usar y una oferta de caja.
// Así, si una acción se rechaza, solo puede ser por la fase.
function armed(state) {
  const copy = snapshot(state);
  const fire = makePiece(copy, '01f');
  copy.hand = [fire, ...copy.hand];
  copy.hidden = [makePiece(copy, '12'), ...copy.hidden];
  copy.item = 'blank';
  copy.itemState = { blankUsedThisHand: false, magneticUsedThisHand: false, demonUsed: false };
  if (!copy.boxOffer) copy.boxOffer = ['luck', 'coin', 'mirror'];
  return { state: copy, fireUid: fire.uid };
}

// Todas las acciones del contrato.
function allActions(uid) {
  return [
    { type: 'start' },
    { type: 'playPiece', uid },
    { type: 'drawPiece' },
    { type: 'pass' },
    { type: 'useItem' },
    { type: 'ackRoundEnd' },
    { type: 'pickItem', index: 0 },
  ];
}

// Comprueba que en `state` solo se aceptan las acciones de `allowed` (D10).
function checkPhaseGate(state, allowed, label) {
  const { state: ready, fireUid } = armed(state);
  for (const action of allActions(fireUid)) {
    if (allowed.includes(action.type)) {
      assertAccepted(ready, action, `${label}, ${action.type}`);
    } else {
      assertRejected(ready, action, `${label}, ${action.type} fuera de fase`);
    }
  }
}

// Recorrido determinista de una partida: en cada paso elige una de validActions según el
// número de paso (prefiere jugar ficha dos de cada tres veces para que las manos avancen).
function chooseAction(actions, step, seed) {
  const plays = actions.filter((a) => a.type === 'playPiece');
  const pool = plays.length > 0 && step % 3 !== 0 ? plays : actions;
  return pool[(step * 7 + seed) % pool.length];
}

// Devuelve la traza [{action, state, events}], empezando por newGame (action = null).
function walk(seed, steps) {
  let { state, events } = newGame({ seed });
  const trace = [{ action: null, state, events }];
  for (let step = 0; step < steps; step++) {
    const actions = validActions(state);
    if (actions.length === 0) break;
    const action = chooseAction(actions, step, seed);
    ({ state, events } = dispatch(state, action));
    trace.push({ action, state, events });
  }
  return trace;
}

// Recorre recursivamente el valor y falla si algo no es JSON puro: solo null, booleanos,
// cadenas, números finitos, arrays normales y objetos planos (sin undefined ni clases).
function assertPlainJson(value, path) {
  if (value === null) return;
  const type = typeof value;
  if (type === 'string' || type === 'boolean') return;
  if (type === 'number') {
    assert.ok(Number.isFinite(value), `${path} no es un número finito (${value})`);
    return;
  }
  if (Array.isArray(value)) {
    assert.ok(Object.getPrototypeOf(value) === Array.prototype, `${path} no es un array normal`);
    for (let i = 0; i < value.length; i++) {
      assert.ok(i in value, `${path} tiene un hueco en la posición ${i}`);
      assertPlainJson(value[i], `${path}[${i}]`);
    }
    return;
  }
  assert.ok(type === 'object', `${path} es de tipo ${type}, que no es JSON`);
  assert.ok(Object.getPrototypeOf(value) === Object.prototype, `${path} no es un objeto plano`);
  for (const key of Object.keys(value)) assertPlainJson(value[key], `${path}.${key}`);
}

function assertJsonState(state, label) {
  assertPlainJson(state, label);
  assert.deepEqual(JSON.parse(JSON.stringify(state)), state, `${label}: el roundtrip JSON cambia el estado`);
}

// Comprueba que validActions es coherente con las reglas y con dispatch en `state`.
function checkValidActions(state, label) {
  const actions = validActions(state);

  // Toda acción ofrecida se acepta.
  for (const action of actions) {
    const { events } = dispatch(state, action);
    assert.ok(!hasInvalid(events), `${label}: validActions ofrece ${JSON.stringify(action)} y dispatch la rechaza`);
  }

  if (state.phase === 'roundEnd') {
    assert.deepEqual(actions, [{ type: 'ackRoundEnd' }], `${label}: en roundEnd solo se confirma`);
    return;
  }
  if (state.phase === 'box') {
    const expected = state.boxOffer.map((item, index) => ({ type: 'pickItem', index }));
    assert.deepEqual(actions, expected, `${label}: en la caja se elige uno de los objetos ofrecidos`);
    return;
  }
  if (state.phase === 'won' || state.phase === 'lost') {
    assert.deepEqual(actions, [], `${label}: la partida terminada no admite acciones`);
    return;
  }

  assert.equal(state.phase, 'playerTurn', `${label}: fase inesperada`);
  const types = actions.map((a) => a.type);
  assert.ok(types.every((t) => PLAYER_ACTION_TYPES.includes(t)), `${label}: acción ajena al turno: ${types}`);

  // Sin pase forzado: la campana siempre está disponible (fichas.md §0, partida.md §5).
  assert.equal(types.filter((t) => t === 'pass').length, 1, `${label}: debe ofrecer pasar una vez`);
  // Robar solo si quedan ocultas.
  assert.equal(types.includes('drawPiece'), state.hidden.length > 0, `${label}: drawPiece y ocultas`);
  // Usar objeto solo si es activo y le quedan usos.
  assert.equal(types.includes('useItem'), itemUsableByRules(state), `${label}: useItem con ${state.item}`);

  // Jugadas: exactamente las fichas de la mano que encajan según las reglas.
  const plays = actions.filter((a) => a.type === 'playPiece');
  const offered = new Set(plays.map((a) => a.uid));
  for (const uid of offered) {
    assert.ok(state.hand.some((p) => p.uid === uid), `${label}: se ofrece el uid ${uid}, que no está en la mano`);
  }
  for (const piece of state.hand) {
    const fits = fitsByRules(piece, state.openEnd, state.wild);
    assert.equal(
      offered.has(piece.uid), fits,
      `${label}: ficha ${piece.id} (uid ${piece.uid}) con extremo ${state.openEnd} y comodín ${state.wild}`,
    );
    if (!fits) assertRejected(state, { type: 'playPiece', uid: piece.uid }, `${label}: ${piece.id} no encaja`);
  }

  // Las jugadas de validActions son las mismas que las de legalPlays.
  const key = (p) => `${p.uid}:${p.side || ''}`;
  assert.deepEqual(
    plays.map(key).sort(), legalPlays(state).map(key).sort(),
    `${label}: validActions y legalPlays no coinciden`,
  );
}

// Invariantes del estado tras cualquier acción válida.
function checkInvariants(state, label) {
  assert.ok(PHASES.includes(state.phase), `${label}: fase ${state.phase} fuera del contrato`);
  // D2: el dinero es entero y, tras el recorte, nunca negativo.
  assert.ok(Number.isInteger(state.cash) && state.cash >= 0, `${label}: dinero ${state.cash}`);
  // El extremo abierto es siempre una cara de 1 a 6.
  assert.ok(Number.isInteger(state.openEnd) && state.openEnd >= 1 && state.openEnd <= 6,
    `${label}: extremo ${state.openEnd}`);
  assert.ok(state.hidden.length <= state.config.hiddenSize, `${label}: demasiadas ocultas`);
  const uids = [...state.hand, ...state.hidden].map((p) => p.uid);
  assert.equal(new Set(uids).size, uids.length, `${label}: uids repetidos en la mano`);
  if (state.phase === 'playerTurn') {
    // La mano termina en cuanto el jugador se queda sin fichas visibles (partida.md §6).
    assert.ok(state.hand.length > 0, `${label}: turno del jugador con la mano vacía`);
  } else {
    // Fuera del turno la mano está cerrada y las ocultas sin robar se descartan.
    assert.equal(state.hand.length, 0, `${label}: mano no vacía en ${state.phase}`);
    assert.equal(state.hidden.length, 0, `${label}: ocultas no descartadas en ${state.phase}`);
  }
  // D6: se pierde con dinero <= 0, recortado a 0.
  if (state.phase === 'lost') assert.equal(state.cash, 0, `${label}: derrota con dinero ${state.cash}`);
  if (state.phase === 'won') {
    assert.ok(state.betsWon >= state.config.betsToWin, `${label}: victoria sin las apuestas necesarias`);
  }
}

const WALK_SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const WALK_STEPS = 120;

// ---- index.js y configuración ----

test('engine: index.js reexporta exactamente la API pública del contrato', () => {
  assert.ok(api.newGame === engine.newGame, 'newGame');
  assert.ok(api.dispatch === engine.dispatch, 'dispatch');
  assert.ok(api.validActions === engine.validActions, 'validActions');
  assert.ok(api.legalPlays === handLegalPlays, 'legalPlays');
  assert.ok(api.DEFAULT_CONFIG === CONFIG_MODULE_DEFAULT, 'DEFAULT_CONFIG');
  for (const name of ['newGame', 'dispatch', 'validActions', 'legalPlays']) {
    assert.equal(typeof api[name], 'function', `${name} debe ser una función`);
  }
});

test('engine: DEFAULT_CONFIG está congelada a fondo y no se puede mutar', () => {
  assert.ok(Object.isFrozen(DEFAULT_CONFIG), 'la config');
  for (const key of ['bag', 'ratCountTable', 'ratCountTableLuck', 'itemCatalog']) {
    assert.ok(Object.isFrozen(DEFAULT_CONFIG[key]), `la tabla ${key}`);
  }
  // Los módulos ES están en modo estricto: escribir en un objeto congelado lanza TypeError.
  assert.throws(() => { DEFAULT_CONFIG.handSize = 1; }, TypeError);
  assert.throws(() => { DEFAULT_CONFIG.bag.push('11'); }, TypeError);
});

test('engine: DEFAULT_CONFIG tiene los valores de las reglas (mano 7+3, ×3, D1, D7, D22, D23)', () => {
  assert.equal(DEFAULT_CONFIG.handSize, 7, 'fichas visibles');
  assert.equal(DEFAULT_CONFIG.hiddenSize, 3, 'fichas ocultas');
  assert.equal(DEFAULT_CONFIG.betCombo, 0.5, 'dinero por punto');
  assert.equal(DEFAULT_CONFIG.cleanHandMultiplier, 3, 'bonus de mano limpia');
  assert.equal(DEFAULT_CONFIG.startingCash, 100, 'dinero inicial (partida.md §3.3)');
  assert.equal(DEFAULT_CONFIG.x2Chance, 0.1, 'D1');
  assert.equal(DEFAULT_CONFIG.coinRate, 0.1, 'D7');
  assert.equal(DEFAULT_CONFIG.itemsOffered, 3, 'D22');
  assert.ok(!DEFAULT_CONFIG.itemCatalog.includes('tedTalk'), 'D23: tedTalk fuera del catálogo');
  assert.deepEqual(
    [...DEFAULT_CONFIG.itemCatalog].sort(),
    ['blank', 'coin', 'demon', 'lastBurn', 'luck', 'magnetic', 'mirror'],
    'catálogo de objetos',
  );
});

// ---- newGame ----

test('engine: newGame equivale a createGame seguido de dispatch start', () => {
  for (const opts of [{ seed: 1 }, { seed: 77, record: 300 }, { seed: 123456, config: { handSize: 5 } }]) {
    const direct = newGame(opts);
    const manual = dispatch(createGame(opts), { type: 'start' });
    assert.deepEqual(direct, manual, `opciones ${JSON.stringify(opts)}`);
  }
});

test('engine: newGame deja la partida en el turno del jugador con 7 visibles, 3 ocultas y extremo de 1 a 6', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { state, events } = newGame({ seed });
    assert.ok(!hasInvalid(events), `semilla ${seed}: start rechazado`);
    assert.equal(state.phase, 'playerTurn', `semilla ${seed}: fase`);
    assert.equal(state.hand.length, 7, `semilla ${seed}: visibles`);
    assert.equal(state.hidden.length, 3, `semilla ${seed}: ocultas`);
    assert.ok(Number.isInteger(state.openEnd), `semilla ${seed}: extremo no entero (${state.openEnd})`);
    assert.ok(state.openEnd >= 1 && state.openEnd <= 6, `semilla ${seed}: extremo ${state.openEnd}`);
  }
});

test('engine: la ficha inicial es una de las 21 normales y el extremo abierto es su segunda cara', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const { state } = newGame({ seed });
    assert.equal(state.board.length, 1, `semilla ${seed}: la mesa empieza con una sola ficha`);
    const start = state.board[0];
    assert.equal(start.owner, 'start', `semilla ${seed}: dueño de la ficha inicial`);
    assert.ok(NORMAL_IDS.includes(start.id), `semilla ${seed}: ${start.id} no es normal`);
    assert.equal(start.a, Number(start.id[0]), `semilla ${seed}: cara a`);
    assert.equal(start.b, Number(start.id[1]), `semilla ${seed}: cara b`);
    // partida.md §3.2: el extremo abierto inicial es la segunda cara.
    assert.equal(state.openEnd, start.b, `semilla ${seed}: extremo de la ficha ${start.id}`);
    seen.add(start.id);
  }
  // Uniforme entre 21: con 60 partidas deberían salir bastantes distintas.
  assert.ok(seen.size >= 8, `solo salieron ${seen.size} fichas iniciales distintas`);
});

test('engine: newGame empieza con los valores iniciales de la partida', () => {
  const { state } = newGame({ seed: 3 });
  assert.deepEqual(state.config, snapshot(DEFAULT_CONFIG), 'copia de la config usada');
  assert.ok(state.config !== DEFAULT_CONFIG, 'la config del estado debe ser una copia');
  assert.equal(state.cash, DEFAULT_CONFIG.startingCash, 'dinero inicial');
  assert.equal(state.cash, 100, 'partida.md §3.3: playerHP = 100');
  assert.equal(state.bet, DEFAULT_CONFIG.initialBet, 'apuesta inicial (D3)');
  assert.equal(state.betsWon, 0, 'apuestas superadas');
  assert.equal(state.handNumber, 1, 'handNumber empieza en 1');
  assert.deepEqual(state.score, { player: 0, rat: 0 }, 'puntos');
  assert.equal(state.bellTouched, false, 'campana');
  assert.equal(state.handClosed, false, 'mano abierta');
  assert.equal(state.item, null, 'sin objeto');
  assert.deepEqual(
    state.itemState,
    { blankUsedThisHand: false, magneticUsedThisHand: false, demonUsed: false },
    'usos de objetos',
  );
  assert.equal(state.wild, false, 'sin comodín');
  assert.equal(state.pendingBoxes, 0, 'sin cajas');
  assert.equal(state.boxOffer, null, 'sin oferta');
  assert.equal(state.lastHandResult, null, 'sin resultado previo');
  assert.equal(state.record, 0, 'récord por defecto');
  assert.ok(Number.isInteger(state.rngState), 'rngState es un entero');
  assert.ok(Number.isInteger(state.nextUid), 'nextUid es un entero');
});

test('engine: el reparto inicial sale de la bolsa, sin uids repetidos y con x2 solo en normales (D1)', () => {
  const kinds = ['normal', 't', 'f', 'n', 'p', 'e', 'c'];
  for (let seed = 1; seed <= 40; seed++) {
    const { state } = newGame({ seed });
    const dealt = [...state.hand, ...state.hidden];
    const uids = dealt.map((p) => p.uid);
    assert.equal(new Set(uids).size, uids.length, `semilla ${seed}: uids repetidos`);
    // Reparto sin reemplazo: cada id aparece como mucho tantas veces como en la bolsa.
    const left = {};
    for (const id of state.config.bag) left[id] = (left[id] || 0) + 1;
    for (const piece of dealt) {
      assert.ok(Number.isInteger(piece.uid) && piece.uid > 0, `semilla ${seed}: uid ${piece.uid}`);
      assert.ok(kinds.includes(piece.kind), `semilla ${seed}: tipo ${piece.kind}`);
      assert.ok(typeof piece.id === 'string', `semilla ${seed}: id`);
      assert.equal(piece.a, Number(piece.id[0]), `semilla ${seed}: cara a de ${piece.id}`);
      assert.equal(piece.b, Number(piece.id[1]), `semilla ${seed}: cara b de ${piece.id}`);
      assert.equal(typeof piece.x2, 'boolean', `semilla ${seed}: x2 de ${piece.id}`);
      if (piece.x2) assert.equal(piece.kind, 'normal', `semilla ${seed}: x2 en ${piece.id}`);
      assert.ok(left[piece.id] > 0, `semilla ${seed}: ${piece.id} sobra respecto a la bolsa`);
      left[piece.id] -= 1;
    }
  }
});

test('engine: newGame emite la ficha inicial antes del reparto y ningún invalid', () => {
  const { events } = newGame({ seed: 12 });
  const types = events.map((e) => e.type);
  assert.equal(types.filter((t) => t === 'startPiece').length, 1, 'una ficha inicial');
  assert.equal(types.filter((t) => t === 'handDealt').length, 1, 'un reparto');
  assert.ok(types.indexOf('startPiece') < types.indexOf('handDealt'), `orden: ${types}`);
  assert.ok(!types.includes('invalid'), 'sin invalid');
});

test('engine: newGame respeta el récord previo y la config parcial', () => {
  const withRecord = newGame({ seed: 4, record: 500 }).state;
  assert.equal(withRecord.record, 500, 'récord previo');

  const custom = newGame({ seed: 4, config: { startingCash: 300, betsToWin: 5 } }).state;
  assert.equal(custom.cash, 300, 'dinero inicial configurado');
  assert.equal(custom.config.betsToWin, 5, 'apuestas para ganar configuradas');
  assert.equal(custom.config.handSize, DEFAULT_CONFIG.handSize, 'lo no configurado sale de DEFAULT_CONFIG');
  assert.equal(custom.hand.length, 7, 'la mano sigue siendo de 7');
  assert.equal(DEFAULT_CONFIG.startingCash, 100, 'DEFAULT_CONFIG no cambia');
});

// ---- dispatch no muta la entrada ----

// Casos de acciones válidas en todas las fases: [nombre, () => {state, action}].
const VALID_CASES = [
  ['start sobre una partida recién creada', () => ({ state: createGame({ seed: 2 }), action: { type: 'start' } })],
  ['jugar una ficha que encaja', () => {
    const { state } = newGame({ seed: 2 });
    const piece = makePiece(state, `${state.openEnd}${state.openEnd}`);
    state.hand.unshift(piece);
    return { state, action: { type: 'playPiece', uid: piece.uid } };
  }],
  ['jugar la última ficha (cierra la mano)', () => {
    const { state, uid } = closingState({ seed: 2, belowBet: true });
    return { state, action: { type: 'playPiece', uid } };
  }],
  ['robar', () => ({ state: newGame({ seed: 2 }).state, action: { type: 'drawPiece' } })],
  ['pasar (turno de la rata)', () => ({ state: newGame({ seed: 2 }).state, action: { type: 'pass' } })],
  ['usar la ficha blanca', () => {
    const { state } = newGame({ seed: 2 });
    state.item = 'blank';
    return { state, action: { type: 'useItem' } };
  }],
  ['usar el demonio', () => {
    const { state } = newGame({ seed: 2 });
    state.item = 'demon';
    return { state, action: { type: 'useItem' } };
  }],
  ['usar el imán', () => {
    const { state } = newGame({ seed: 2 });
    state.item = 'magnetic';
    state.hand.push(makePiece(state, '01n'), makePiece(state, '02p'));
    return { state, action: { type: 'useItem' } };
  }],
  ['confirmar el fin de mano sin caja', () => ({ state: roundEndState(), action: { type: 'ackRoundEnd' } })],
  ['confirmar el fin de mano con caja', () => {
    const { state } = closeHand({ seed: 6, nearBet: true });
    return { state, action: { type: 'ackRoundEnd' } };
  }],
  ['elegir objeto en la caja', () => ({ state: boxState(), action: { type: 'pickItem', index: 1 } })],
];

test('engine: dispatch no muta el estado de entrada en ninguna acción válida', () => {
  for (const [name, build] of VALID_CASES) {
    const { state, action } = build();
    const before = snapshot(state);
    assertAccepted(state, action, name);
    assert.deepEqual(state, before, `${name}: el estado de entrada ha cambiado`);
  }
});

test('engine: el estado devuelto no comparte referencias mutables con la entrada', () => {
  for (const [name, build] of VALID_CASES) {
    const { state, action } = build();
    const before = snapshot(state);
    const { state: next } = dispatch(state, action);
    // Se maltrata el estado devuelto: la entrada no debe enterarse.
    next.hand.push({ uid: -1, id: '11', kind: 'normal', a: 1, b: 1, x2: false });
    next.hidden.push({ uid: -2, id: '22', kind: 'normal', a: 2, b: 2, x2: false });
    if (next.hand[0]) next.hand[0].id = 'zz';
    next.board.push({ id: 'zz', owner: 'rat', a: 0, b: 0, flipped: false, x2: false });
    if (state.board[0] && next.board[0]) next.board[0].owner = 'zz';
    next.score.player += 1000;
    next.itemState.demonUsed = !next.itemState.demonUsed;
    assert.deepEqual(state, before, `${name}: mutar el resultado cambia la entrada`);
  }
});

test('engine: dispatch de la misma acción sobre el mismo estado da siempre el mismo resultado', () => {
  for (const [name, build] of VALID_CASES) {
    const { state, action } = build();
    assert.deepEqual(dispatch(state, action), dispatch(state, action), name);
  }
});

// ---- Acciones fuera de fase (D10) ----

test('engine: en una partida recién creada solo se acepta start', () => {
  checkPhaseGate(createGame({ seed: 3 }), ['start'], 'partida recién creada');
});

test('engine: en el turno del jugador se rechazan start, ackRoundEnd y pickItem', () => {
  checkPhaseGate(newGame({ seed: 3 }).state, PLAYER_ACTION_TYPES, 'playerTurn');
});

test('engine: en el fin de mano solo se acepta ackRoundEnd', () => {
  checkPhaseGate(roundEndState(), ['ackRoundEnd'], 'roundEnd');
});

test('engine: en la caja solo se acepta pickItem', () => {
  checkPhaseGate(boxState(), ['pickItem'], 'box');
});

test('engine: con la partida ganada no se acepta ninguna acción', () => {
  checkPhaseGate(wonState(), [], 'won');
});

test('engine: con la partida perdida no se acepta ninguna acción', () => {
  checkPhaseGate(lostState(), [], 'lost');
});

test('engine: start no se puede repetir en una partida ya empezada', () => {
  const { state } = newGame({ seed: 10 });
  assertRejected(state, { type: 'start' }, 'segundo start');
});

// ---- Acciones inválidas dentro de su fase ----

test('engine: acciones mal formadas o desconocidas devuelven el mismo estado y un único invalid', () => {
  const { state } = newGame({ seed: 4 });
  const bad = [null, undefined, 'pass', 42, {}, { type: 42 }, { type: 'fly' }, { type: 'toString' }];
  for (const action of bad) assertRejected(state, action, `acción ${String(JSON.stringify(action))}`);
});

test('engine: robar sin ocultas se rechaza sin cambiar el estado', () => {
  const { state } = newGame({ seed: 4 });
  state.hidden = [];
  assertRejected(state, { type: 'drawPiece' }, 'robar sin ocultas');
});

test('engine: jugar una ficha que no está en la mano se rechaza sin cambiar el estado', () => {
  const { state } = newGame({ seed: 4 });
  assertRejected(state, { type: 'playPiece', uid: 999999 }, 'uid inexistente');
  assertRejected(state, { type: 'playPiece' }, 'sin uid');
  const hiddenUid = state.hidden[0].uid;
  assertRejected(state, { type: 'playPiece', uid: hiddenUid }, 'uid de una ficha oculta');
});

test('engine: jugar una ficha que no encaja se rechaza sin cambiar el estado (normal e imán)', () => {
  for (let openEnd = 1; openEnd <= 6; openEnd++) {
    const { state } = newGame({ seed: 4 });
    state.openEnd = openEnd;
    state.wild = false;
    // Normal sin ninguna cara igual al extremo.
    const x = (openEnd % 6) + 1;
    const y = (x % 6) + 1;
    const normal = makePiece(state, `${Math.min(x, y)}${Math.max(x, y)}`);
    // Imán de la paridad contraria (fichas.md §5.3 y §5.4).
    const magnet = makePiece(state, openEnd % 2 === 1 ? '02p' : '01n');
    state.hand = [normal, magnet, makePiece(state, '01f')];
    assertRejected(state, { type: 'playPiece', uid: normal.uid }, `${normal.id} sobre ${openEnd}`);
    assertRejected(state, { type: 'playPiece', uid: magnet.uid }, `${magnet.id} sobre ${openEnd}`);
  }
});

test('engine: usar objeto sin objeto, con un pasivo o ya gastado se rechaza sin cambiar el estado', () => {
  const { state } = newGame({ seed: 4 });
  assertRejected(state, { type: 'useItem' }, 'sin objeto');
  for (const passive of ['luck', 'coin', 'mirror', 'lastBurn']) {
    state.item = passive;
    assertRejected(state, { type: 'useItem' }, `pasivo ${passive}`);
  }
  // D19: la ficha blanca, una vez por mano.
  state.item = 'blank';
  const afterBlank = assertAccepted(state, { type: 'useItem' }, 'primera blanca').state;
  assertRejected(afterBlank, { type: 'useItem' }, 'segunda blanca en la misma mano');
  // D20: el demonio, un uso por objeto.
  state.item = 'demon';
  const afterDemon = assertAccepted(state, { type: 'useItem' }, 'primer demonio').state;
  assertRejected(afterDemon, { type: 'useItem' }, 'segundo demonio');
  // D21: el imán, una vez por mano.
  state.item = 'magnetic';
  const afterMagnet = assertAccepted(state, { type: 'useItem' }, 'primer imán').state;
  assertRejected(afterMagnet, { type: 'useItem' }, 'segundo imán en la misma mano');
});

test('engine: elegir un índice fuera de la oferta de la caja se rechaza sin cambiar el estado', () => {
  const state = boxState();
  for (const index of [-1, state.boxOffer.length, 1.5, '0', null, undefined]) {
    assertRejected(state, { type: 'pickItem', index }, `índice ${String(index)}`);
  }
});

// ---- Determinismo ----

test('engine: misma semilla y mismas acciones dan los mismos estados y eventos', () => {
  for (const seed of [1, 42, 2024]) {
    const first = walk(seed, WALK_STEPS);
    const second = walk(seed, WALK_STEPS);
    assert.equal(second.length, first.length, `semilla ${seed}: longitud de la traza`);
    for (let i = 0; i < first.length; i++) {
      assert.deepEqual(second[i].action, first[i].action, `semilla ${seed}: acción del paso ${i}`);
      assert.deepEqual(second[i].state, first[i].state, `semilla ${seed}: estado del paso ${i}`);
      assert.deepEqual(second[i].events, first[i].events, `semilla ${seed}: eventos del paso ${i}`);
    }
  }
});

test('engine: el azar vive en el estado: pasar dos veces desde el mismo estado da la misma tirada', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const { state } = newGame({ seed });
    const first = dispatch(state, { type: 'pass' });
    const second = dispatch(state, { type: 'pass' });
    assert.deepEqual(second, first, `semilla ${seed}`);
    assert.notEqual(first.state.rngState, state.rngState, `semilla ${seed}: el PRNG debería avanzar`);
  }
});

test('engine: semillas distintas dan repartos distintos', () => {
  const deals = new Set();
  for (let seed = 1; seed <= 10; seed++) {
    const { state } = newGame({ seed });
    deals.add(JSON.stringify([state.board[0].id, state.hand.map((p) => p.id), state.hidden.map((p) => p.id)]));
  }
  assert.equal(deals.size, 10, 'cada semilla debería dar una partida distinta');
});

test('engine: despachar sobre una copia JSON del estado da exactamente el mismo resultado', () => {
  for (const seed of WALK_SEEDS.slice(0, 6)) {
    const trace = walk(seed, WALK_STEPS);
    for (let i = 1; i < trace.length; i++) {
      const { action, state, events } = trace[i];
      const replay = dispatch(snapshot(trace[i - 1].state), action);
      assert.deepEqual(replay.state, state, `semilla ${seed}, paso ${i}: estado`);
      assert.deepEqual(replay.events, events, `semilla ${seed}, paso ${i}: eventos`);
    }
  }
});

// ---- validActions ----

test('engine: validActions es coherente con las reglas y con dispatch a lo largo de partidas', () => {
  const phasesSeen = new Set();
  for (const seed of WALK_SEEDS) {
    const trace = walk(seed, WALK_STEPS);
    trace.forEach(({ state }, i) => {
      phasesSeen.add(state.phase);
      checkValidActions(state, `semilla ${seed}, paso ${i}`);
    });
  }
  assert.ok(phasesSeen.has('playerTurn'), 'los recorridos deberían pasar por playerTurn');
  assert.ok(phasesSeen.has('roundEnd'), 'los recorridos deberían cerrar alguna mano');
});

test('engine: el estado respeta las invariantes de las reglas tras cada acción válida', () => {
  for (const seed of WALK_SEEDS) {
    const trace = walk(seed, WALK_STEPS);
    trace.forEach(({ state, events }, i) => {
      const label = `semilla ${seed}, paso ${i}`;
      assert.ok(!hasInvalid(events), `${label}: una acción de validActions produjo invalid`);
      checkInvariants(state, label);
    });
  }
});

test('engine: validActions en una partida recién creada ofrece start', () => {
  const state = createGame({ seed: 5 });
  const actions = validActions(state);
  assert.ok(actions.some((a) => a.type === 'start'), `acciones: ${JSON.stringify(actions)}`);
  assert.ok(actions.every((a) => a.type === 'start'), 'solo start antes de empezar');
});

test('engine: validActions fuera del turno del jugador (fin de mano, caja, victoria, derrota)', () => {
  assert.deepEqual(validActions(roundEndState()), [{ type: 'ackRoundEnd' }], 'roundEnd');
  const box = boxState();
  assert.equal(box.boxOffer.length, 3, 'D22: la caja ofrece 3 objetos');
  assert.deepEqual(
    validActions(box),
    [{ type: 'pickItem', index: 0 }, { type: 'pickItem', index: 1 }, { type: 'pickItem', index: 2 }],
    'box',
  );
  assert.deepEqual(validActions(wonState()), [], 'won');
  assert.deepEqual(validActions(lostState()), [], 'lost');
  for (const state of [roundEndState(), box, wonState(), lostState()]) {
    assert.deepEqual(legalPlays(state), [], `legalPlays en ${state.phase}`);
  }
});

test('engine: validActions ofrece useItem solo con un objeto activo con usos (D19-D21)', () => {
  const { state } = newGame({ seed: 6 });
  const offersItem = (s) => validActions(s).some((a) => a.type === 'useItem');
  assert.equal(offersItem(state), false, 'sin objeto');
  for (const passive of ['luck', 'coin', 'mirror', 'lastBurn']) {
    state.item = passive;
    assert.equal(offersItem(state), false, `pasivo ${passive}`);
  }
  for (const active of ['blank', 'magnetic', 'demon']) {
    state.item = active;
    state.itemState = { blankUsedThisHand: false, magneticUsedThisHand: false, demonUsed: false };
    assert.equal(offersItem(state), true, `${active} sin usar`);
    const used = dispatch(state, { type: 'useItem' }).state;
    assert.equal(offersItem(used), false, `${active} ya usado`);
  }
});

test('engine: con comodín validActions ofrece todas las fichas de la mano (D13)', () => {
  const { state } = newGame({ seed: 7 });
  const ids = ['11', '25', '34t', '01n', '02p', '03f', '00e', '00c'];
  state.hand = ids.map((id) => makePiece(state, id));
  state.openEnd = 6;
  state.wild = true;
  const offered = new Set(validActions(state).filter((a) => a.type === 'playPiece').map((a) => a.uid));
  for (const piece of state.hand) {
    assert.ok(offered.has(piece.uid), `con comodín ${piece.id} debería poder jugarse sobre 6`);
  }
  checkValidActions(state, 'mano con comodín');
});

test('engine: validActions no muta el estado', () => {
  const states = [createGame({ seed: 8 }), newGame({ seed: 8 }).state, roundEndState(), boxState(), wonState(), lostState()];
  for (const state of states) {
    const before = snapshot(state);
    validActions(state);
    legalPlays(state);
    assert.deepEqual(state, before, `fase ${state.phase}`);
  }
});

// ---- Estado JSON puro ----

test('engine: el estado es JSON puro en todas las fases (roundtrip igual)', () => {
  const afterPass = dispatch(newGame({ seed: 9 }).state, { type: 'pass' }).state;
  const withWild = newGame({ seed: 9 }).state;
  withWild.item = 'blank';
  const afterBlank = dispatch(withWild, { type: 'useItem' }).state;
  const cases = {
    creada: createGame({ seed: 9 }),
    playerTurn: newGame({ seed: 9 }).state,
    trasPasar: afterPass,
    conComodin: afterBlank,
    roundEnd: roundEndState(),
    box: boxState(),
    won: wonState(),
    lost: lostState(),
  };
  for (const [name, state] of Object.entries(cases)) assertJsonState(state, name);
});

test('engine: el estado sigue siendo JSON puro a lo largo de partidas completas', () => {
  for (const seed of WALK_SEEDS) {
    walk(seed, WALK_STEPS).forEach(({ state }, i) => assertJsonState(state, `semilla ${seed}, paso ${i}`));
  }
});

test('engine: un estado que pasa por JSON sigue siendo jugable con validActions', () => {
  const { state } = newGame({ seed: 10 });
  const copy = snapshot(state);
  assert.deepEqual(validActions(copy), validActions(state), 'mismas acciones válidas');
  for (const action of validActions(copy)) {
    assert.deepEqual(dispatch(copy, action), dispatch(state, action), `acción ${JSON.stringify(action)}`);
  }
});
