// Proceso principal de Electron. Lo compila Vite (vite.main.config.mjs) a .vite/build/main.js.
//
// Las escenas (scenes/*.html) las sirve el servidor de Vite en desarrollo y, empaquetadas,
// se cargan desde .vite/renderer/main_window/. Las escenas navegan entre sí con enlaces
// relativos, así que aquí solo se abre el menú.

import path from 'node:path';
import { app, BrowserWindow, ipcMain } from 'electron';
import { loadRecord, setupRecord } from './record.js';
import { handleSquirrelEvent } from './squirrel.js';

/* global MAIN_WINDOW_VITE_DEV_SERVER_URL, MAIN_WINDOW_VITE_NAME */

function loadScene(window, scene) {
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    window.loadURL(`${MAIN_WINDOW_VITE_DEV_SERVER_URL}/scenes/${scene}.html`);
  } else {
    window.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/scenes/${scene}.html`));
  }
}

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1920,
    height: 1080,
    fullscreen: true,
    frame: false,
    webPreferences: {
      // La página no tiene acceso a Node: solo a lo que expone el preload.
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  loadScene(mainWindow, 'main_menu');
}

let started = false;

if (!handleSquirrelEvent()) {
  app.whenReady().then(async () => {
    // El botón EXIT del menú y del menú de pausa.
    ipcMain.on('close-app', () => app.quit());
    setupRecord();
    await loadRecord(); // puede abrir y cerrar una ventana oculta (migración del récord)
    createWindow();
    started = true;
  });

  app.on('window-all-closed', () => {
    if (started && process.platform !== 'darwin') app.quit();
  });
}
