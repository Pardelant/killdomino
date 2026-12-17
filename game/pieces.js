// Fichas: lectura del id, instancias con uid y reglas de encaje por tipo.
//
// Formato del id: carácter 0 = cara a, carácter 1 = cara b, carácter 2 opcional = tipo.
//   'ab'  normal        'abt' transparente   '0Xf' fuego
//   '0Xn' imán impar    '0Xp' imán par       '00e' TNT      '00c' cerveza

// Rango válido de cada cifra según el tipo (fichas.md, tabla de ids):
// normal y t tienen dos caras reales (1..6); en f, n y p el 0 es relleno y X va de 1 a 6;
// en la TNT y la cerveza las dos cifras son relleno (0).
const FACE = [1, 6];
const PAD = [0, 0];
const DIGIT_RANGES = {
  normal: [FACE, FACE],
  t: [FACE, FACE],
  f: [PAD, FACE],
  n: [PAD, FACE],
  p: [PAD, FACE],
  e: [PAD, PAD],
  c: [PAD, PAD],
};

const inRange = (value, [min, max]) => value >= min && value <= max;

// Las 21 fichas normales (a <= b), en el orden del código original (11, 12, …, 66).
export const NORMAL_IDS = Object.freeze(buildNormalIds());

function buildNormalIds() {
  const ids = [];
  for (let a = 1; a <= 6; a++) {
    for (let b = a; b <= 6; b++) ids.push(`${a}${b}`);
  }
  return ids;
}

// Devuelve {kind, a, b}. Lanza un error si el id no es válido.
export function parsePiece(id) {
  if (typeof id !== 'string' || (id.length !== 2 && id.length !== 3)) {
    throw new Error(`Id de ficha no válido: ${id}`);
  }
  if (!/^[0-9]{2}$/.test(id.slice(0, 2))) throw new Error(`Id de ficha no válido: ${id}`);
  const a = Number(id[0]);
  const b = Number(id[1]);
  const kind = id.length === 2 ? 'normal' : id[2];
  if (!Object.prototype.hasOwnProperty.call(DIGIT_RANGES, kind)) {
    throw new Error(`Tipo de ficha desconocido: ${id}`);
  }
  const [rangeA, rangeB] = DIGIT_RANGES[kind];
  if (!inRange(a, rangeA) || !inRange(b, rangeB)) {
    throw new Error(`Cifras fuera de rango para el tipo ${kind}: ${id}`);
  }
  return { kind, a, b };
}

// Crea una instancia de ficha con uid único (avanza state.nextUid).
export function makePiece(state, id, extra = {}) {
  const { kind, a, b } = parsePiece(id);
  const piece = { uid: state.nextUid, id, kind, a, b, x2: false, ...extra };
  state.nextUid += 1;
  return piece;
}

// Ficha doble normal ('11'…'66'): la que quita el espejo.
export function isPlainDouble(id) {
  return id.length === 2 && id[0] === id[1];
}

// Ficha normal "inventada" que entra por `entry` y deja abierta `exit` (rata y cerveza).
// El id es canónico (cara menor primero); `flipped` indica que entra por la cara b.
export function inventPiece(entry, exit) {
  const lo = Math.min(entry, exit);
  const hi = Math.max(entry, exit);
  return { id: `${lo}${hi}`, a: lo, b: hi, flipped: exit < entry };
}

// ---- Reglas de encaje por tipo ----

const always = () => true;
const matchesFace = (piece, openEnd, wild) => wild || piece.a === openEnd || piece.b === openEnd;

// Cara que queda abierta con comodín (D13): la elegida o, por defecto, la mayor.
function chosenFace(piece, side) {
  if (side === 'a') return piece.a;
  if (side === 'b') return piece.b;
  return Math.max(piece.a, piece.b);
}

// Normal: entra por a y deja b; si no, entra por b (volteada) y deja a.
function placeNormal(piece, openEnd, wild, side) {
  if (wild) {
    const face = chosenFace(piece, side);
    return { openEnd: face, flipped: face !== piece.b };
  }
  if (piece.a === openEnd) return { openEnd: piece.b, flipped: false };
  if (piece.b === openEnd) return { openEnd: piece.a, flipped: true };
  return null;
}

// Transparente: deja abierta la cara por la que entra (sin comodín, el extremo no cambia).
function placeTransparent(piece, openEnd, wild, side) {
  if (wild) {
    const face = chosenFace(piece, side);
    return { openEnd: face, flipped: face !== piece.a };
  }
  if (piece.a === openEnd) return { openEnd: piece.a, flipped: false };
  if (piece.b === openEnd) return { openEnd: piece.b, flipped: true };
  return null;
}

const exitB = (piece) => ({ openEnd: piece.b, flipped: false });
const keepEnd = (piece, openEnd) => ({ openEnd, flipped: false });

const KIND_RULES = {
  normal: { fits: matchesFace, place: placeNormal },
  t: { fits: matchesFace, place: placeTransparent },
  n: { fits: (piece, openEnd, wild) => wild || openEnd % 2 === 1, place: exitB },
  p: { fits: (piece, openEnd, wild) => wild || openEnd % 2 === 0, place: exitB },
  f: { fits: always, place: exitB },
  e: { fits: always, place: keepEnd },
  // La cerveza decide su cara con el PRNG en hand.js; aquí no hay colocación fija.
  c: { fits: always, place: () => null },
};

// ¿Se puede jugar la ficha sobre este extremo abierto?
export function fitsOpenEnd(piece, openEnd, wild = false) {
  return KIND_RULES[piece.kind].fits(piece, openEnd, wild);
}

// Resultado de colocar la ficha: {openEnd, flipped}, o null si no encaja
// (o si es la cerveza, cuya cara sale del PRNG).
export function resolvePlacement(piece, openEnd, wild = false, side) {
  if (!fitsOpenEnd(piece, openEnd, wild)) return null;
  return KIND_RULES[piece.kind].place(piece, openEnd, wild, side);
}

// Con comodín, las normales y transparentes no dobles permiten elegir la cara abierta.
export function hasSideChoice(piece, wild) {
  return Boolean(wild) && (piece.kind === 'normal' || piece.kind === 't') && piece.a !== piece.b;
}
