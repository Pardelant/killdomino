// Tests de pieces.js (lectura de ids, encaje y colocación por tipo) y de rng.js (PRNG con semilla).
// Los valores esperados salen de las reglas: docs/reglas/fichas.md (§0.1, tabla de ids, §5 y
// resumen "encaja") y docs/reglas/decisiones.md (D13, D16, D22), no del código.

import { test, assert } from './harness.js';
import { DEFAULT_CONFIG } from '../config.js';
import {
  NORMAL_IDS, parsePiece, makePiece, isPlainDouble, inventPiece,
  fitsOpenEnd, resolvePlacement, hasSideChoice,
} from '../pieces.js';
import { createRng, nextFloat, randInt, pickIndex, shuffle } from '../rng.js';

const FACES = [1, 2, 3, 4, 5, 6];
const ODD = [1, 3, 5];
const EVEN = [2, 4, 6];

// Ficha de prueba sin uid: basta con {id, kind, a, b} para las reglas de encaje.
function piece(id) {
  return { id, ...parsePiece(id) };
}

// Caras abiertas (de 1 a 6) sobre las que encaja la ficha.
function fittingFaces(id, wild = false) {
  return FACES.filter((face) => fitsOpenEnd(piece(id), face, wild));
}

// Estado mínimo para las funciones del PRNG.
function rngHolder(seed) {
  return { rngState: createRng(seed) };
}

function floats(holder, count) {
  const values = [];
  for (let i = 0; i < count; i++) values.push(nextFloat(holder));
  return values;
}

// mulberry32 de referencia (algoritmo público), escrito aparte para comprobar rng.js.
function referenceMulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// pieces.js: catálogo y lectura de ids
// ---------------------------------------------------------------------------

test('NORMAL_IDS tiene las 21 normales distintas, con a <= b y caras de 1 a 6', () => {
  assert.equal(NORMAL_IDS.length, 21);
  assert.equal(new Set(NORMAL_IDS).size, 21);
  for (const id of NORMAL_IDS) {
    assert.equal(id.length, 2, `id ${id}`);
    const a = Number(id[0]);
    const b = Number(id[1]);
    assert.ok(a >= 1 && a <= 6 && b >= 1 && b <= 6, `caras de ${id}`);
    assert.ok(a <= b, `orden de ${id}`);
  }
});

test('NORMAL_IDS coincide con las fichas normales de la bolsa por defecto', () => {
  const bagNormals = DEFAULT_CONFIG.bag.filter((id) => id.length === 2).slice().sort();
  assert.deepEqual(NORMAL_IDS.slice().sort(), bagNormals);
});

test('parsePiece lee una ficha normal: a y b son las dos caras', () => {
  assert.deepEqual(parsePiece('34'), { kind: 'normal', a: 3, b: 4 });
  assert.deepEqual(parsePiece('66'), { kind: 'normal', a: 6, b: 6 });
  assert.deepEqual(parsePiece('11'), { kind: 'normal', a: 1, b: 1 });
});

test('parsePiece lee una transparente: sufijo t y dos caras reales', () => {
  assert.deepEqual(parsePiece('12t'), { kind: 't', a: 1, b: 2 });
  assert.deepEqual(parsePiece('56t'), { kind: 't', a: 5, b: 6 });
  assert.deepEqual(parsePiece('16t'), { kind: 't', a: 1, b: 6 });
});

test('parsePiece lee un fuego: el 0 es relleno y X es la segunda cifra', () => {
  assert.deepEqual(parsePiece('01f'), { kind: 'f', a: 0, b: 1 });
  assert.deepEqual(parsePiece('06f'), { kind: 'f', a: 0, b: 6 });
});

test('parsePiece lee los imanes n y p de la bolsa', () => {
  assert.deepEqual(parsePiece('03n'), { kind: 'n', a: 0, b: 3 });
  assert.deepEqual(parsePiece('04p'), { kind: 'p', a: 0, b: 4 });
});

test('parsePiece acepta los imanes invertidos por el objeto imán (02n, 01p…)', () => {
  // fichas.md: tras el imán aparecen 01p 03p 05p 02n 04n 06n.
  for (const id of ['01p', '03p', '05p']) assert.equal(parsePiece(id).kind, 'p', id);
  for (const id of ['02n', '04n', '06n']) assert.equal(parsePiece(id).kind, 'n', id);
  assert.equal(parsePiece('02n').b, 2);
  assert.equal(parsePiece('05p').b, 5);
});

test('parsePiece lee la TNT (00e) y la cerveza (00c)', () => {
  assert.deepEqual(parsePiece('00e'), { kind: 'e', a: 0, b: 0 });
  assert.deepEqual(parsePiece('00c'), { kind: 'c', a: 0, b: 0 });
});

test('la bolsa por defecto tiene 41 fichas: 21 normales, 5 t, 6 f, 3 n, 3 p, 1 e y 2 c', () => {
  const counts = {};
  for (const id of DEFAULT_CONFIG.bag) {
    const { kind } = parsePiece(id);
    counts[kind] = (counts[kind] || 0) + 1;
  }
  assert.equal(DEFAULT_CONFIG.bag.length, 41);
  assert.deepEqual(counts, { normal: 21, t: 5, f: 6, n: 3, p: 3, e: 1, c: 2 });
});

test('parsePiece lanza un error con ids mal formados', () => {
  for (const bad of ['', '1', '1234', '12x', 'ab', 'a1', '1a', '0Xf', '12T']) {
    assert.throws(() => parsePiece(bad), undefined, `id ${JSON.stringify(bad)}`);
  }
  for (const bad of [null, undefined, 34, {}, []]) {
    assert.throws(() => parsePiece(bad), undefined, `id ${String(bad)}`);
  }
});

// fichas.md (tabla de ids): las caras de una normal van de 1 a 6 y la X del fuego y de los
// imanes va de 1 a 6 (el 0 es relleno).
test('parsePiece rechaza normales con caras fuera de 1..6', () => {
  for (const bad of ['00', '07', '70', '77', '89']) {
    assert.throws(() => parsePiece(bad), undefined, `id ${bad}`);
  }
});

test('parsePiece rechaza fuego e imanes con X fuera de 1..6', () => {
  for (const bad of ['00f', '07f', '00n', '09n', '00p', '08p']) {
    assert.throws(() => parsePiece(bad), undefined, `id ${bad}`);
  }
});

test('parsePiece rechaza relleno distinto de 0 (fuego, imanes, TNT y cerveza)', () => {
  for (const bad of ['11f', '23n', '34p', '01e', '10e', '05c', '50c', ' 1', '1 ']) {
    assert.throws(() => parsePiece(bad), undefined, `id ${JSON.stringify(bad)}`);
  }
});

test('makePiece crea instancias con uid incremental, x2 en false y datos extra', () => {
  const state = { nextUid: 5 };
  const first = makePiece(state, '34');
  const second = makePiece(state, '01f', { x2: true });
  assert.deepEqual(first, { uid: 5, id: '34', kind: 'normal', a: 3, b: 4, x2: false });
  assert.deepEqual(second, { uid: 6, id: '01f', kind: 'f', a: 0, b: 1, x2: true });
  assert.equal(state.nextUid, 7);
});

test('isPlainDouble marca solo los dobles normales (los que quita el espejo)', () => {
  for (const id of ['11', '22', '33', '44', '55', '66']) assert.ok(isPlainDouble(id), id);
  for (const id of ['12', '34', '00e', '00c', '12t', '01f', '01n']) assert.ok(!isPlainDouble(id), id);
  // fichas.md §0.1: con espejo la bolsa queda en 35 fichas (se mantienen 00e y 00c).
  const mirrored = DEFAULT_CONFIG.bag.filter((id) => !isPlainDouble(id));
  assert.equal(mirrored.length, 35);
  assert.ok(mirrored.includes('00e') && mirrored.includes('00c'));
});

// ---------------------------------------------------------------------------
// pieces.js: encaje (fitsOpenEnd)
// ---------------------------------------------------------------------------

test('una normal encaja solo si alguna de sus caras coincide con el extremo abierto', () => {
  assert.deepEqual(fittingFaces('34'), [3, 4]);
  assert.deepEqual(fittingFaces('16'), [1, 6]);
  assert.deepEqual(fittingFaces('55'), [5]);
});

test('una transparente encaja solo si alguna de sus caras coincide con el extremo abierto', () => {
  assert.deepEqual(fittingFaces('12t'), [1, 2]);
  assert.deepEqual(fittingFaces('56t'), [5, 6]);
});

test('el imán n encaja solo sobre extremo impar, sea cual sea su X', () => {
  for (const id of ['01n', '03n', '05n', '02n', '04n', '06n']) {
    assert.deepEqual(fittingFaces(id), ODD, id);
  }
});

test('el imán p encaja solo sobre extremo par, sea cual sea su X', () => {
  for (const id of ['02p', '04p', '06p', '01p', '03p', '05p']) {
    assert.deepEqual(fittingFaces(id), EVEN, id);
  }
});

test('fuego, TNT y cerveza encajan siempre, con y sin comodín', () => {
  for (const id of ['01f', '04f', '06f', '00e', '00c']) {
    assert.deepEqual(fittingFaces(id, false), FACES, `${id} sin comodín`);
    assert.deepEqual(fittingFaces(id, true), FACES, `${id} con comodín`);
  }
});

test('con comodín encaja cualquier ficha sobre cualquier extremo (D13)', () => {
  for (const id of ['34', '55', '12t', '01n', '02n', '02p', '01p']) {
    assert.deepEqual(fittingFaces(id, true), FACES, id);
  }
});

test('fitsOpenEnd devuelve un booleano', () => {
  assert.equal(fitsOpenEnd(piece('34'), 3), true);
  assert.equal(fitsOpenEnd(piece('34'), 5), false);
  assert.equal(fitsOpenEnd(piece('00c'), 2), true);
});

// ---------------------------------------------------------------------------
// pieces.js: colocación (resolvePlacement) y elección de cara con comodín
// ---------------------------------------------------------------------------

test('una normal que entra por a deja abierta b, sin voltear', () => {
  assert.deepEqual(resolvePlacement(piece('34'), 3), { openEnd: 4, flipped: false });
});

test('una normal que entra por b deja abierta a, volteada', () => {
  assert.deepEqual(resolvePlacement(piece('34'), 4), { openEnd: 3, flipped: true });
});

test('un doble normal se coloca sin voltear y deja la misma cara', () => {
  assert.deepEqual(resolvePlacement(piece('55'), 5), { openEnd: 5, flipped: false });
});

test('una transparente deja abierta la cara por la que entra', () => {
  assert.deepEqual(resolvePlacement(piece('12t'), 1), { openEnd: 1, flipped: false });
  assert.deepEqual(resolvePlacement(piece('12t'), 2), { openEnd: 2, flipped: true });
});

test('los imanes dejan abierta su X (también los invertidos, que cambian la paridad)', () => {
  assert.equal(resolvePlacement(piece('03n'), 5).openEnd, 3);
  assert.equal(resolvePlacement(piece('04p'), 2).openEnd, 4);
  assert.equal(resolvePlacement(piece('02n'), 1).openEnd, 2);
  assert.equal(resolvePlacement(piece('05p'), 6).openEnd, 5);
});

test('el fuego deja abierta su X sobre cualquier extremo', () => {
  for (const face of FACES) assert.equal(resolvePlacement(piece('04f'), face).openEnd, 4, `extremo ${face}`);
});

test('la TNT no cambia el extremo abierto (D15)', () => {
  for (const face of FACES) assert.equal(resolvePlacement(piece('00e'), face).openEnd, face, `extremo ${face}`);
});

test('la cerveza no tiene colocación fija: su cara sale del azar (D16)', () => {
  assert.equal(resolvePlacement(piece('00c'), 3), null);
});

test('resolvePlacement devuelve null si la ficha no encaja', () => {
  assert.equal(resolvePlacement(piece('34'), 1), null);
  assert.equal(resolvePlacement(piece('12t'), 6), null);
  assert.equal(resolvePlacement(piece('01n'), 2), null);
  assert.equal(resolvePlacement(piece('02p'), 3), null);
});

test('con comodín, una normal deja por defecto la cara mayor (D13)', () => {
  assert.equal(resolvePlacement(piece('34'), 1, true).openEnd, 4);
  assert.equal(resolvePlacement(piece('16'), 2, true).openEnd, 6);
});

test('con comodín, una transparente deja por defecto la cara mayor (D13)', () => {
  assert.equal(resolvePlacement(piece('12t'), 5, true).openEnd, 2);
  assert.equal(resolvePlacement(piece('34t'), 1, true).openEnd, 4);
});

test('con comodín, el jugador elige la cara abierta con side en normales y transparentes (D13)', () => {
  assert.equal(resolvePlacement(piece('34'), 1, true, 'a').openEnd, 3);
  assert.equal(resolvePlacement(piece('34'), 1, true, 'b').openEnd, 4);
  assert.equal(resolvePlacement(piece('12t'), 5, true, 'a').openEnd, 1);
  assert.equal(resolvePlacement(piece('12t'), 5, true, 'b').openEnd, 2);
});

test('con comodín, fuego, imanes y TNT siguen dejando su extremo de siempre', () => {
  assert.equal(resolvePlacement(piece('04f'), 1, true).openEnd, 4);
  assert.equal(resolvePlacement(piece('03n'), 2, true).openEnd, 3);
  assert.equal(resolvePlacement(piece('02p'), 5, true).openEnd, 2);
  assert.equal(resolvePlacement(piece('00e'), 5, true).openEnd, 5);
});

test('hasSideChoice: solo con comodín y en normales o transparentes no dobles', () => {
  assert.equal(hasSideChoice(piece('34'), true), true);
  assert.equal(hasSideChoice(piece('12t'), true), true);
  assert.equal(hasSideChoice(piece('34'), false), false);
  assert.equal(hasSideChoice(piece('55'), true), false);
  for (const id of ['01f', '01n', '02p', '00e', '00c']) assert.equal(hasSideChoice(piece(id), true), false, id);
});

test('inventPiece entra por la cara anterior y deja abierta la nueva', () => {
  // Misma convención que una normal: sin voltear entra por a y deja b; volteada, al revés.
  for (const [entry, exit] of [[2, 5], [5, 2], [4, 4], [1, 6], [6, 1]]) {
    const invented = inventPiece(entry, exit);
    const entryFace = invented.flipped ? invented.b : invented.a;
    const exitFace = invented.flipped ? invented.a : invented.b;
    assert.equal(entryFace, entry, `entrada ${entry}->${exit}`);
    assert.equal(exitFace, exit, `salida ${entry}->${exit}`);
    assert.ok(NORMAL_IDS.includes(invented.id), `id ${invented.id}`);
  }
});

// ---------------------------------------------------------------------------
// rng.js
// ---------------------------------------------------------------------------

test('createRng da un entero sin signo de 32 bits para semillas numéricas y de texto', () => {
  for (const seed of [0, 1, 42, -1, 2 ** 40, 3.7, 'partida', '']) {
    const value = createRng(seed);
    assert.ok(Number.isInteger(value) && value >= 0 && value < 2 ** 32, `semilla ${String(seed)}`);
  }
});

test('createRng es determinista y distingue semillas de texto distintas', () => {
  assert.equal(createRng('abc'), createRng('abc'));
  assert.notEqual(createRng('abc'), createRng('abd'));
  assert.equal(createRng(7), createRng(7));
});

test('misma semilla da la misma secuencia de nextFloat', () => {
  assert.deepEqual(floats(rngHolder(12345), 50), floats(rngHolder(12345), 50));
  assert.deepEqual(floats(rngHolder('semilla'), 50), floats(rngHolder('semilla'), 50));
});

test('misma semilla da la misma secuencia mezclando randInt, pickIndex y shuffle', () => {
  const sequence = (holder) => [
    randInt(holder, 1, 6),
    pickIndex(holder, 21),
    shuffle(holder, DEFAULT_CONFIG.bag),
    randInt(holder, 0, 99),
    pickIndex(holder, 7),
  ];
  assert.deepEqual(sequence(rngHolder(99)), sequence(rngHolder(99)));
});

test('semillas distintas dan secuencias distintas', () => {
  assert.notDeepEqual(floats(rngHolder(1), 20), floats(rngHolder(2), 20));
  assert.notDeepEqual(floats(rngHolder('a'), 20), floats(rngHolder('b'), 20));
});

test('nextFloat sigue el algoritmo mulberry32 del contrato', () => {
  for (const seed of [0, 1, 2024, 0xdeadbeef]) {
    const reference = referenceMulberry32(seed);
    const holder = rngHolder(seed);
    for (let i = 0; i < 20; i++) assert.equal(nextFloat(holder), reference(), `semilla ${seed}, paso ${i}`);
  }
});

test('el estado del PRNG es serializable: una copia JSON continúa la misma secuencia', () => {
  const holder = rngHolder(777);
  floats(holder, 5);
  const copy = JSON.parse(JSON.stringify(holder));
  assert.equal(typeof copy.rngState, 'number');
  assert.deepEqual(floats(copy, 30), floats(holder, 30));
});

test('cada llamada avanza state.rngState', () => {
  const holder = rngHolder(3);
  const before = holder.rngState;
  nextFloat(holder);
  assert.notEqual(holder.rngState, before);
  const afterFloat = holder.rngState;
  randInt(holder, 1, 6);
  assert.notEqual(holder.rngState, afterFloat);
  const afterInt = holder.rngState;
  pickIndex(holder, 5);
  assert.notEqual(holder.rngState, afterInt);
});

test('nextFloat devuelve valores en [0, 1) con media cercana a 0,5', () => {
  const values = floats(rngHolder(31337), 10000);
  assert.ok(values.every((v) => v >= 0 && v < 1));
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  assert.ok(mean > 0.45 && mean < 0.55, `media ${mean}`);
});

test('randInt devuelve enteros dentro del rango, ambos extremos incluidos', () => {
  const holder = rngHolder(2);
  const seen = new Set();
  for (let i = 0; i < 6000; i++) {
    const value = randInt(holder, 1, 6);
    assert.ok(Number.isInteger(value) && value >= 1 && value <= 6, `valor ${value}`);
    seen.add(value);
  }
  assert.deepEqual([...seen].sort(), FACES);
});

test('randInt cubre 0..99 (tirada de la rata) y rangos negativos', () => {
  const holder = rngHolder(5);
  const seen = new Set();
  for (let i = 0; i < 20000; i++) {
    const value = randInt(holder, 0, 99);
    assert.ok(Number.isInteger(value) && value >= 0 && value <= 99, `valor ${value}`);
    seen.add(value);
  }
  assert.equal(seen.size, 100);
  for (let i = 0; i < 200; i++) {
    const value = randInt(holder, -3, 3);
    assert.ok(Number.isInteger(value) && value >= -3 && value <= 3, `valor ${value}`);
  }
});

test('randInt con min igual a max devuelve siempre ese valor', () => {
  const holder = rngHolder(8);
  for (let i = 0; i < 50; i++) assert.equal(randInt(holder, 4, 4), 4);
});

test('pickIndex devuelve un índice entero entre 0 y n - 1', () => {
  const holder = rngHolder(11);
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const index = pickIndex(holder, 21);
    assert.ok(Number.isInteger(index) && index >= 0 && index < 21, `índice ${index}`);
    seen.add(index);
  }
  assert.equal(seen.size, 21);
  for (let i = 0; i < 20; i++) assert.equal(pickIndex(holder, 1), 0);
});

test('pickIndex lanza RangeError si n <= 0', () => {
  assert.throws(() => pickIndex(rngHolder(1), 0), RangeError);
  assert.throws(() => pickIndex(rngHolder(1), -3), RangeError);
});

test('shuffle no muta el array original y devuelve uno nuevo', () => {
  const original = ['11', '12', '13', '14', '15', '16', '22'];
  const snapshot = original.slice();
  const result = shuffle(rngHolder(4), original);
  assert.deepEqual(original, snapshot);
  assert.ok(result !== original);
});

test('shuffle devuelve una permutación (mismos elementos y misma cantidad)', () => {
  const holder = rngHolder(6);
  for (let i = 0; i < 20; i++) {
    const result = shuffle(holder, DEFAULT_CONFIG.bag);
    assert.equal(result.length, DEFAULT_CONFIG.bag.length);
    assert.deepEqual(result.slice().sort(), DEFAULT_CONFIG.bag.slice().sort());
  }
});

test('shuffle acepta arrays congelados (la bolsa de la config)', () => {
  const result = shuffle(rngHolder(9), DEFAULT_CONFIG.bag);
  assert.ok(!Object.isFrozen(result));
  assert.equal(result.length, 41);
});

test('shuffle hace length - 1 llamadas al PRNG (Fisher-Yates)', () => {
  const holder = rngHolder(21);
  const twin = rngHolder(21);
  shuffle(holder, DEFAULT_CONFIG.bag);
  floats(twin, DEFAULT_CONFIG.bag.length - 1);
  assert.equal(holder.rngState, twin.rngState);
});

test('shuffle de un array vacío o de un elemento no consume azar', () => {
  const holder = rngHolder(13);
  const before = holder.rngState;
  assert.deepEqual(shuffle(holder, []), []);
  assert.deepEqual(shuffle(holder, ['00c']), ['00c']);
  assert.equal(holder.rngState, before);
});

test('shuffle es justo: las 6 permutaciones de 3 elementos salen con frecuencia parecida (D22)', () => {
  const holder = rngHolder(2718);
  const counts = {};
  const total = 6000;
  for (let i = 0; i < total; i++) {
    const key = shuffle(holder, ['a', 'b', 'c']).join('');
    counts[key] = (counts[key] || 0) + 1;
  }
  const keys = Object.keys(counts);
  assert.equal(keys.length, 6);
  for (const key of keys) {
    assert.ok(counts[key] > 850 && counts[key] < 1150, `permutación ${key}: ${counts[key]}`);
  }
});
