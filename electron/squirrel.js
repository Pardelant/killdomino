// Instalador de Windows (Squirrel): al instalar, actualizar o desinstalar, Squirrel abre la
// app con un argumento --squirrel-*. Se crean o quitan los accesos directos y se sale sin
// abrir la ventana. Es lo que hace el paquete electron-squirrel-startup, sin dependencias.

import { spawn } from 'node:child_process';
import path from 'node:path';
import { app } from 'electron';

export function handleSquirrelEvent() {
  if (process.platform !== 'win32') return false;
  const command = process.argv[1];
  if (!command || !command.startsWith('--squirrel-')) return false;

  const updateExe = path.resolve(path.dirname(process.execPath), '..', 'Update.exe');
  const exeName = path.basename(process.execPath);
  const runUpdate = (args) => {
    spawn(updateExe, args, { detached: true }).on('close', () => app.quit());
  };

  if (command === '--squirrel-install' || command === '--squirrel-updated') {
    runUpdate(['--createShortcut', exeName]);
  } else if (command === '--squirrel-uninstall') {
    runUpdate(['--removeShortcut', exeName]);
  } else {
    app.quit();
  }
  return true;
}
