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

/** The shop sign. The day is shown because a wrong laptop clock files sales under the wrong day. */
export function Header({ settings, showLogo }: { settings: Settings; showLogo: boolean }) {
  const now = useNow()
  return (
    <header className="sign">
      <div className="sign-board">
        {showLogo && <Logo />}
        <h1 className="sign-name">{settings.restaurantName}</h1>
        <p className="sign-time">
          <span>{dayLabel(businessDayOf(now, settings.dayStartMinutes))}</span>
          <strong>{timeLabel(now)}</strong>
        </p>
      </div>
      <div className="awning" aria-hidden="true" />
    </header>
  )
}
