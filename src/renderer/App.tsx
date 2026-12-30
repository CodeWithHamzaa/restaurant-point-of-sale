import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { businessDayOf } from '../core/businessDay'
import type { CounterApi, StartData } from '../core/types'
import { dialogIsOpen } from './Dialog'
import { Header, SCREENS } from './Header'
import type { Screen } from './Header'
import { CounterScreen } from './counter/CounterScreen'
import { Unprinted } from './counter/Unprinted'
import type { CounterSession } from './counter/session'
import { OrdersScreen } from './orders/OrdersScreen'
import { ReportsScreen } from './reports/ReportsScreen'
import { SettingsScreen } from './settings/SettingsScreen'

/** The smallest laptop window the screens are drawn for. */
const LAPTOP = window.matchMedia('(width >= 1024px)')
const onResize = (changed: () => void) => {
  LAPTOP.addEventListener('change', changed)
  return () => LAPTOP.removeEventListener('change', changed)
}

/** Where the person is. `today` is read when a screen opens, so a screen never changes day under a hand. */
interface Place {
  screen: Screen
  today: string
  /** A day another screen asked for. */
  day?: string
}

export function App({ api, start, session }: { api: CounterApi; start: StartData; session: CounterSession }) {
  useEffect(() => session.connect(), [session])
  const onLaptop = useSyncExternalStore(onResize, () => LAPTOP.matches)
  const { last, unprinted } = useSyncExternalStore(session.subscribe, session.getState)
  const [settings, setSettings] = useState(start.settings)
  const [items, setItems] = useState(start.items)
  const [place, setPlace] = useState<Place>({ screen: 'counter', today: start.today })
  // A backup that fails for weeks without a word is no backup, so Settings is marked until it works.
  const [backupFails, setBackupFails] = useState(false)
  useEffect(() => api.desktop?.onBackup((status) => setBackupFails(status.error !== null)), [api])
  const page = useRef<HTMLDivElement>(null)
  /** A settings change on its way to the store. False means it was refused. */
  const saving = useRef<Promise<boolean> | null>(null)

  const go = (screen: Screen, day?: string) => {
    // Leaving a field saves it, also when a function key changes the screen.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    const open = () => setPlace({ screen, today: businessDayOf(Date.now(), settings.dayStartMinutes), day })
    // A refused value keeps the person on Settings once, so they see why. The next press leaves.
    if (saving.current) void saving.current.then((ok) => ok && open())
    else open()
  }
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (dialogIsOpen() || event.ctrlKey || event.altKey || event.metaKey) return
    const target = event.key === 'Escape' && place.screen !== 'counter' ? 'counter' : SCREENS.find((s) => s.key === event.key)?.screen
    if (!target) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (!event.repeat && target !== place.screen) go(target)
  })
  // Before the screen is painted, so a key pressed the moment it appears is not lost.
  useLayoutEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event)
    window.addEventListener('keydown', listener, true)
    return () => window.removeEventListener('keydown', listener, true)
  }, [])
  const onSaving = (save: Promise<boolean>) => {
    saving.current = save
    void save.then(() => {
      if (saving.current === save) saving.current = null
    })
  }
  // The keyboard follows to the new screen, unless a field there already took the focus.
  useEffect(() => {
    if (place.screen !== 'counter' && !page.current?.contains(document.activeElement)) page.current?.focus()
  }, [place])

  if (!onLaptop) return <main className="too-small">Open this on a laptop.</main>
  return (
    <div className="app">
      <Header settings={settings} onWebsite={api.kind === 'web'} screen={place.screen} go={go} backupFails={backupFails} />
      {place.screen === 'counter' ? (
        <CounterScreen session={session} items={items} />
      ) : (
        <div className="page" ref={page} tabIndex={-1}>
          {place.screen === 'orders' && <OrdersScreen api={api} session={session} today={place.today} firstDay={place.day ?? place.today} newest={last?.id ?? ''} />}
          {place.screen === 'reports' && <ReportsScreen api={api} today={place.today} newest={last?.id ?? ''} showOrders={(day) => go('orders', day)} />}
          {place.screen === 'settings' && <SettingsScreen api={api} settings={settings} items={items} onSettings={setSettings} onItems={setItems} onSaving={onSaving} />}
          {unprinted.length > 0 && (
            <div className="page-trouble">
              <Unprinted receipts={unprinted} session={session} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
