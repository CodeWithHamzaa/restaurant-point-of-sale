// The counter as the desktop app shows it, with a printer and a menu the tests control. Never part of a build.
import { CounterService } from '../../../src/core/service'
import type { CounterApi, DesktopApi, MenuItem, PrintResult } from '../../../src/core/types'
import { startApp } from '../../../src/renderer/startApp'
import { IndexedDbStore } from '../../../src/storage/indexedDbStore'

declare global {
  interface Window {
    printer: PrintResult
    menu?: MenuItem[]
    /** How many slips the pretend printer has answered for. */
    prints: number
  }
}
window.printer ??= { ok: true }
window.prints = 0

startApp(async () => {
  const store = await IndexedDbStore.open('test')
  for (const item of window.menu ?? []) await store.saveItem(item)
  const service = new CounterService(store, {
    print: async () => {
      window.prints++
      return window.printer
    },
  })
  const later = () => Promise.reject(new Error('Backup comes with the desktop app.'))
  const desktop: DesktopApi = {
    listPrinters: async () => ['Counter Printer', 'Microsoft Print to PDF'],
    printTest: () => service.printTest(),
    chooseBackupFolder: later,
    backupNow: later,
    backupStatus: later,
    onBackup: () => () => {},
    chooseRestoreFile: later,
    restore: later,
  }
  return Object.assign(service, { kind: 'desktop' as const, desktop }) satisfies CounterApi
})
