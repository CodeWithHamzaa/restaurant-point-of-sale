import { useEffect, useState } from 'react'
import { businessDayOf, dayLabel, timeLabel } from '../core/businessDay'
import type { Settings } from '../core/types'
import { Logo } from './Logo'

export type Screen = 'counter' | 'orders' | 'reports' | 'settings'

export const SCREENS: readonly { screen: Screen; name: string; key: string }[] = [
  { screen: 'counter', name: 'Counter', key: 'F1' },
  { screen: 'orders', name: 'Orders', key: 'F2' },
  { screen: 'reports', name: 'Reports', key: 'F3' },
  { screen: 'settings', name: 'Settings', key: 'F4' },
]

function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

interface HeaderProps {
  settings: Settings
  onWebsite: boolean
  screen: Screen
  go: (screen: Screen) => void
  backupFails: boolean
}

/** The day is shown because a wrong laptop clock files sales under the wrong day. */
export function Header({ settings, onWebsite, screen, go, backupFails }: HeaderProps) {
  const now = useNow()
  return (
    <header className="top">
      {onWebsite && <Logo />}
      <div className="top-title">
        <h1 className="top-name">{settings.restaurantName}</h1>
        {onWebsite && <p className="top-note">Sample data. Your orders stay in this browser.</p>}
      </div>
      {/* A click must not leave the focus here, where the next Enter would belong to this button and not to the order. */}
      <nav className="top-nav" aria-label="Screens" onMouseDown={(event) => event.preventDefault()}>
        {SCREENS.map((s) => (
          <button key={s.screen} type="button" aria-current={s.screen === screen ? 'page' : undefined} aria-label={`${s.name}, ${s.key} key${s.screen === 'settings' && backupFails ? ', the backup does not work' : ''}`} onClick={() => go(s.screen)}>
            {s.name} <kbd>{s.key}</kbd>
            {s.screen === 'settings' && backupFails && <span className="top-mark">No backup</span>}
          </button>
        ))}
      </nav>
      <p className="top-time">
        <span>{dayLabel(businessDayOf(now, settings.dayStartMinutes))}</span> <strong>{timeLabel(now)}</strong>
      </p>
    </header>
  )
}
