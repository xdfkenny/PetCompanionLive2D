'use strict';
/*
 * Electron shell for the Live2D VTuber app.
 * Runs server.js in-process and shows it in a frameless, transparent,
 * always-on-top window — the character floats directly on the desktop.
 * Dragging: the renderer signals mouse-down; the main process tracks the
 * real cursor and moves the window (classic desktop-pet pattern).
 */

const { app, BrowserWindow, ipcMain, screen, desktopCapturer, dialog, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const { server, PORT } = require(path.join(__dirname, '..', 'server.js'));

const APP_URL = `http://localhost:${PORT}`;
const APP_ICON_PATH = path.join(__dirname, 'icons', 'app-icon.png');
const TRAY_ICON_PATH = path.join(
  __dirname,
  'icons',
  process.platform === 'darwin' ? 'tray-iconTemplate.png' : 'tray-icon.png'
);

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  let win = null;
  let tray = null;
  let drag = null;

  ipcMain.on('drag-start', () => {
    console.log('[electron] drag-start received');
    if (!win || drag) return;
    const pos = win.getPosition();
    const cursor = screen.getCursorScreenPoint();
    drag = { dx: cursor.x - pos[0], dy: cursor.y - pos[1] };
    const timer = setInterval(() => {
      if (!drag || !win) {
        clearInterval(timer);
        return;
      }
      const c = screen.getCursorScreenPoint();
      const [x, y] = win.getPosition();
      if (c.x !== x + drag.dx || c.y !== y + drag.dy) {
        win.setPosition(c.x - drag.dx, c.y - drag.dy);
      }
    }, 16);
  });

  ipcMain.on('drag-end', () => { drag = null; });

  ipcMain.handle('capture-screen', async () => {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1152, height: 648 },
    });
    if (!sources.length) return null;
    // the primary display is the source with the largest thumbnail area
    const src = sources.reduce((a, b) =>
      (a.thumbnail.getSize().width * a.thumbnail.getSize().height) >=
      (b.thumbnail.getSize().width * b.thumbnail.getSize().height) ? a : b);
    return src.thumbnail.toDataURL('image/jpeg', 0.6);
  });
  ipcMain.on('close-window', () => { if (win) win.close(); });
  ipcMain.handle('pick-model-folder', async () => {
    const result = await dialog.showOpenDialog(win || undefined, {
      title: 'Choose a Live2D model folder',
      buttonLabel: 'Use this folder',
      properties: ['openDirectory'],
    });
    return result.canceled || !result.filePaths.length ? null : result.filePaths[0];
  });

  function createWindow() {
    win = new BrowserWindow({
      width: 620,
      height: 860,
      minWidth: 380,
      minHeight: 480,
      frame: false,
      transparent: true,
      hasShadow: false,
      resizable: true,
      alwaysOnTop: true,
      autoHideMenuBar: true,
      icon: APP_ICON_PATH,
      backgroundColor: '#00000000',
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        preload: path.join(__dirname, 'preload.js'),
      },
    });
    win.setAlwaysOnTop(true, 'screen-saver');
    win.loadURL(APP_URL);

    // optional scripted diagnostics:
    //   ELECTRON_STEPS_FILE=<json file with [{"js":"...","waitMs":900,"shot":"name.png"}]>
    // (js runs in the page; shot is saved to ../test/<name>)
    const stepsSource = process.env.ELECTRON_STEPS_FILE
      ? require('fs').readFileSync(process.env.ELECTRON_STEPS_FILE, 'utf8')
      : process.env.ELECTRON_STEPS;
    if (stepsSource) {
      const steps = JSON.parse(stepsSource);
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      win.webContents.once('did-finish-load', () => {
        setTimeout(async () => {
          for (const s of steps) {
            try {
              if (s.js) {
                const out = await win.webContents.executeJavaScript(s.js).catch((e) => 'js error: ' + e.message);
                if (s.log) console.log('[electron] step result:', String(out).slice(0, 300));
              }
              if (s.waitMs) await sleep(s.waitMs);
              if (s.shot) {
                const img = await win.webContents.capturePage();
                const fs = require('fs');
                const p = path.join(__dirname, '..', 'test', s.shot);
                fs.writeFileSync(p, img.toPNG());
                console.log('[electron] shot saved:', p);
              }
            } catch (e) {
              console.error('[electron] step failed:', e.message);
            }
          }
        }, 8000); // wait for the Live2D model to finish loading
      });
    }

    win.on('closed', () => { win = null; });
  }

  function createTray() {
    const trayImage = nativeImage.createFromPath(TRAY_ICON_PATH);
    if (trayImage.isEmpty()) {
      console.warn('[electron] tray icon missing or unreadable:', TRAY_ICON_PATH);
      return;
    }
    if (process.platform === 'darwin') {
      trayImage.setTemplateImage(true);
    }
    tray = new Tray(trayImage);
    tray.setToolTip('PetCompanionLive2D');
    tray.setContextMenu(Menu.buildFromTemplate([
      {
        label: 'Show Companion',
        click: () => {
          if (!win) {
            createWindow();
            return;
          }
          if (win.isMinimized()) win.restore();
          win.show();
          win.focus();
        },
      },
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() },
    ]));
    tray.on('click', () => {
      if (!win) {
        createWindow();
        return;
      }
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    });
  }

  app.on('second-instance', () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    if (process.platform === 'darwin' && app.dock) {
      app.dock.setIcon(APP_ICON_PATH);
    }
    server.listen(PORT, () => {
      console.log(`[electron] app server on ${APP_URL}`);
    });
    createWindow();
    createTray();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('before-quit', () => {
    if (tray) {
      tray.destroy();
      tray = null;
    }
  });

  app.on('window-all-closed', () => app.quit());
}
