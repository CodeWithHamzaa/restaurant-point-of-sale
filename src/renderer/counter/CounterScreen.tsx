import { useEffect, useSyncExternalStore } from 'react'
import { readKey } from '../../core/keys'
import { rupees } from '../../core/money'
import { isEmpty, orderTotal } from '../../core/order'
import type { MenuItem } from '../../core/types'
import { ItemKeys } from './ItemKeys'
import { LastOrder } from './LastOrder'
import { Pad } from './Pad'
import { ReceiptSlot } from './ReceiptSlot'
import { Ticket } from './Ticket'
import { Unprinted } from './Unprinted'
import type { CounterSession } from './session'

/** Keys work wherever the focus is. Enter always finishes the order, and Space presses a focused button. */
function useCounterKeys(session: CounterSession, items: readonly MenuItem[]): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return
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

export function CounterScreen({ session, items, showsPaper }: { session: CounterSession; items: readonly MenuItem[]; showsPaper: boolean }) {
  const state = useSyncExternalStore(session.subscribe, session.getState)
  useCounterKeys(session, items)
  const total = rupees(orderTotal(state.order.lines))

  return (
    <main
      className="counter"
      data-paper={showsPaper || undefined}
      // A click must not take the focus, or the next key press would have two meanings.
      onMouseDown={(event) => event.preventDefault()}
    >
      <div className="counter-keys">
        <ItemKeys items={items.filter((item) => !item.hidden)} press={session.press} />
        <Pad press={session.press} canUndo={!isEmpty(state.order)} />
      </div>
      <div className="counter-foot">
        <LastOrder state={state} press={session.press} showsPaper={showsPaper} />
        <Unprinted receipts={state.unprinted} session={session} />
      </div>
      <div className="counter-ticket">
        <Ticket state={state} />
        <button type="button" className="finish-key" aria-label={`Finish order, ${total}, Enter key`} onClick={() => session.press({ type: 'finish' })}>
          Finish order <kbd>Enter</kbd>
        </button>
      </div>
      {showsPaper && <ReceiptSlot paper={state.paper} />}
    </main>
  )
}
