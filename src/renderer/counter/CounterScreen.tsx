import { useLayoutEffect, useSyncExternalStore } from 'react'
import { readKey } from '../../core/keys'
import { rupees } from '../../core/money'
import { isEmpty, orderTotal } from '../../core/order'
import type { MenuItem } from '../../core/types'
import { ItemKeys } from './ItemKeys'
import { LastOrder } from './LastOrder'
import { Pad } from './Pad'
import { Ticket } from './Ticket'
import { Unprinted } from './Unprinted'
import type { CounterSession } from './session'

/** Keys work wherever the focus is. Enter always finishes the order, and Space presses a focused button. */
function useCounterKeys(session: CounterSession, items: readonly MenuItem[]): void {
  // Before the screen is painted, so a key pressed the moment it appears is not lost.
  useLayoutEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const key = readKey(event, items)
      if (!key) return
      event.preventDefault()
      // A held or stuck key counts once, except Backspace.
      if (event.repeat && key.type !== 'back') return
      session.press(key)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [session, items])
}

export function CounterScreen({ session, items }: { session: CounterSession; items: readonly MenuItem[] }) {
  const state = useSyncExternalStore(session.subscribe, session.getState)
  useCounterKeys(session, items)
  const total = rupees(orderTotal(state.order.lines))
  const nothingToUndo = isEmpty(state.order)

  return (
    <main
      className="counter"
      // A click must not take the focus, or the next key press would have two meanings.
      onMouseDown={(event) => event.preventDefault()}
    >
      <div className="counter-left">
        <ItemKeys items={items.filter((item) => !item.hidden)} press={session.press} />
        <Pad press={session.press} />
        <div className="counter-foot">
          <LastOrder state={state} press={session.press} />
          <Unprinted receipts={state.unprinted} session={session} />
        </div>
      </div>
      <div className="counter-right">
        <Ticket state={state} />
        <div className="undo">
          <button type="button" className="key" aria-label="Remove last, Backspace key" disabled={nothingToUndo} onClick={() => session.press({ type: 'back' })}>
            Remove last <kbd>Backspace</kbd>
          </button>
          <button type="button" className="key" aria-label="Clear order, Escape key" disabled={nothingToUndo} onClick={() => session.press({ type: 'clear' })}>
            Clear <kbd>Esc</kbd>
          </button>
        </div>
        <button type="button" className="finish" aria-label={`Finish order, ${total}, Enter key`} onClick={() => session.press({ type: 'finish' })}>
          Finish order <kbd>Enter</kbd>
        </button>
      </div>
    </main>
  )
}
