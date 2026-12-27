import { useEffect, useState } from 'react'
import { businessDayOf, dayLabel, timeLabel } from '../core/businessDay'
import type { Settings } from '../core/types'
import { Logo } from './Logo'

function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

/** The day is shown because a wrong laptop clock files sales under the wrong day. */
export function Header({ settings, onWebsite }: { settings: Settings; onWebsite: boolean }) {
  const now = useNow()
  return (
    <header className="top">
      {onWebsite && <Logo />}
      <h1 className="top-name">{settings.restaurantName}</h1>
      {onWebsite && <p className="top-note">Sample data. Your orders stay in this browser.</p>}
      <p className="top-time">
        {dayLabel(businessDayOf(now, settings.dayStartMinutes))} <strong>{timeLabel(now)}</strong>
      </p>
    </header>
  )
}
