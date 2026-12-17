// Reglamento ("REGLAS DE LA CASA"): qué hace cada ficha especial y cada objeto, con un ejemplo.
// Se abre desde el menú principal y desde la pausa. Es solo presentación: el texto está en
// view/rulebook-data.js y debe coincidir con las reglas del modelo (game/).
//
// Ocupa toda la ventana, fuera del escenario del juego: su "página" es de 1920x1080 y se
// escala igual que el escenario, así que se ve igual en el menú y en la partida.
// Teclado: Escape o Retroceso cierra; ← → cambia de pestaña; ↑ ↓ cambia de entrada.

import { RULEBOOK } from './rulebook-data.js';

const PAGE_WIDTH = 1920;
const PAGE_HEIGHT = 1080;
// Caja en la que cabe el dibujo grande de la entrada (px de la página).
const ART_BOX = { width: 300, height: 330 };
const MAX_ART_SCALE = 4;
const ICON_BOX = 46;
// Las etiquetas se guardan con una clave fija (da el color en rulebook.css) y se muestran así.
const TAG_LABELS = { Basics: 'BÁSICO', Tile: 'FICHA', Active: 'ACTIVO', Passive: 'PASIVO' };

let root = null;
let page = null;
let section = 0;
let entry = 0;
let onClose = () => {};

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

// Pixel-art escalado por un entero (o por lo que quepa), sin suavizado.
function pixelImage(src, box, maxScale) {
  const img = el('img', 'rbPixel');
  img.alt = '';
  img.draggable = false;
  img.addEventListener('load', () => {
    const fit = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight, maxScale);
    const scale = fit >= 1 ? Math.floor(fit) : fit;
    img.style.width = `${Math.round(img.naturalWidth * scale)}px`;
    img.style.height = `${Math.round(img.naturalHeight * scale)}px`;
  });
  img.src = src;
  return img;
}

function fit() {
  if (!page) return;
  const scale = Math.min(window.innerWidth / PAGE_WIDTH, window.innerHeight / PAGE_HEIGHT);
  page.style.transform = `scale(${scale})`;
}

function build() {
  root = el('div', 'rulebook');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Reglas de la casa');
  page = el('div', 'rbPage');
  const panel = el('div', 'rbPanel');

  const header = el('div', 'rbHeader');
  header.append(el('h1', 'rbTitle', 'REGLAS DE LA CASA'));
  const close = el('button', 'rbClose', 'VOLVER');
  close.addEventListener('click', closeRulebook);
  header.append(close);

  const tabs = el('div', 'rbTabs');
  RULEBOOK.forEach((s, index) => {
    const tab = el('button', 'rbTab', s.title);
    tab.addEventListener('click', () => select(index, 0));
    tabs.append(tab);
  });

  const body = el('div', 'rbBody');
  body.append(el('div', 'rbList'), el('div', 'rbDetail'));

  panel.append(header, tabs, body);
  page.append(panel);
  root.append(page);
  document.body.append(root);
  window.addEventListener('resize', fit);
}

function renderList() {
  const list = root.querySelector('.rbList');
  list.replaceChildren();
  const current = RULEBOOK[section];
  if (current.intro) list.append(el('p', 'rbIntro', current.intro));
  current.entries.forEach((item, index) => {
    const row = el('button', 'rbItem');
    const icon = el('span', 'rbIcon');
    const image = pixelImage(item.sprite, { width: ICON_BOX, height: ICON_BOX }, 2);
    if (item.rainbow) image.classList.add('rbRainbow');
    icon.append(image);
    row.append(icon, el('span', 'rbName', item.name));
    row.addEventListener('click', () => select(section, index));
    row.addEventListener('mouseenter', () => select(section, index));
    list.append(row);
  });
}

function renderDetail() {
  const item = RULEBOOK[section].entries[entry];
  const detail = root.querySelector('.rbDetail');
  detail.replaceChildren();
  const art = el('div', 'rbArt');
  const image = pixelImage(item.sprite, ART_BOX, item.artScale ?? MAX_ART_SCALE);
  if (item.rainbow) image.classList.add('rbRainbow');
  art.append(image);
  const text = el('div', 'rbText');
  const title = el('div', 'rbEntryTitle');
  title.append(el('h2', 'rbEntryName', item.name));
  if (item.tag) title.append(el('span', `rbTag rbTag${item.tag}`, TAG_LABELS[item.tag] ?? item.tag));
  text.append(title, el('p', 'rbDescription', item.text));
  if (item.example) {
    const example = el('div', 'rbExample');
    example.append(el('span', 'rbExampleLabel', 'EJEMPLO'), el('p', 'rbExampleText', item.example));
    text.append(example);
  }
  detail.append(art, text);
}

function select(nextSection, nextEntry) {
  const sectionChanged = nextSection !== section || !root.querySelector('.rbItem');
  section = nextSection;
  entry = nextEntry;
  if (sectionChanged) renderList();
  root.querySelectorAll('.rbTab').forEach((tab, index) => tab.classList.toggle('active', index === section));
  root.querySelectorAll('.rbItem').forEach((row, index) => {
    row.classList.toggle('active', index === entry);
    if (index === entry) row.scrollIntoView({ block: 'nearest' });
  });
  renderDetail();
}

// En fase de captura y en window: llega antes que la pausa del juego (Escape), que no
// debe enterarse mientras el reglamento está abierto.
function onKey(event) {
  if (!isRulebookOpen()) return;
  const count = RULEBOOK[section].entries.length;
  const keys = {
    Escape: () => closeRulebook(),
    Backspace: () => closeRulebook(),
    ArrowLeft: () => select((section + RULEBOOK.length - 1) % RULEBOOK.length, 0),
    ArrowRight: () => select((section + 1) % RULEBOOK.length, 0),
    ArrowUp: () => select(section, (entry + count - 1) % count),
    ArrowDown: () => select(section, (entry + 1) % count),
  };
  const action = keys[event.key];
  if (!action) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (!event.repeat || event.key.startsWith('Arrow')) action();
}

export const isRulebookOpen = () => Boolean(root?.classList.contains('open'));

export function openRulebook({ onClose: close } = {}) {
  if (!root) build();
  onClose = close || (() => {});
  fit();
  select(section, entry);
  root.classList.add('open');
  window.addEventListener('keydown', onKey, true);
}

export function closeRulebook() {
  if (!isRulebookOpen()) return;
  root.classList.remove('open');
  window.removeEventListener('keydown', onKey, true);
  const callback = onClose;
  onClose = () => {};
  callback();
}
