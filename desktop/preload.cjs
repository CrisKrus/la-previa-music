const {contextBridge,ipcRenderer}=require('electron');
// Do not expose ipcRenderer, arbitrary filesystem access or arbitrary channels.
contextBridge.exposeInMainWorld('laPreviaDesktop',Object.freeze({
 chooseSource:()=>ipcRenderer.invoke('la-previa:choose-source'),
 chooseDestination:()=>ipcRenderer.invoke('la-previa:choose-destination'),
}));
