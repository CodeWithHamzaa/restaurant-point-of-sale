import { useRef } from 'react'
import type { CounterKey } from '../../core/keys'
import { rupees } from '../../core/money'
import { PaperView } from '../paper/PaperView'
import type { CounterState } from './session'

/** The order just finished, and its receipt where there is no room to keep the paper in view. */
export function LastOrder({ state, press, showsPaper }: { state: CounterState; press: (key: CounterKey) => void; showsPaper: boolean }) {
  const slip = useRef<HTMLDialogElement>(null)
  const { last, justSaved, paper } = state
  return (
    <div className="last-order">
      <p key={last?.id} role="status" className="last-order-text" data-saved={justSaved || undefined}>
        {last === null ? (
          'No orders yet'
        ) : (
          <>
            <strong>
              Order {last.orderNo}
              {justSaved && ' saved'}
            </strong>
            <span className="sr-only">, </span>
            <span>{rupees(last.total)}</span>
          </>
        )}
      </p>
      {showsPaper && (
        <button type="button" className="steel-key last-order-key see-receipt" disabled={!paper} onClick={() => slip.current?.showModal()}>
          See receipt
        </button>
      )}
      <button type="button" className="steel-key last-order-key" aria-label="Reprint last receipt, slash key" disabled={!last} onClick={() => press({ type: 'reprint' })}>
        Reprint <kbd>/</kbd>
      </button>
      {showsPaper && (
        <dialog ref={slip} className="slip" aria-label="Receipt" onClick={(event) => event.target === event.currentTarget && slip.current?.close()}>
          <div className="slip-body">
            {paper && <PaperView paper={paper.paper} />}
            <button type="button" className="finish-key" onClick={() => slip.current?.close()}>
              Back to orders
            </button>
          </div>
        </dialog>
      )}
    </div>
  )
}
