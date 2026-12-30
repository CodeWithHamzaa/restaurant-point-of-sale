import type { BrowserWindow } from 'electron'
import { app } from 'electron'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import type { PrintEvent } from '../core/types'
import type { Records } from './records'

/** Proves that an installed app works on this machine: screens, records and the Windows printer connection. Uses its own empty records. */
export async function smokeTest(window: BrowserWindow, records: Records, resultFile: string): Promise<boolean> {
  const result: Record<string, unknown> = { version: app.getVersion(), packaged: app.isPackaged }
  const until = async <T>(what: string, look: () => Promise<T | null | undefined | false>): Promise<T> => {
    for (let i = 0; i < 150; i++) {
      const found = await look()
      if (found) return found
      await sleep(200)
    }
    throw new Error(`Waited too long for ${what}.`)
  }
  const press = (keyCode: string) => {
    window.webContents.sendInputEvent({ type: 'keyDown', keyCode })
    window.webContents.sendInputEvent({ type: 'keyUp', keyCode })
  }
  try {
    const { service } = records
    const { settings } = await service.start()
    // No such printer exists, so "not found" is the right answer, and only Windows itself can give it.
    await service.saveSettings({ ...settings, printerName: 'Tez smoke test printer' })
    const printed = new Promise<PrintEvent>((resolve) => service.onPrint(resolve))

    await until('the counter screen', () => window.webContents.executeJavaScript(`document.querySelector('.order-empty') !== null`) as Promise<boolean>)
    result.screen = 'open'
    window.webContents.focus()
    for (const key of ['2', 'Z', 'C', 'Enter']) press(key)
    const sale = await until('the sale', async () => (await service.start()).lastSale)
    result.sale = { orderNo: sale.orderNo, total: sale.total }
    if (sale.total !== 1080) throw new Error('The total is wrong.')

    const { result: print } = await Promise.race([
      printed,
      sleep(20_000).then(() => {
        throw new Error('The printer connection gave no answer.')
      }),
    ])
    result.print = print
    if (process.platform === 'win32' && (print.ok || print.problem !== 'not-found')) throw new Error('The printer connection does not work.')

    const { settings: now } = await service.start()
    const folder = mkdtempSync(join(tmpdir(), 'tez-smoke-backup-'))
    await service.saveSettings({ ...now, backupFolder: folder })
    const backup = await records.backUpNow()
    result.backup = backup
    if (backup.error !== null || records.checkRestore(join(folder, backup.lastFile ?? '')).sales !== 1) throw new Error('The backup does not work.')
    result.ok = true
  } catch (error) {
    result.ok = false
    result.error = error instanceof Error ? error.message : String(error)
  }
  writeFileSync(resultFile, JSON.stringify(result, null, 2))
  return result.ok === true
}
