import { BrowserWindow, Menu, app, dialog, ipcMain, session } from 'electron'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Printer } from '../core/types'
import { UserError } from '../core/validate'
import { METHODS } from './bridge'
import type { Answer, Method } from './bridge'
import { FilePrinter } from './printer/filePrinter'
import { WindowsPrinter } from './printer/windowsPrinter'
import { Records } from './records'
import { smokeTest } from './smokeTest'

const BACKUP_EVERY_MS = 60 * 60 * 1000
/** Closing waits this long for the last slip and the last backup, and no longer. */
const CLOSE_WAIT_MS = 10_000

const smokeFile = app.commandLine.getSwitchValue('smoke-test')
// Tests of the app from its source may choose where it keeps its records. The installed app has one place.
const testFolder = app.isPackaged ? undefined : process.env.COUNTER_DATA_DIR
if (smokeFile !== '') app.setPath('userData', mkdtempSync(join(tmpdir(), 'tez-smoke-')))
else if (testFolder) app.setPath('userData', testFolder)

const page = fileURLToPath(new URL('../renderer/index.html', import.meta.url))
const pageUrl = process.env.ELECTRON_RENDERER_URL && !app.isPackaged ? process.env.ELECTRON_RENDERER_URL : pathToFileURL(page).href

let window: BrowserWindow | null = null
const tell = (channel: 'print' | 'backup', data: unknown) => {
  if (window && !window.isDestroyed()) window.webContents.send(channel, data)
}

function choosePrinter(): Printer & { close?(): void } {
  const folder = app.isPackaged ? undefined : process.env.COUNTER_PRINT_DIR
  if (folder) return new FilePrinter(folder)
  if (process.platform === 'win32') return new WindowsPrinter()
  return { print: async () => ({ ok: false, problem: 'failed', detail: 'Printing works on Windows.' }) }
}

function openWindow(): BrowserWindow {
  const opened = new BrowserWindow({
    width: 1366,
    height: 768,
    minWidth: 1040,
    minHeight: 620,
    show: false,
    backgroundColor: '#e4e7e8',
    webPreferences: { preload: fileURLToPath(new URL('../preload/index.cjs', import.meta.url)), sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false },
  })
  opened.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  opened.webContents.on('will-navigate', (event, url) => {
    if (url !== opened.webContents.getURL()) event.preventDefault()
  })
  // A crashed page is opened again at once. The records are in this process and lose nothing.
  opened.webContents.on('render-process-gone', () => {
    if (!opened.isDestroyed()) opened.webContents.reload()
  })
  if (smokeFile === '') {
    opened.once('ready-to-show', () => {
      opened.maximize()
      opened.show()
    })
  }
  void opened.loadURL(pageUrl)
  return opened
}

function answerCalls(records: Records): void {
  const desktop: Partial<Record<Method, (...args: never[]) => unknown>> = {
    listPrinters: async () => ((await window?.webContents.getPrintersAsync()) ?? []).map((printer) => printer.name),
    backupNow: () => records.backUpNow(),
    backupStatus: () => records.backupStatus(),
    chooseBackupFolder: async () => {
      if (!window) return null
      const { filePaths } = await dialog.showOpenDialog(window, { title: 'Folder for the daily backup', properties: ['openDirectory', 'createDirectory'] })
      return filePaths[0] ?? null
    },
    chooseRestoreFile: async () => {
      if (!window) return null
      const { filePaths } = await dialog.showOpenDialog(window, { title: 'Backup to restore', properties: ['openFile'], filters: [{ name: 'Tez Counter backup', extensions: ['db'] }] })
      return filePaths[0] === undefined ? null : records.checkRestore(filePaths[0])
    },
    restore: (path: string) => records.restore(path),
  }
  ipcMain.handle('call', async (event, method: Method, args: unknown[]): Promise<Answer> => {
    try {
      if (event.senderFrame?.url.split(/[?#]/)[0] !== window?.webContents.getURL().split(/[?#]/)[0] || event.sender !== window?.webContents) throw new Error('Unknown page.')
      if (!METHODS.includes(method) || !Array.isArray(args)) throw new Error('Unknown request.')
      const own = desktop[method] as ((...args: unknown[]) => unknown) | undefined
      if (own) return { value: await own(...args) }
      const { service } = records
      const run = service[method as keyof typeof service] as unknown as (...args: unknown[]) => unknown
      return { value: await run.apply(service, args) }
    } catch (error) {
      if (!(error instanceof UserError)) console.error(method, error)
      return { problem: error instanceof Error ? error.message : String(error) }
    }
  })
}

async function run(): Promise<void> {
  Menu.setApplicationMenu(null)
  // The counter needs no camera, microphone, place or messages.
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, answer) => answer(false))

  const printer = choosePrinter()
  const records = new Records(
    join(app.getPath('userData'), 'records'),
    printer,
    (event) => tell('print', event),
    (status) => tell('backup', status),
  )
  answerCalls(records)
  window = openWindow()

  if (smokeFile !== '') {
    const good = await smokeTest(window, records, smokeFile)
    await records.close().catch(() => undefined)
    app.exit(good ? 0 : 1)
    return
  }

  const backUp = () => void records.backUpNow().catch((error: unknown) => console.error('backup', error))
  window.webContents.once('did-finish-load', backUp)
  setInterval(backUp, BACKUP_EVERY_MS)

  app.on('second-instance', () => {
    if (window?.isMinimized()) window.restore()
    window?.focus()
  })
  let closing = false
  app.on('before-quit', (event) => {
    if (closing) return
    closing = true
    event.preventDefault()
    const last = records
      .backUpNow()
      .then(() => records.close())
      .catch((error: unknown) => console.error('closing', error))
    void Promise.race([last, new Promise((resolve) => setTimeout(resolve, CLOSE_WAIT_MS))]).then(() => {
      printer.close?.()
      app.exit(0)
    })
  })
  app.on('window-all-closed', () => app.quit())
}

/**
 * Two copies of the app would share one printer and one records file, so a second one only brings the first to the front.
 * After a crash Windows counts the dead app as running for a moment. Asking a few times lets the cashier open it again at once.
 */
async function onlyCopy(): Promise<boolean> {
  for (let i = 0; i < 12; i++) {
    if (app.requestSingleInstanceLock()) return true
    await new Promise((resolve) => setTimeout(resolve, 400))
  }
  return false
}

void app.whenReady().then(async () => {
  if (smokeFile !== '' || (await onlyCopy())) await run()
  else app.quit()
})
