import type { CounterKey } from '../../core/keys'

const FIRST = ['1', '2', '3', '4', '5']
const SECOND = ['6', '7', '8', '9', '0']

/** How many, for the mouse. The two keys on the right take things back. */
export function Pad({ press, canUndo }: { press: (key: CounterKey) => void; canUndo: boolean }) {
  const digits = (row: string[]) =>
    row.map((digit) => (
      <button key={digit} type="button" className="steel-key pad-digit" onClick={() => press({ type: 'digit', digit })}>
        {digit}
      </button>
    ))
  return (
    <div className="pad" role="group" aria-label="Quantity and corrections">
      {digits(FIRST)}
      <button type="button" className="steel-key pad-word" aria-label="Remove last, Backspace key" disabled={!canUndo} onClick={() => press({ type: 'back' })}>
        Remove <kbd>Backspace</kbd>
      </button>
      {digits(SECOND)}
      <button type="button" className="steel-key pad-word" aria-label="Clear order, Escape key" disabled={!canUndo} onClick={() => press({ type: 'clear' })}>
        Clear <kbd>Esc</kbd>
      </button>
    </div>
  )
}
