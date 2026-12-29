import type { CounterKey } from '../../core/keys'
import { rupees } from '../../core/money'
import type { CounterState } from './session'

export function LastOrder({ state, press }: { state: CounterState; press: (key: CounterKey) => void }) {
  const { last, justSaved } = state
  return (
    <div className="last">
      <button type="button" className="key last-reprint" aria-label="Reprint last receipt, slash key" disabled={!last || last.cancelledAt !== null} onClick={() => press({ type: 'reprint' })}>
        Reprint <kbd>/</kbd>
      </button>
      <p key={last?.id} role="status" className="last-text" data-saved={justSaved || undefined}>
        {last === null ? (
          'No orders yet'
        ) : (
          <>
            {justSaved && (
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M3 11l5 5L17 5" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
            <strong>{justSaved ? `Order ${last.orderNo} saved` : `${last.cancelledAt === null ? 'Last order' : 'Cancelled order'} ${last.orderNo}`}</strong>
            <span className="sr-only">, </span>
            <span>{rupees(last.total)}</span>
          </>
        )}
      </p>
    </div>
  )
}
