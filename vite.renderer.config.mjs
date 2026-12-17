import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Cada escena es una página propia. Sprites, sonidos, música y fuentes están en public/:
// se sirven tal cual (las rutas se construyen en tiempo de ejecución, p. ej. ../sprites/dados/…).
const scene = (name) => resolve(__dirname, `scenes/${name}.html`);

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main_menu: scene('main_menu'),
        game: scene('game'),
        win: scene('win'),
        lose: scene('lose'),
      },
    },
  },
});
