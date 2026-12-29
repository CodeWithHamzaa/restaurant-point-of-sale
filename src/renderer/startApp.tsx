import '@fontsource-variable/archivo/standard.css'
import './styles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import type { CounterApi } from '../core/types'
import { App } from './App'
import { CounterSession } from './counter/session'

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
