import type { BackupStatus, CounterApi, DesktopApi, PrintEvent } from '../core/types'
import type { Bridge, Method } from '../main/bridge'
import { startApp } from '../renderer/startApp'

declare global {
  interface Window {
    bridge: Bridge
  }
}

/** The records live in another process. Every call goes there, and its answer or its problem comes back. */
const call =
  <T>(method: Method) =>
  async (...args: unknown[]): Promise<T> => {
    const answer = await window.bridge.call(method, ...args)
    if ('problem' in answer) throw new Error(answer.problem)
    return answer.value as T
  }

const desktop: DesktopApi = {
  listPrinters: call('listPrinters'),
  printTest: call('printTest'),
  chooseBackupFolder: call('chooseBackupFolder'),
  backupNow: call('backupNow'),
  backupStatus: call('backupStatus'),
  onBackup: (listener) => window.bridge.on('backup', (status) => listener(status as BackupStatus)),
  chooseRestoreFile: call('chooseRestoreFile'),
  restore: call('restore'),
}

const api: CounterApi = {
  kind: 'desktop',
  start: call('start'),
  finishOrder: call('finishOrder'),
  reprint: call('reprint'),
  reprintLast: call('reprintLast'),
  cancelSale: call('cancelSale'),
  listDay: call('listDay'),
  dayReport: call('dayReport'),
  printDayReport: call('printDayReport'),
  monthReport: call('monthReport'),
  dashboard: call('dashboard'),
  today: call('today'),
  firstBusinessDay: call('firstBusinessDay'),
  saveSettings: call('saveSettings'),
  saveItem: call('saveItem'),
  onPrint: (listener) => window.bridge.on('print', (event) => listener(event as PrintEvent)),
  desktop,
}

// With damaged records the counter cannot open, and a backup is the way out.
startApp(async () => api, desktop)
