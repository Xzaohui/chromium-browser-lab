const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("browserLab", {
  invoke(action, payload = {}) {
    return ipcRenderer.invoke("browser:action", { action, payload });
  },
  onState(handler) {
    const listener = (_event, state) => handler(state);
    ipcRenderer.on("browser:state", listener);
    return () => ipcRenderer.off("browser:state", listener);
  }
});
