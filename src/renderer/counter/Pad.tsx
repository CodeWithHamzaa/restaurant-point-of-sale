import type { CounterKey } from '../../core/keys'

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']

/** How many, for the mouse, in the same order as the keyboard's top row. */
export function Pad({ press }: { press: (key: CounterKey) => void }) {
  return (
    <div className="pad" role="group" aria-label="Quantity">
      {DIGITS.map((digit) => (
        <button key={digit} type="button" className="key" onClick={() => press({ type: 'digit', digit })}>
          {digit}
        </button>
      ))}
    </div>
  )
}
