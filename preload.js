const { contextBridge, ipcRenderer } = require('electron');
const IPC = require('./constants');

contextBridge.exposeInMainWorld('pomodoroAPI', {
  setAlwaysOnTop: (value) => ipcRenderer.send(IPC.IPC_SET_ALWAYS_ON_TOP, value),
  showNotification: (title, body) => ipcRenderer.send(IPC.IPC_SHOW_NOTIFICATION, title, body),
  focusWindow: () => ipcRenderer.send(IPC.IPC_FOCUS_WINDOW)
});
