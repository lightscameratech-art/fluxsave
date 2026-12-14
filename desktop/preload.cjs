const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("fluxsave", {
  analyze: (url) => ipcRenderer.invoke("analyze", url),
  updateEngine: () => ipcRenderer.invoke("update-engine"),
  appInfo: () => ipcRenderer.invoke("app-info"),
  checkAppUpdate: () => ipcRenderer.invoke("check-app-update"),
  downloadAppUpdate: () => ipcRenderer.invoke("download-app-update", { deferOpen: true }),
  openAppUpdate: () => ipcRenderer.invoke("open-app-update"),
  instagramLogin: () => ipcRenderer.invoke("instagram-login"),
  instagramLoginStatus: () => ipcRenderer.invoke("instagram-login-status"),
  chooseFolder: () => ipcRenderer.invoke("choose-folder"),
  download: (job) => ipcRenderer.invoke("download", job),
  showFile: (filePath) => ipcRenderer.invoke("show-file", filePath),
  cancel: (jobId) => ipcRenderer.send("cancel-download", jobId),
  pause: (jobId) => ipcRenderer.send("pause-download", jobId),
  onProgress: (callback) => ipcRenderer.on("download-progress", (_event, value) => callback(value)),
  onEngineStatus: (callback) => ipcRenderer.on("engine-status", (_event, value) => callback(value)),
  onAppUpdateProgress: (callback) => ipcRenderer.on("app-update-progress", (_event, value) => callback(value))
});
