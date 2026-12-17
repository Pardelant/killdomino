// Puente con el escritorio. En Electron lo expone electron/preload.js; en un navegador
// (pruebas) no existe y se hace lo más parecido.

export const desktop = window.killdominoDesktop || null;

export function closeApp() {
  if (desktop) desktop.closeApp();
  else window.close();
}
