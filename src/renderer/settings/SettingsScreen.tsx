import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { CounterApi, MenuItem, PaperWidth, PrintEvent, Settings } from '../../core/types'
import { WAIT_LINES } from '../../core/urduLines'
import { Dialog } from '../Dialog'
import { messageOf } from '../counter/session'
import { WHAT_TO_DO } from '../printProblems'
import { useData } from '../useData'
import { Backup } from './Backup'
import { ItemList } from './ItemList'
import { PictureField } from './PictureField'

type Field = 'restaurantName' | 'phone' | 'waitMinutes' | 'picture' | 'paperWidth' | 'printerName' | 'dayStartMinutes' | 'backupFolder'
/** Per field: why it was not saved, or 'saved' for the one saved last. */
type Answers = Partial<Record<Field, { problem: string } | 'saved'>>

const hourLabel = (minutes: number): string => {
  const h = Math.floor(minutes / 60)
  return `${h % 12 || 12}:${String(minutes % 60).padStart(2, '0')} ${h < 12 ? 'in the morning' : 'at noon'}`
}
const HOURS = Array.from({ length: 13 }, (_, h) => h * 60)
const startLabel = (minutes: number): string => (minutes === 0 ? 'Midnight' : hourLabel(minutes))

/** Keeps what is being typed, and saves on Enter or on leaving the field. */
function TextField({ id, value, forget, save }: { id: Field; value: string; forget: () => void; save: (text: string) => Promise<Settings | null> }) {
  const [text, setText] = useState(value)
  const keep = async () => {
    // Back to what is stored: nothing to save, and an older complaint no longer holds.
    if (text === value) return forget()
    const saved = await save(text)
    // Shows the text as it was stored, tidied, unless the person has typed on.
    if (saved) setText((now) => (now === text ? String(saved[id]) : now))
  }
  return (
    <input
      id={id}
      autoComplete="off"
      value={text}
      aria-describedby={`${id}-answer`}
      onChange={(event) => setText(event.target.value)}
      onBlur={() => void keep()}
      onKeyDown={(event) => event.key === 'Enter' && void keep()}
    />
  )
}

function Printer({ api, settings, save }: { api: CounterApi; settings: Settings; save: (change: Partial<Settings>, field: Field) => void }) {
  const { desktop } = api
  const { data: printers, error } = useData<string[]>('printers', async () => (desktop ? desktop.listPrinters() : []))
  const [test, setTest] = useState<PrintEvent['result'] | 'printing' | null>(null)
  useEffect(() => api.onPrint(({ subject, result }) => subject.kind === 'test' && setTest(result)), [api])
  if (!desktop) return <p className="field-help">This website has no printer. The desktop app lists the laptop's printers here.</p>
  const missing = settings.printerName !== '' && printers !== null && !printers.includes(settings.printerName)
  return (
    <>
      <div className="field-pair">
        <select id="printerName" value={settings.printerName} onChange={(event) => save({ printerName: event.target.value }, 'printerName')}>
          <option value="">None chosen</option>
          {missing && <option value={settings.printerName}>{settings.printerName} (not found)</option>}
          {printers?.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <button
          type="button"
          className="key"
          disabled={settings.printerName === '' || test === 'printing'}
          onClick={() => {
            setTest('printing')
            desktop.printTest().catch((problem: unknown) => setTest({ ok: false, problem: 'failed', detail: messageOf(problem) }))
          }}
        >
          Print a test
        </button>
      </div>
      {printers?.length === 0 && <p className="field-help">Windows has no printers yet. Add the receipt printer in Windows first.</p>}
      {error !== null && <p className="problem">{error}</p>}
      {test !== null && (
        <p className={test === 'printing' || test.ok ? 'field-help' : 'problem'} role="status">
          {test === 'printing' ? 'Printing a test' : test.ok ? 'The test is printed.' : WHAT_TO_DO[test.problem]}
        </p>
      )}
    </>
  )
}

interface SettingsProps {
  api: CounterApi
  settings: Settings
  items: readonly MenuItem[]
  onSettings: (settings: Settings) => void
  onItems: (items: MenuItem[]) => void
  onSaving: (save: Promise<boolean>) => void
}

export function SettingsScreen({ api, settings, items, onSettings, onItems, onSaving }: SettingsProps) {
  const [answers, setAnswers] = useState<Answers>({})
  const [asking, setAsking] = useState(false)
  /** The settings as last stored. Saves run one after another from here, so a quick second change cannot undo the first. */
  const stored = useRef(Promise.resolve(settings))

  const save = (change: Partial<Settings>, field: Field): Promise<Settings | null> => {
    const before = stored.current
    const saving = before.then((latest) => api.saveSettings({ ...latest, ...change }))
    stored.current = saving.catch(() => before)
    const answer = (result: { problem: string } | 'saved') =>
      setAnswers((old) => ({ ...Object.fromEntries(Object.entries(old).filter(([, other]) => other !== 'saved')), [field]: result }))
    const done = saving.then(
      (saved) => {
        onSettings(saved)
        answer('saved')
        return saved
      },
      (problem: unknown) => {
        answer({ problem: messageOf(problem) })
        return null
      },
    )
    onSaving(done.then((saved) => saved !== null))
    return done
  }
  const forget = (id: Field) => () => setAnswers((old) => (old[id] === undefined || old[id] === 'saved' ? old : { ...old, [id]: undefined }))
  const problemOf = (id: Field): string | null => {
    const answer = answers[id]
    return answer === undefined || answer === 'saved' ? null : answer.problem
  }
  const field = (id: Field, label: string, input: ReactNode, help?: string) => (
    <div className="field">
      {/* A row of buttons has no single control for a label to point at. */}
      {id === 'paperWidth' || id === 'picture' ? <strong>{label}</strong> : <label htmlFor={id}>{label}</label>}
      <p id={`${id}-answer`} className="field-answer" role="status">
        {answers[id] === 'saved' && 'Saved'}
      </p>
      {input}
      {problemOf(id) !== null && (
        <p className="problem" role="alert">
          {problemOf(id)}
        </p>
      )}
      {help !== undefined && <p className="field-help">{help}</p>}
    </div>
  )

  return (
    <main className="settings">
      <ItemList api={api} items={items} onItems={onItems} />
      <section className="panel settings-shop" aria-label="Restaurant">
        <h2 className="panel-title">Restaurant</h2>
        {field('restaurantName', 'Name', <TextField id="restaurantName" value={settings.restaurantName} forget={forget('restaurantName')} save={(text) => save({ restaurantName: text }, 'restaurantName')} />)}
        {field('phone', 'Phone', <TextField id="phone" value={settings.phone} forget={forget('phone')} save={(text) => save({ phone: text }, 'phone')} />, 'Both are printed at the bottom of the receipt.')}
        {field(
          'picture',
          'Picture on the receipt',
          <PictureField picture={settings.picture} save={(picture) => void save({ picture }, 'picture')} />,
          'It lies faintly behind the order.',
        )}
        {field(
          'dayStartMinutes',
          'Business day starts at',
          <select id="dayStartMinutes" value={settings.dayStartMinutes} onChange={(event) => void save({ dayStartMinutes: Number(event.target.value) }, 'dayStartMinutes')}>
            {!HOURS.includes(settings.dayStartMinutes) && <option value={settings.dayStartMinutes}>{hourLabel(settings.dayStartMinutes)}</option>}
            {HOURS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {startLabel(minutes)}
              </option>
            ))}
          </select>,
          'Sales before this time count for the night before. A change only touches new sales.',
        )}
        {field(
          'waitMinutes',
          'Waiting time on the receipt',
          <select id="waitMinutes" value={settings.waitMinutes} onChange={(event) => void save({ waitMinutes: Number(event.target.value) }, 'waitMinutes')}>
            <option value={0}>Not printed</option>
            {Object.keys(WAIT_LINES).map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} minutes
              </option>
            ))}
          </select>,
        )}
        {settings.waitMinutes !== 0 && (
          <p className="field-urdu" lang="ur" dir="rtl">
            {WAIT_LINES[settings.waitMinutes]?.text}
          </p>
        )}
        {field(
          'paperWidth',
          'Receipt paper',
          <div className="choice" role="group" aria-label="Receipt paper">
            {([58, 80] satisfies PaperWidth[]).map((width) => (
              <button key={width} type="button" aria-pressed={settings.paperWidth === width} onClick={() => void save({ paperWidth: width }, 'paperWidth')}>
                {width} mm
              </button>
            ))}
          </div>,
        )}
        {field('printerName', 'Receipt printer', <Printer api={api} settings={settings} save={(change, id) => void save(change, id)} />)}
        {api.desktop && <Backup desktop={api.desktop} settings={settings} save={(backupFolder) => save({ backupFolder }, 'backupFolder')} />}
        {api.web && (
          <div className="field">
            <button type="button" className="key settings-reset" onClick={() => setAsking(true)}>
              Start again with new sample data
            </button>
          </div>
        )}
      </section>
      {asking && (
        <Dialog title="Start again?" onClose={() => setAsking(false)}>
          <p>Your orders, items and settings on this website are removed from this browser, and new sample data takes their place.</p>
          <div className="dialog-do">
            <button type="button" className="key" autoFocus onClick={() => setAsking(false)}>
              Keep my data
            </button>
            <button type="button" className="strong" onClick={() => void api.web?.resetSampleData()}>
              Start again
            </button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
