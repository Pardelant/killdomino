// Récord del jugador, guardado en un archivo de la carpeta de datos de la app.
//
// Antes vivía en el localStorage de la página (clave 'data'), pero ese almacén depende del
// origen: con el servidor de Vite (http://localhost:…) no se vería el de file://. La primera
// vez se migra el valor antiguo leyendo el localStorage de file:// desde una ventana oculta.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, BrowserWindow, ipcMain } from 'electron';

const file = () => path.join(app.getPath('userData'), 'record.json');

let record = 0;

function write() {
  fs.writeFileSync(file(), JSON.stringify({ record }));
}

async function readLegacyRecord() {
  const page = path.join(os.tmpdir(), 'killdomino-migrate-record.html');
  fs.writeFileSync(page, '<!DOCTYPE html><title>migrar</title>');
  const window = new BrowserWindow({ show: false });
  try {
    await window.loadFile(page);
    const value = await window.webContents.executeJavaScript("localStorage.getItem('data')");
    return Number(JSON.parse(value || '0')) || 0;
  } catch {
    return 0;
  } finally {
    window.destroy();
    fs.rmSync(page, { force: true });
  }
}

export async function loadRecord() {
  try {
    record = Number(JSON.parse(fs.readFileSync(file(), 'utf8')).record) || 0;
  } catch {
    record = await readLegacyRecord();
    write();
  }
}

export function setupRecord() {
  ipcMain.on('record:read', (event) => { event.returnValue = record; });
  ipcMain.on('record:save', (_event, value) => {
    const next = Number(value);
    if (Number.isFinite(next) && next > record) {
      record = next;
      write();
    }
  });
}
