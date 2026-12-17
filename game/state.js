// Estado inicial de la partida. Es JSON puro: sin funciones, clases ni referencias cruzadas.

import { DEFAULT_CONFIG } from './config.js';
import { createRng } from './rng.js';

// Banderas de uso de los objetos activos.
export function freshItemState() {
  return { blankUsedThisHand: false, magneticUsedThisHand: false, demonUsed: false };
}

// Crea la partida en fase 'new'. Hay que lanzar la acción 'start' para poner la ficha
// inicial y repartir (o usar newGame de engine.js).
// `config` es parcial: se mezcla (a primer nivel) sobre DEFAULT_CONFIG.
export function createGame({ seed = 1, config = {}, record = 0 } = {}) {
  const cfg = JSON.parse(JSON.stringify({ ...DEFAULT_CONFIG, ...(config || {}) }));
  return {
    config: cfg,
    rngState: createRng(seed),
    nextUid: 1,
    phase: 'new',
    cash: cfg.startingCash,
    record: Number(record) || 0,
    bet: cfg.initialBet,
    betsWon: 0,
    handNumber: 1,
    hand: [],
    hidden: [],
    board: [],
    openEnd: null,
    score: { player: 0, rat: 0 },
    bellTouched: false,
    handClosed: false,
    item: null,
    itemState: freshItemState(),
    wild: false,
    pendingBoxes: 0,
    boxOffer: null,
    lastHandResult: null,
  };
}
