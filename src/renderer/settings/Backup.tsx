import { useEffect, useState } from 'react'
import { addDays, businessDayOf, dayLabel, timeLabel } from '../../core/businessDay'
import type { BackupStatus, DesktopApi, RestoreCandidate, Settings } from '../../core/types'
import { Dialog } from '../Dialog'
import { messageOf } from '../counter/session'
import { useData } from '../useData'

function whenLabel(at: number): string {
  const day = businessDayOf(at, 0)
  const today = businessDayOf(Date.now(), 0)
  return `${day === today ? 'Today' : day === addDays(today, -1) ? 'Yesterday' : dayLabel(day)}, ${timeLabel(at)}`
}

/** Also shown when the records are damaged and nothing else can open. */
export function RestoreButton({ desktop }: { desktop: Pick<DesktopApi, 'chooseRestoreFile' | 'restore'> }) {
  const [found, setFound] = useState<RestoreCandidate | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const run = async (work: () => Promise<void>) => {
    setProblem(null)
    setBusy(true)
    try {
      await work()
    } catch (error) {
      setFound(null)
      setProblem(messageOf(error))
    }
    setBusy(false)
  }
  return (
    <>
      <button type="button" className="key" disabled={busy} onClick={() => void run(async () => setFound(await desktop.chooseRestoreFile()))}>
        Restore a backup
      </button>
      {problem !== null && (
        <p className="problem" role="alert">
          {problem}
        </p>
      )}
      {found && (
        <Dialog title="Restore this backup?" onClose={() => !busy && setFound(null)}>
          <p>
            {found.firstDay === null || found.lastDay === null
              ? 'It has no orders in it.'
              : `It has ${found.sales} ${found.sales === 1 ? 'order' : 'orders'}, ${found.firstDay === found.lastDay ? `all of ${dayLabel(found.firstDay)}` : `from ${dayLabel(found.firstDay)} to ${dayLabel(found.lastDay)}`}.`}
          </p>
          <p>It takes the place of the orders, items and settings on this laptop. Orders made after this backup are not in it. The present records are moved aside and kept.</p>
          <div className="dialog-do">
            <button type="button" className="key" autoFocus disabled={busy} onClick={() => setFound(null)}>
              Keep the present records
            </button>
            <button
              type="button"
              className="strong"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await desktop.restore(found.path)
                  location.reload()
                })
              }
            >
              Restore
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}

interface BackupProps {
  desktop: DesktopApi
  settings: Settings
  /** Stores the folder. Null when it was refused. */
  save: (backupFolder: string) => Promise<Settings | null>
}

export function Backup({ desktop, settings, save }: BackupProps) {
  const { data: first } = useData('backup', () => desktop.backupStatus())
  const [latest, setLatest] = useState<BackupStatus | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => desktop.onBackup(setLatest), [desktop])
  const status = latest ?? first
  const run = async (work: () => Promise<unknown>) => {
    setProblem(null)
    setBusy(true)
    try {
      await work()
    } catch (error) {
      setProblem(messageOf(error))
    }
    setBusy(false)
  }
  const choose = async () => {
    const folder = await desktop.chooseBackupFolder()
    if (folder !== null && (await save(folder))) await desktop.backupNow()
  }
  const trouble = problem ?? status?.error ?? null
  return (
    <div className="field backup">
      <strong>Daily backup</strong>
      <p className="field-help" role="status">
        {settings.backupFolder === ''
          ? 'Not on yet. Choose a folder, best on a USB stick that stays in the laptop.'
          : status?.lastBackupAt
            ? `Last backup: ${whenLabel(status.lastBackupAt)}`
            : 'No backup yet.'}
      </p>
      {settings.backupFolder !== '' && <p className="backup-folder">{settings.backupFolder}</p>}
      {trouble !== null && (
        <p className="problem" role="alert">
          {trouble}
        </p>
      )}
      <div className="backup-do">
        <button type="button" className="key" disabled={busy} onClick={() => void run(choose)}>
          {settings.backupFolder === '' ? 'Choose a folder' : 'Change folder'}
        </button>
        {settings.backupFolder !== '' && (
          <button type="button" className="key" disabled={busy} onClick={() => void run(() => desktop.backupNow())}>
            {busy ? 'Working' : 'Back up now'}
          </button>
        )}
        <RestoreButton desktop={desktop} />
      </div>
    </div>
  )
}
