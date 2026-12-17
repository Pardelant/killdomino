// PRNG mulberry32 con semilla. El estado es un entero sin signo (32 bits) guardado en
// `state.rngState`, así que el estado del juego sigue siendo JSON puro y serializable.
// Todas las funciones reciben un objeto con `rngState` (normalmente el estado del juego)
// y avanzan ese campo.

// Convierte una semilla (número o cadena) en el estado inicial del PRNG.
export function createRng(seed = 0) {
  if (typeof seed === 'string') return hashString(seed);
  const n = Number(seed);
  return Number.isFinite(n) ? Math.trunc(n) >>> 0 : 0;
}

// Hash FNV-1a de 32 bits, para aceptar semillas de texto.
function hashString(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// Número en [0, 1). Avanza el estado una vez.
export function nextFloat(state) {
  const s = (state.rngState + 0x6d2b79f5) >>> 0;
  state.rngState = s;
  let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// Entero uniforme entre min y max, ambos incluidos. Una llamada al PRNG.
export function randInt(state, min, max) {
  return min + Math.floor(nextFloat(state) * (max - min + 1));
}

// Índice uniforme entre 0 y n - 1. Una llamada al PRNG.
export function pickIndex(state, n) {
  if (!(n > 0)) throw new RangeError(`pickIndex necesita n > 0 (n = ${n})`);
  return Math.floor(nextFloat(state) * n);
}

// Fisher-Yates: devuelve un array nuevo barajado (no toca el original).
// Hace length - 1 llamadas al PRNG, de la última posición a la segunda.
export function shuffle(state, array) {
  const result = array.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = randInt(state, 0, i);
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}
