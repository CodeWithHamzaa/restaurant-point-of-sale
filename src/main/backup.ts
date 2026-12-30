import { closeSync, copyFileSync, existsSync, fsyncSync, openSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import type { BackupStatus, RestoreCandidate } from '../core/types'
import { UserError } from '../core/validate'
import { APPLICATION_ID, SqliteStore } from '../storage/sqliteStore'
import Database from 'better-sqlite3'

/** Days of backups to keep. Older ones are removed, and only files with our own name. */
const KEEP = 60
const NAME = /^tez-counter-\d{4}-\d{2}-\d{2}\.db$/

const backupsIn = (folder: string): string[] => readdirSync(folder).filter((name) => NAME.test(name)).sort()

export function removeDatabase(path: string): void {
  for (const end of ['', '-wal', '-shm', '-journal']) rmSync(path + end, { force: true })
}

/** Reaches the disk before the file is trusted, so a pulled USB stick cannot leave half a file under a good name. */
function flush(path: string): void {
  const file = openSync(path, 'r+')
  try {
    fsyncSync(file)
  } finally {
    closeSync(file)
  }
}

/** Opens a copy of a backup, checks all of it, and says what is inside. Throws when it is not a sound backup of this app. */
function inspect(path: string): Omit<RestoreCandidate, 'path'> {
  let db: Database.Database | undefined
  try {
    db = new Database(path)
    if (db.pragma('application_id', { simple: true }) !== APPLICATION_ID) throw new UserError('This file is not a backup of Tez Counter.')
    // One file and nothing beside it, so it can be copied by hand.
    db.pragma('journal_mode = DELETE')
    if (db.pragma('integrity_check', { simple: true }) !== 'ok') throw new UserError('This backup is damaged. Choose another day.')
    const row = db.prepare('SELECT count(*) AS sales, min(business_day) AS firstDay, max(business_day) AS lastDay FROM sales').get()
    return row as Omit<RestoreCandidate, 'path'>
  } catch (error) {
    if (error instanceof UserError) throw error
    throw new UserError('This file is not a backup of Tez Counter, or it is damaged.')
  } finally {
    db?.close()
  }
}

/** One file for each business day in the chosen folder. */
export async function backUp(store: SqliteStore, folder: string, day: string): Promise<BackupStatus> {
  if (folder === '') return { lastBackupAt: null, lastFile: null, error: null }
  const target = join(folder, `tez-counter-${day}.db`)
  const part = `${target}.part`
  try {
    if (!existsSync(folder)) throw new UserError('The backup folder is gone. Plug in the USB stick, or choose another folder.')
    removeDatabase(part)
    await store.db.backup(part)
    // Checked before it takes the place of an older good one.
    inspect(part)
    flush(part)
    renameSync(part, target)
    for (const old of backupsIn(folder).slice(0, -KEEP)) rmSync(join(folder, old), { force: true })
    return backupStatus(folder)
  } catch (error) {
    try {
      removeDatabase(part)
    } catch {
      // The folder may be gone altogether.
    }
    return { ...backupStatus(folder), error: error instanceof UserError ? error.message : `The backup could not be written: ${error instanceof Error ? error.message : String(error)}` }
  }
}

export function backupStatus(folder: string): BackupStatus {
  try {
    const last = folder === '' ? undefined : backupsIn(folder).at(-1)
    if (last === undefined) return { lastBackupAt: null, lastFile: null, error: null }
    return { lastBackupAt: statSync(join(folder, last)).mtimeMs, lastFile: last, error: null }
  } catch {
    return { lastBackupAt: null, lastFile: null, error: 'The backup folder is gone. Plug in the USB stick, or choose another folder.' }
  }
}

/** Works on a copy beside the records, so the backup itself is never opened for writing. */
export function prepareRestore(path: string, copy: string): RestoreCandidate {
  removeDatabase(copy)
  try {
    copyFileSync(path, copy)
    const found = inspect(copy)
    // Also proves that this version of the app can read it.
    new SqliteStore(copy).close()
    flush(copy)
    return { path, ...found }
  } catch (error) {
    removeDatabase(copy)
    throw error
  }
}

/** Puts the checked copy in place of the records. The records are moved aside, never deleted. */
export function swapIn(copy: string, records: string, aside: string): void {
  // Whatever is still in the side files belongs to the records, so they move together.
  const moved: [string, string][] = []
  try {
    for (const end of ['', '-wal', '-shm']) {
      if (!existsSync(records + end)) continue
      renameSync(records + end, aside + end)
      moved.push([records + end, aside + end])
    }
    renameSync(copy, records)
  } catch (error) {
    for (const [from, to] of moved) renameSync(to, from)
    throw error
  }
}
