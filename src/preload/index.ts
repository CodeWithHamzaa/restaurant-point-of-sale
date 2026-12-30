import { contextBridge, ipcRenderer } from 'electron'
import type { Bridge } from '../main/bridge'

const bridge: Bridge = {
  call: (method, ...args) => ipcRenderer.invoke('call', method, args),
  on(channel, listener) {
    if (channel !== 'print' && channel !== 'backup') throw new Error('No such channel.')
    const heard = (_event: unknown, data: unknown) => listener(data)
    ipcRenderer.on(channel, heard)
    return () => ipcRenderer.off(channel, heard)
  },
}
contextBridge.exposeInMainWorld('bridge', bridge)
