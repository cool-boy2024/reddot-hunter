const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('RDHElectron', {
  onSyncConfig: (cb) => ipcRenderer.on('rdh:sync-config', (_e, cfg) => cb(cfg)),
  onHuntBatch: (cb) => ipcRenderer.on('rdh:hunt-batch', (_e, payload) => cb(payload)),
  onAnnounce: (cb) => ipcRenderer.on('rdh:announce', (_e, payload) => cb(payload)),
  onFinishHunt: (cb) => ipcRenderer.on('rdh:finish-hunt', (_e, payload) => cb(payload)),
  onPreviewVoice: (cb) => ipcRenderer.on('rdh:preview-voice', (_e, payload) => cb(payload)),
  onAbort: (cb) => ipcRenderer.on('rdh:abort', () => cb()),
  clickAt: (clickX, clickY) => ipcRenderer.send('rdh:click', { clickX, clickY }),
  batchDone: (combo) => ipcRenderer.send('rdh:batch-done', { combo })
});
