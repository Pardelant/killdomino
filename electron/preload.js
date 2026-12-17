// Preload: lo único del proceso principal que ven las escenas (contextIsolation activado).

import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('killdominoDesktop', {
  closeApp: () => ipcRenderer.send('close-app'),
  readRecord: () => ipcRenderer.sendSync('record:read'),
  saveRecord: (record) => ipcRenderer.send('record:save', record),
});
