'use strict';
/* Secure bridge between the page and the Electron main process. */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('vtuberDesktop', {
  dragStart: () => ipcRenderer.send('drag-start'),
  dragEnd: () => ipcRenderer.send('drag-end'),
  close: () => ipcRenderer.send('close-window'),
  captureScreen: () => ipcRenderer.invoke('capture-screen'),
  pickModelFolder: () => ipcRenderer.invoke('pick-model-folder'),
});
