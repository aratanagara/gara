const { contextBridge, ipcRenderer } = require('electron');
// 限定した操作だけ公開する。任意のパス・IPC チャンネル・ファイル書き込みは受け付けない。
contextBridge.exposeInMainWorld('garaCapture', {
  directory: () => ipcRenderer.invoke('capture:directory'),
  choose: () => ipcRenderer.invoke('capture:choose'),
  save: (url, name) => ipcRenderer.invoke('capture:save', url, name),
});
