import { PaperView } from '../paper/PaperView'
import type { CounterState } from './session'

/** The website's printer: the receipt comes out of a slot and stays beside the next order. */
export function ReceiptSlot({ paper }: { paper: CounterState['paper'] }) {
  return (
    <section className="slot" aria-label="Receipt">
      <div className="slot-mouth" aria-hidden="true" />
      <div className="slot-paper">
        {paper ? (
          <div key={paper.jobId} className="slot-slip">
            <PaperView paper={paper.paper} />
          </div>
        ) : (
          <p className="slot-empty">The receipt comes out here when you finish an order.</p>
        )}
      </div>
      <p className="slot-note">This is a demo with sample sales. Your orders stay in this browser.</p>
    </section>
  )
}
