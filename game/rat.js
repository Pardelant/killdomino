// Turno de la rata. No tiene mano: se inventa cada ficha a partir del extremo abierto.
// Orden del PRNG: una tirada (0..99) para el número de fichas y luego una (1..6) por ficha.

import { randInt } from './rng.js';
import { inventPiece } from './pieces.js';

// Número de fichas según la tirada (0..99) y la tabla de umbrales.
export function ratPieceCount(roll, table) {
  const index = table.findIndex((limit) => roll <= limit);
  return index === -1 ? table.length : index + 1;
}

// Juega una ficha: suma la cara de entrada y deja abierta una cara nueva uniforme.
function ratPlayOne(state, events) {
  const entry = state.openEnd;
  const exit = randInt(state, 1, 6);
  const piece = inventPiece(entry, exit);
  state.board.push({ id: piece.id, owner: 'rat', a: piece.a, b: piece.b, flipped: piece.flipped, x2: false });
  state.score.rat += entry;
  state.openEnd = exit;
  events.push({ type: 'ratPiecePlayed', id: piece.id, flipped: piece.flipped, points: entry, ratScore: state.score.rat });
}

// Turno completo de la rata (D11). Con la suerte equipada usa la tabla favorable.
export function ratTurn(state, events) {
  const { ratCountTable, ratCountTableLuck } = state.config;
  const table = state.item === 'luck' ? ratCountTableLuck : ratCountTable;
  const count = ratPieceCount(randInt(state, 0, 99), table);
  for (let i = 0; i < count; i++) ratPlayOne(state, events);
  events.push({ type: 'ratTurnEnd', count, ratScore: state.score.rat });
}

// Acción `pass`: campana (la mano pierde el bonus) y turno de la rata.
export function passTurn(state, events) {
  state.bellTouched = true;
  events.push({ type: 'bell' });
  ratTurn(state, events);
  return null;
}
