// Caja de objetos (#objectBox, #objectsContainer) y objeto equipado (#objectContainer).

import { $, hide, restartClass, show } from './dom.js';
import { play } from './audio.js';
import * as board from './board.js';
import { fx } from './fx.js';
import { ITEM_TEXTS, equippedSprite, objectSprite, offerSprite } from './sprites.js';
import { isPaused, nextClick, wait } from './timing.js';
import { say } from './tts.js';

const box = () => $('objectBox');
const equipped = () => $('objectContainer');
const offers = () => [...document.querySelectorAll('#objectsContainer .objects')];

let currentItem = null;
let hoverPlayed = false;   // luck y mirror animan solo el primer hover tras equiparlos
let magneticOn = false;
let onUse = () => {};
let onPick = () => {};
let offerActive = false;

// ---- Objeto equipado ----

export function showEquipped() {
  const img = equipped();
  show(img);
  // Fundido de entrada de 1,5 s cada vez que aparece.
  restartClass(img, 'objectContainer');
}

export function hideEquipped() {
  hide(equipped());
}

export function equippedImage() {
  return equipped();
}

function equip(item) {
  currentItem = item;
  hoverPlayed = false;
  magneticOn = false;
  equipped().src = equippedSprite(item);
}

async function hoverEquipped() {
  if (hoverPlayed) return;
  const img = equipped();
  if (currentItem === 'luck') {
    hoverPlayed = true;
    img.src = objectSprite('luckHover.png');
    await wait(800);
    if (currentItem === 'luck') img.src = equippedSprite('luck');
  } else if (currentItem === 'mirror') {
    hoverPlayed = true;
    await wait(300);
    play('openClick');
    img.src = objectSprite('abrindose.png');
    await wait(1030);
    img.src = objectSprite('espello13.png');
    await wait(300);
    img.src = objectSprite('rompendose.png');
    await wait(50);
    play('brokenGlass');
    await wait(400);
    if (currentItem === 'mirror') img.src = objectSprite('espello28.png');
  }
}

// ---- Objetos activos ----

export function hideAfterUse() {
  hideEquipped();
}

// Imán: se enciende (520 ms) y se queda encendido el resto de la mano.
export async function magneticOnAnimation() {
  const img = equipped();
  img.src = objectSprite('magnetic_on.png');
  play('turnOn');
  play('magnet', { volume: 0.02 });
  magneticOn = true;
  await wait(520);
  img.src = objectSprite('turned_on.png');
}

// Fin de mano: el imán usado se apaga (sin bloquear).
export function onHandEnded() {
  if (currentItem !== 'magnetic' || !magneticOn) return;
  magneticOn = false;
  const img = equipped();
  play('magnet', { volume: 0.02 });
  img.src = objectSprite('magnetic_off.png');
  setTimeout(() => { if (currentItem === 'magnetic') img.src = equippedSprite('magnetic'); }, 700);
}

// Mano nueva: la ficha blanca vuelve a estar disponible (D19).
export function onHandDealt() {
  if (currentItem === 'blank') {
    equipped().src = equippedSprite('blank');
    if (!equipped().classList.contains('shown')) showEquipped();
  }
}

// lastBurn: chispazo sobre el objeto.
export async function lastBurnSpark() {
  const img = equipped();
  img.src = objectSprite('rompendose.png');
  await wait(700);
  img.src = equippedSprite('lastBurn');
}

// ---- Caja ----

// La caja cae, la rata habla y se espera el clic; después se abre y salen los objetos.
export async function openBox(offer) {
  hideEquipped();
  board.slideOut();
  const image = box();
  image.src = '../sprites/UI/box/caixacaendo.png';
  show(image);
  image.style.pointerEvents = 'none';
  await wait(1110);
  fx('boxLanded');
  play('boxFall', { volume: 0.6 });
  play('boxFall2', { volume: 0.4 });
  await wait(1000);
  image.src = '../sprites/UI/box/caixa19.png';
  await wait(300);
  image.style.pointerEvents = 'auto';
  say('Pick an item...');
  // En pausa el clic no cuenta: la caja ocupa toda la pantalla, por debajo del menú.
  do { await nextClick(image); } while (isPaused());
  image.style.pointerEvents = 'none';

  image.src = '../sprites/UI/box/caixabrindose.png';
  fx('boxOpened');
  play('boxOpen');
  await wait(1200);
  image.src = '../sprites/UI/box/caixa30.png';
  show($('filterScreen'));
  await wait(500);
  show($('objectsContainer'));
  await wait(600);
  for (const [index, img] of offers().entries()) {
    const item = offer[index];
    if (!item) {
      hide(img);
      continue;
    }
    img.src = offerSprite(item);
    img.dataset.item = item;
    show(img);
    play('objectApear');
    await wait(500);
  }
  offerActive = true;
}

// Se ha elegido un objeto: la oferta desaparece, la caja se va y la mesa vuelve.
export async function closeBox(item) {
  offers().forEach((img) => { hide(img); img.removeAttribute('src'); });
  equip(item);
  await wait(400);
  hide($('filterScreen'));
  await wait(200);
  box().src = '../sprites/UI/box/caixadesaparece.png';
  await wait(100);
  fx('boxDestroyed');
  play('boxDestroyed', { from: 0.5 });
  await wait(1300);
  hide(box());
  hide($('objectsContainer'));
  showEquipped();
  board.slideIn();
}

// ---- Entrada ----

export function setup({ use, pick }) {
  onUse = use;
  onPick = pick;
  const img = equipped();
  img.addEventListener('click', () => onUse());
  img.addEventListener('mouseenter', hoverEquipped);

  const info = $('infoBoxObjects');
  for (const offerImg of offers()) {
    offerImg.addEventListener('mouseenter', () => {
      info.innerText = ITEM_TEXTS[offerImg.dataset.item] || '';
      info.style.display = 'block';
      info.style.opacity = '1';
    });
    offerImg.addEventListener('mouseleave', () => { info.style.opacity = '0'; });
    offerImg.addEventListener('click', () => {
      if (!offerActive) return;
      offerActive = false;
      info.style.opacity = '0';
      onPick(Number(offerImg.dataset.index));
    });
  }
}

// Reactiva la oferta si la acción de elegir no se pudo hacer (p. ej. en pausa).
export function reopenOffer() {
  offerActive = true;
}
