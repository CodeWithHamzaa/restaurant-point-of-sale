import Database from 'better-sqlite3'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { CounterService } from '../core/service'
import type { BackupStatus, PrintEvent, Printer, RestoreCandidate, Settings } from '../core/types'
import { UserError } from '../core/validate'
import { SqliteStore } from '../storage/sqliteStore'
import { backUp, backupStatus, prepareRestore, swapIn } from './backup'
import type { BackupJob } from './backup'

/** SQLite's own words mean nothing at the counter. */
export function plainError(error: unknown): Error {
  if (error instanceof Database.SqliteError && /^SQLITE_(NOTADB|CORRUPT)/.test(error.code)) {
    return new UserError('The file with the records is damaged. Restore the newest backup.')
  }
  return error instanceof Error ? error : new Error(String(error))
}

/** The records file with the rules around it. A restore changes the file underneath, and everything else carries on. */
export class Records {
  private open: { store: SqliteStore; service: CounterService } | null = null
  private candidate: RestoreCandidate | null = null
  private backingUp: Promise<BackupStatus> = Promise.resolve({ lastBackupAt: null, lastFile: null, error: null })

  constructor(
    private readonly folder: string,
    private readonly printer: Printer & { stop?(): void },
    private readonly onPrint: (event: PrintEvent) => void,
    private readonly onBackup: (status: BackupStatus) => void,
    private readonly runBackup: (job: BackupJob) => Promise<BackupStatus> = async (job) => backUp(job),
  ) {
    mkdirSync(folder, { recursive: true })
  }

  /** Opens the file on first use. When that fails the next call tries again, so the reason reaches the screen each time. */
  private get opened() {
    if (this.open) return this.open
    const store = this.openStore()
    const service = new CounterService(store, this.printer)
    service.onPrint(this.onPrint)
    this.open = { store, service }
    return this.open
  }

  private openStore(): SqliteStore {
    try {
      return new SqliteStore(this.file)
    } catch (error) {
      throw plainError(error)
    }
  }

  get service(): CounterService {
    return this.opened.service
  }

  private get file(): string {
    return join(this.folder, 'counter.db')
  }
  private get copy(): string {
    return join(this.folder, 'restore.db')
  }

  /** One at a time, because two would write the same file. */
  backUpNow(): Promise<BackupStatus> {
    this.backingUp = this.backingUp.then(async () => {
      const { store, service } = this.opened
      const { backupFolder } = await store.getSettings()
      const status = await this.runBackup({ records: this.file, folder: backupFolder, day: await service.today() })
      this.onBackup(status)
      return status
    })
    const result = this.backingUp
    this.backingUp = result.catch(() => ({ lastBackupAt: null, lastFile: null, error: null }))
    return result
  }

  async backupStatus(): Promise<BackupStatus> {
    return backupStatus((await this.opened.store.getSettings()).backupFolder)
  }

  checkRestore(path: string): RestoreCandidate {
    this.candidate = null
    this.candidate = prepareRestore(path, this.copy)
    return this.candidate
  }

  /** Only the file that was just chosen and checked can be restored. */
  async restore(path: string, now = new Date()): Promise<void> {
    if (!this.candidate || this.candidate.path !== path) throw new UserError('Choose the backup file again.')
    await this.backingUp
    let here: Settings | null = null
    if (this.open) {
      await this.open.service.printsDone()
      // Damaged records may open and still have no readable settings. A backup must be able to replace them all the same.
      here = await this.open.store.getSettings().catch(() => null)
      this.open.store.close()
      this.open = null
    }
    const stamp = now.toISOString().slice(0, 19).replace(/[:T]/g, '-')
    swapIn(this.copy, this.file, join(this.folder, `before-restore-${stamp}.db`))
    this.candidate = null
    // The printer and the backup folder belong to this laptop, not to the one the backup came from.
    if (here) {
      const { store } = this.opened
      const { printerName, backupFolder } = here
      const restored = await store.getSettings()
      await store.saveSettings({ ...restored, printerName: printerName || restored.printerName, backupFolder: backupFolder || restored.backupFolder })
    }
  }

  async close(): Promise<void> {
    if (!this.open) return
    // A slip that cannot print now is taken back from Windows, or it would come out on another day.
    this.printer.stop?.()
    await this.open.service.printsDone()
    await this.backingUp
    this.open.store.close()
    this.open = null
  }
}
