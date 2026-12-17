// Utilidades de animación de la vista 3D: curvas de easing y duraciones.
//
// Las duraciones se dividen por `?speed=N` (timing.js) para que, al probar acelerado,
// el 3D no se quede atrás de la cola de eventos.

import { timeScale } from '../dom/timing.js';

export const clamp01 = (t) => Math.min(1, Math.max(0, t));
export const lerp = (a, b, t) => a + (b - a) * t;

export const ease = {
  linear: (t) => t,
  outCubic: (t) => 1 - (1 - t) ** 3,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  // Se pasa un poco y vuelve: para aterrizajes con algo de rebote.
  outBack: (t) => {
    const c1 = 1.4;
    const c3 = c1 + 1;
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
  },
};

// Duración en ms ya ajustada a la velocidad de prueba.
export const ms = (value) => value / timeScale();

// Progreso 0..1 de algo que empezó en `start` y dura `duration` ms (ya ajustados).
export const progress = (now, start, duration) => clamp01((now - start) / Math.max(duration, 1));

// Suavizado exponencial independiente de los fps: fracción del camino a recorrer en `dt`
// para una constante de tiempo `tau` (ms).
export const follow = (dt, tau) => 1 - Math.exp(-dt / Math.max(tau, 1));
