import '@fontsource-variable/archivo/standard.css'
import './styles.css'
import { StrictMode, useEffect, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import type { CounterApi, StartData } from '../core/types'
import { Header } from './Header'
import { CounterScreen } from './counter/CounterScreen'
import { CounterSession } from './counter/session'

/** The smallest laptop window the counter is drawn for. */
const LAPTOP = window.matchMedia('(width >= 1024px)')
const onResize = (changed: () => void) => {
  LAPTOP.addEventListener('change', changed)
  return () => LAPTOP.removeEventListener('change', changed)
}

function App({ api, start, session }: { api: CounterApi; start: StartData; session: CounterSession }) {
  useEffect(() => session.connect(), [session])
  const onLaptop = useSyncExternalStore(onResize, () => LAPTOP.matches)
  if (!onLaptop) return <main className="too-small">Open this on a laptop.</main>
  return (
    <div className="app">
      <Header settings={start.settings} onWebsite={api.kind === 'web'} />
      <CounterScreen session={session} items={start.items} />
    </div>
  )
}

function CannotOpen({ reason }: { reason: string }) {
  return (
    <main className="cannot-open" role="alert">
      <h1>The counter could not open</h1>
      <p>{reason}</p>
      <p>Your saved sales have not been changed.</p>
      <button type="button" className="finish" onClick={() => location.reload()}>
        Try again
      </button>
    </main>
  )
}

/** Both the desktop app and the website start here, each with its own way to reach the sales. */
export function startApp(open: () => Promise<CounterApi>): void {
  const element = document.getElementById('root')
  if (!element) throw new Error('The page has no #root.')
  const root = createRoot(element)
  open()
    .then(async (api) => {
      const start = await api.start()
      const session = new CounterSession(api, start.lastSale)
      root.render(
        <StrictMode>
          <App api={api} start={start} session={session} />
        </StrictMode>,
      )
    })
    .catch((error: unknown) => {
      root.render(<CannotOpen reason={error instanceof Error ? error.message : String(error)} />)
    })
}
