// Rutas de sprites (relativas a scenes/) y textos de la interfaz.

import { parsePiece } from '../../game/pieces.js';

const isNormal = (id) => id.length === 2;

export const kindOf = (id) => (id === 'blank' ? 'blank' : parsePiece(id).kind);

// Ficha vertical de la mano: las normales son .png y las especiales .gif.
export const handSprite = (id) => `../sprites/dados/dado${id}.${isNormal(id) ? 'png' : 'gif'}`;

// Ficha horizontal de la mesa. La ficha blanca es un objeto.
export const boardSprite = (id) => (id === 'blank'
  ? '../sprites/objects/hblank.png'
  : `../sprites/dados_h/hdado${id}.${isNormal(id) ? 'png' : 'gif'}`);

const OBJECTS = '../sprites/objects/';

// Sprite de cada objeto en la oferta de la caja.
const OFFER_FILES = {
  luck: 'luck.png',
  demon: 'demon.png',
  coin: 'coin.png',
  blank: 'blank.png',
  lastBurn: 'lastBurn.png',
  mirror: 'mirror1.png',
  magnetic: 'magnetic.png',
  tedTalk: 'tedTalk.png',
};

// Sprite del objeto equipado.
const EQUIPPED_FILES = {
  luck: 'luck.png',
  demon: 'demon.png',
  coin: 'coin_s.png',
  blank: 'blank_s.png',
  lastBurn: 'lastBurn.png',
  mirror: 'mirror.png',
  magnetic: 'magnetic_s.png',
  tedTalk: 'tedTalk.png',
};

export const offerSprite = (item) => OBJECTS + (OFFER_FILES[item] || `${item}.png`);
export const equippedSprite = (item) => OBJECTS + (EQUIPPED_FILES[item] || `${item}.png`);
export const objectSprite = (file) => OBJECTS + file;

// Descripción de cada objeto al pasar el ratón por la oferta (textos originales).
export const ITEM_TEXTS = {
  luck: 'You are lucky! (Pasive)',
  demon: 'Six steps ahead. (Active)',
  coin: 'STONKS! (Pasive)',
  blank: 'You thought we havent white pieces huh. (Active)',
  lastBurn: 'Burn the lust idiot. (Pasive)',
  mirror: 'The reflections are gone... (Pasive)',
  magnetic: 'Change the polarity. (Active)',
  tedTalk: 'A very strange piece... (Pasive)',
};

// Hover de las fichas especiales de la mano: texto, sonido y desplazamiento del infoBox.
export const PIECE_HOVER = {
  f: { text: 'It burns!', sound: 'fireHover', volume: 0.6, loop: true, dx: -30 },
  n: { text: 'It attracts odd stuff...', sound: 'magneticHover', volume: 0.4, dx: -60 },
  p: { text: 'Even you can use it...', sound: 'magneticHover', volume: 0.3, dx: -60 },
  t: { text: 'It seems to not exist...', dx: -60 },
  e: { text: 'It explodes!', sound: 'tntHover', volume: 0.3, dx: -60 },
  c: { text: 'Hell yeah!', dx: -60 },
};

export const HOVER_SOUNDS = ['fireHover', 'magneticHover', 'tntHover'];
