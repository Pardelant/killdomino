// Récord del jugador. En Electron lo guarda el proceso principal (electron/record.js);
// en un navegador, el localStorage con la clave 'data' del juego original.

import { desktop } from './desktop.js';

const KEY = 'data';

export function readRecord() {
  if (desktop) return desktop.readRecord();
  try {
    return Number(JSON.parse(localStorage.getItem(KEY) || '0')) || 0;
  } catch {
    return 0;
  }
}

export function saveRecord(record) {
  if (desktop) desktop.saveRecord(record);
  else localStorage.setItem(KEY, JSON.stringify(record));
}
