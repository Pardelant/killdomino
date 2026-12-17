// Acceso a los elementos fijos de scenes/game.html.

export const $ = (id) => document.getElementById(id);

// Reinicia una animación CSS de una clase: la quita, fuerza el reflow y la vuelve a poner.
export function restartClass(element, className) {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
}

// Pone una clase durante `ms` milisegundos.
export function flashClass(element, className, ms) {
  element.classList.add(className);
  setTimeout(() => element.classList.remove(className), ms);
}

export function show(element) {
  element.classList.add('shown');
}

export function hide(element) {
  element.classList.remove('shown');
}
