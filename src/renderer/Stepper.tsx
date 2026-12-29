import { useEffectEvent, useLayoutEffect } from 'react'
import { dialogIsOpen } from './Dialog'

const Arrow = ({ flip }: { flip?: boolean }) => (
  <svg viewBox="0 0 20 20" aria-hidden="true" transform={flip ? 'scale(-1 1)' : undefined}>
    <path d="M13 3L6 10l7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

interface StepperProps {
  /** 'day' or 'month', for the button names. */
  unit: string
  label: string
  back: (() => void) | null
  forward: (() => void) | null
}

/** One day or month at a time, by its buttons or the left and right arrow keys. */
export function Stepper({ unit, label, back, forward }: StepperProps) {
  const step = useEffectEvent((event: KeyboardEvent) => {
    const typing = event.target instanceof HTMLInputElement && event.target.value !== ''
    if (typing || event.ctrlKey || event.altKey || event.metaKey || dialogIsOpen()) return
    if (event.key === 'ArrowLeft') back?.()
    else if (event.key === 'ArrowRight') forward?.()
  })
  useLayoutEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => step(event)
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
  return (
    <div className="stepper">
      <button type="button" className="key" aria-label={`Earlier ${unit}`} disabled={!back} onClick={() => back?.()}>
        <Arrow />
      </button>
      <strong aria-live="polite">{label}</strong>
      <button type="button" className="key" aria-label={`Later ${unit}`} disabled={!forward} onClick={() => forward?.()}>
        <Arrow flip />
      </button>
    </div>
  )
}
