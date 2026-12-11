// Preload: the SmartSpectra bridge plus two calls of our own. Bundled into dist/preload.cjs.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
require('@smartspectra/node-sdk/preload');
contextBridge.exposeInMainWorld('bbyp', {
  key: () => ipcRenderer.invoke('bbyp:key'),
  info: () => ipcRenderer.invoke('bbyp:info'),
  save: (data) => ipcRenderer.invoke('bbyp:save', data),
});
