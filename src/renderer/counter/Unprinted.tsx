import { WHAT_TO_DO } from '../printProblems'
import type { CounterSession, UnprintedReceipt } from './session'

/** One receipt at a time in a place of fixed size, so trouble with the printer never moves the item keys. */
export function Unprinted({ receipts, session }: { receipts: readonly UnprintedReceipt[]; session: CounterSession }) {
  const first = receipts[0]
  if (!first) return null
  return (
    <div className="unprinted" role="alert">
      <p>
        <strong>
          {first.reprint ? `Order ${first.orderNo} was not printed again.` : `Order ${first.orderNo} saved, not printed.`}
          {receipts.length > 1 && ` ${receipts.length - 1} more waiting.`}
        </strong>{' '}
        {WHAT_TO_DO[first.problem]}
      </p>
      <button type="button" className="unprinted-again" disabled={first.trying} onClick={() => void session.printAgain(first.saleId)}>
        {first.trying ? 'Printing' : 'Print again'}
      </button>
      <button type="button" className="unprinted-dismiss" aria-label={`Dismiss the message for order ${first.orderNo}`} onClick={() => session.dismiss(first.saleId)}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  )
}
