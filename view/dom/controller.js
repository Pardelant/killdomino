// Controlador de la vista DOM.
//
// Guarda el estado del modelo, despacha las acciones del jugador y reproduce en cola los
// eventos que devuelve `dispatch`. Mientras la cola anima, la entrada está bloqueada.
// Las reglas viven en game/; aquí solo se decide cómo y cuándo se ve cada cosa.

import { dispatch, newGame } from '../../game/index.js';
import { nextBet } from '../../game/round.js';
import { $ } from './dom.js';
import { play, stop } from './audio.js';
import * as board from './board.js';
import * as gains from './gains.js';
import * as hand from './hand.js';
import * as hud from './hud.js';
import * as items from './items.js';
import * as juice from './juice.js';
import { fx } from './fx.js';
import { kindOf } from './sprites.js';
import { isPaused, wait } from './timing.js';

let state = null;
let busy = false;
let finished = false;
let nav = { win() {}, lose() {}, saveRecord() {} };

// Contadores de la mano actual que el modelo no guarda tal cual en el momento de animar.
let handScore = { player: 0, rat: 0 };
let handCount = 0;        // fichas en mano + por robar (columnas de la mano)
let hiddenLeft = 0;
let tntImage = null;      // la TNT se ve en la mesa hasta que explota
let bottleScore = null;   // la cerveza puntúa cuando aparece su ficha

const config = () => state.config;

// Busca los datos de una ficha por uid en el estado nuevo o en el anterior.
function findPiece(uid, ctx) {
  const lists = [state.hand, ctx.prev.hand, ctx.prev.hidden];
  for (const list of lists) {
    const piece = list.find((p) => p.uid === uid);
    if (piece) return piece;
  }
  return null;
}

function setHandCount(count) {
  handCount = count;
  hand.setColumns(handCount);
}

function playerScored(ev) {
  juice.playerScored({
    points: ev.points,
    x2: ev.x2,
    total: handScore.player,
    remaining: handCount,
    estimate: handScore.player * config().betCombo,
    cash: hud.getCash(),
  });
}

// ---- Un manejador por tipo de evento ----

const HANDLERS = {
  async startPiece(ev) {
    await wait(1000);
    board.placeStart(ev.id);
  },

  async handDealt(ev, ctx) {
    board.prune();
    items.onHandDealt();
    hiddenLeft = ev.hiddenCount;
    hud.setDrawCounter(hiddenLeft, config().hiddenSize);
    const pieces = ev.uids.map((uid) => findPiece(uid, ctx)).filter(Boolean);
    setHandCount(pieces.length + hiddenLeft);
    // En la primera mano el reparto arranca a la vez que la ficha inicial.
    if (ctx.previous !== 'startPiece') await wait(1500);
    await hand.deal(pieces, hiddenLeft);
  },

  async pieceDrawn(ev, ctx) {
    const piece = findPiece(ev.uid, ctx);
    hiddenLeft = Math.max(0, hiddenLeft - 1);
    hud.setDrawCounter(hiddenLeft, config().hiddenSize);
    if (piece) await hand.draw(piece);
  },

  async piecePlayed(ev) {
    const kind = kindOf(ev.id);
    hand.hideInfo();
    fx(kind === 'c' ? 'bottle' : 'play', { uid: ev.uid, id: ev.id });
    hand.remove(ev.uid);
    setHandCount(handCount - 1);
    handScore.player += ev.points;

    if (kind === 'c') {
      // La cerveza no va a la mesa: suena, se bebe y luego aparece su ficha (bottlePiece).
      play('bottleDing', { volume: 0.6 });
      await wait(1000);
      play('corkPop', { volume: 0.2 });
      await wait(600);
      play('drink', { volume: 0.6 });
      await wait(1200);
      bottleScore = () => playerScored(ev);
      return;
    }

    const img = await board.place({ id: ev.id, flipped: ev.flipped, x2: ev.x2, uid: ev.uid });
    playerScored(ev);
    fx('score', { img, points: ev.points, x2: ev.x2 });

    if (kind === 'e') {
      // Mecha, la TNT se quema en la mesa, la mano tiembla y explota.
      tntImage = img;
      fx('fuse', { img });
      play('tntHover', { volume: 1 });
      await wait(2500);
      img.classList.add('burn-effect');
      await wait(50);
      img.classList.add('burn-effect-active');
      await wait(100);
      stop('tntHover');
      fx('explosion', { img });
      await hand.shake(true);
      play('tntBurn', { volume: 0.4 });
    }
  },

  async bottlePiece(ev) {
    await board.place({ id: ev.id, flipped: ev.flipped, origin: 'bottle' });
    if (bottleScore) bottleScore();
    bottleScore = null;
  },

  async pieceBurned(ev) {
    if (ev.cause === 'tnt') {
      fx('blast', { uid: ev.uid });
      hand.remove(ev.uid);
    } else if (ev.cause === 'fire') {
      await wait(1200);
      play('fireBurn', { volume: 0.4 });
      await wait(100);
      fx('burn', { uid: ev.uid, cause: 'fire' });
      await hand.burn(ev.uid);
      await wait(200);
    } else {
      // lastBurn: chispazo en el objeto y la última ficha se quema.
      await wait(1500);
      play('fireBurn', { volume: 0.4 });
      await items.lastBurnSpark();
      await wait(100);
      fx('burn', { uid: ev.uid, cause: 'lastBurn' });
      await hand.burn(ev.uid);
    }
    setHandCount(handCount - 1);
  },

  async tntRemoved() {
    await wait(500);
    if (tntImage) board.remove(tntImage);
    tntImage = null;
    await wait(300);
    await hand.shake(false);
  },

  async bell() {
    const bell = $('passB');
    bell.src = '../sprites/UI/buttons/timbre.gif';
    await wait(100);
    play('ding', { from: null });
    await wait(900);
    bell.src = '../sprites/UI/buttons/timbre.png';
  },

  async ratPiecePlayed(ev) {
    board.add({ id: ev.id, flipped: ev.flipped, origin: 'rat' });
    await wait(200);
    board.slide();
    handScore.rat = ev.ratScore;
    juice.ratScored(ev.ratScore);
    await wait(350);
  },

  async ratTurnEnd() {
    juice.ratTurnEnded();
  },

  async handEnded(ev) {
    hand.hideInfo();
    juice.reset();
    items.onHandEnded();
    juice.fadeCombos();
    await gains.showResult({ ...handScore, ...ev, config: config() });
    await gains.collect(ev.money);
    juice.clearCombos();
    handScore = { player: 0, rat: 0 };
  },

  async coinBonus(ev) {
    await gains.coin(ev.amount, items.equippedImage());
  },

  async recordUpdated(ev) {
    nav.saveRecord(ev.record);
  },

  async betWon(ev) {
    hud.setBet(nextBet(ev.bet, config()));
    hud.shakeBet();
    await wait(300);
  },

  async won() {
    finished = true;
    await wait(2000);
    nav.win();
  },

  async lost() {
    finished = true;
    await wait(2000);
    nav.lose();
  },

  async boxOpened(ev) {
    await items.openBox(ev.offer);
  },

  async itemPicked(ev) {
    await items.closeBox(ev.item);
  },

  async itemUsed(ev) {
    fx('itemUsed', { item: ev.item, img: items.equippedImage() });
    if (ev.item === 'blank') {
      items.hideAfterUse();
      await board.place({ id: 'blank', origin: 'blank' });
    } else if (ev.item === 'demon') {
      items.hideAfterUse();
    } else if (ev.item === 'magnetic') {
      await items.magneticOnAnimation();
    }
  },

  async piecesTransformed(ev) {
    const demon = ev.cause === 'demon';
    for (const uid of ev.uids) {
      const piece = state.hand.find((p) => p.uid === uid) || (demon ? { uid, id: '66', x2: false } : null);
      if (!piece) continue;
      if (demon) {
        play('demonChange', { volume: 0.6 });
        fx('transform', { uid, cause: ev.cause });
        hand.update(piece);
        await wait(350);
      } else {
        play('turnOnE', { volume: 0.6 });
        await wait(250);
        fx('transform', { uid, cause: ev.cause });
        hand.update(piece);
      }
    }
  },

  async invalid(ev, ctx) {
    if (ctx.action && ctx.action.type === 'playPiece' && ev.reason === 'doesNotFit') {
      hand.rejectPiece(ctx.action.uid);
    }
  },
};

// ---- Cola ----

function setBusy(value) {
  busy = value;
  $('stage').classList.toggle('busy', value);
}

async function run(events, { action = null, prev }) {
  setBusy(true);
  try {
    let previous = null;
    for (const ev of events) {
      const handler = HANDLERS[ev.type];
      if (handler) await handler(ev, { action, prev, previous });
      previous = ev.type;
    }
  } finally {
    setBusy(false);
  }
}

// Acción del jugador. Devuelve false si no se pudo atender (animando, en pausa o fin).
export async function act(action) {
  if (busy || isPaused() || finished || !state) return false;
  const prev = state;
  const result = dispatch(state, action);
  state = result.state;
  await run(result.events, { action, prev });
  // El NEXT de la pantalla de ganancias ya se pulsó dentro de la cola: se sigue solo.
  if (state.phase === 'roundEnd') return act({ type: 'ackRoundEnd' });
  return true;
}

// Empieza la partida y reproduce el arranque.
export async function start({ seed, record, navigation }) {
  nav = navigation;
  const result = newGame({ seed, record });
  state = result.state;
  hud.setCash(state.cash);
  hud.setBet(state.bet);
  hud.setDrawCounter(state.config.hiddenSize, state.config.hiddenSize);
  await run(result.events, { prev: state });
}

// Solo para depurar desde la consola.
export function debugState() {
  return state;
}
