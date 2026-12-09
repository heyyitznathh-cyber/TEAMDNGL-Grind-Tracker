// Lets the tracker page know it is running inside the desktop app.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('grindApp', {
  desktop: true,
  retry: () => ipcRenderer.send('app:retry')
});
