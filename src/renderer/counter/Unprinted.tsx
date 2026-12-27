import type { PrintProblem } from '../../core/types'
import type { CounterSession, UnprintedReceipt } from './session'

const WHAT_TO_DO: Record<PrintProblem, string> = {
  'no-printer': 'No printer is chosen. Choose one in Settings.',
  offline: 'The printer is off or unplugged. Switch it on.',
  'paper-out': 'The printer is out of paper. Put in a new roll.',
  'not-found': 'Windows cannot find the printer. Check its cable or Settings.',
  failed: 'The printer did not answer. Check its cable and paper.',
}

/** One receipt at a time in a place of fixed size, so trouble with the printer never moves the item keys. */
export function Unprinted({ receipts, session }: { receipts: readonly UnprintedReceipt[]; session: CounterSession }) {
  const first = receipts[0]
  if (!first) return null
  return (
    <div className="unprinted" role="alert">
      <p>
        <strong>Order {first.orderNo} saved, not printed.</strong> {WHAT_TO_DO[first.problem]}
        {receipts.length > 1 && <span className="unprinted-more"> {receipts.length - 1} more waiting.</span>}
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
