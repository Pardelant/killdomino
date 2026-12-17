const { app, BrowserWindow, Menu, ipcMain, screen } = require('electron')
let mainWindow;
const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1920,
    height: 1080,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    },
    fullscreen: true,
    frame: false
    //resizable: false
    //fullscreen: true
  })
  mainWindow.loadFile('scenes/main_menu.html');
  // Quitar la barra de menú
  //Menu.setApplicationMenu(null);
}

//AL cargar la ventana principal, se carga el index.html y se comprueban los estados que cmabian escenas
app.whenReady().then(() => {

  createWindow()

  //Obtener la resolucion de la pantalla
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.size;
  //Enviar la resolucion de la pantalla a la ventana principal
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.send('screen-resolution', { width, height });
  });

  //Detectar cambios en la ventana
  mainWindow.on('resize', () => {
    let [width, height] = mainWindow.getSize();
    mainWindow.webContents.send('window-resized', { width, height });
  })

  //Comprobacion de la escena de juego de ganar
  ipcMain.on('win', () => {
    mainWindow.loadFile('scenes/win.html');
  });

  //Comprobacion de la escena de juego de perder
  ipcMain.on('lose', () => {
    mainWindow.loadFile('scenes/lose.html');
  });

  //Eventos de teclado:

  // Escape (menú de pausa) lo escucha la propia página (view/dom/pause.js). Antes era un
  // atajo global (globalShortcut) que le quitaba la tecla al resto de aplicaciones.

  // Escuchar el mensaje 'close-app' para cerrar la aplicación
  ipcMain.on('close-app', () => {
    app.quit();
  });

})

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
})

