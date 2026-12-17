// Avisos de efectos visuales: la cola de eventos (controller.js) y la caja (items.js)
// avisan aquí de los momentos que una vista puede querer adornar (una jugada, una
// explosión, la caja que cae…). La vista 3D los escucha; la 2D no los necesita.
// Solo son presentación: no cambian ni el estado ni los tiempos de la cola.

const listeners = new Set();

export function fx(type, data = {}) {
  for (const listener of listeners) {
    try {
      listener(type, data);
    } catch (error) {
      console.warn(`Efecto "${type}" fallido:`, error);
    }
  }
}

// Devuelve una función para dejar de escuchar.
export function onFx(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
