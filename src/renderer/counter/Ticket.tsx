import { useLayoutEffect, useRef } from 'react'
import { amount } from '../../core/money'
import { lineTotal, orderTotal } from '../../core/order'
import type { SaleLine } from '../../core/types'
import type { CounterState } from './session'

function Lines({ lines, markLast }: { lines: readonly SaleLine[]; markLast: boolean }) {
  return lines.map((line, i) => (
    <li key={i} className="ticket-line" data-newest={(markLast && i === lines.length - 1) || undefined}>
      <span className="ticket-qty">{line.qty}</span>
      <span className="ticket-item">{line.name}</span>
      <span className="ticket-amount">{amount(lineTotal(line))}</span>
    </li>
  ))
}

function Total({ total }: { total: number }) {
  const text = amount(total)
  return (
    <p className="ticket-total">
      <span>Total Rs</span>
      <strong data-long={text.length > 6 || undefined}>{text}</strong>
    </p>
  )
}

export function Ticket({ state }: { state: CounterState }) {
  const { order, notice, saveError, torn } = state
  const list = useRef<HTMLOListElement>(null)
  // The newest line is the one the cashier checks, so a long order stays scrolled to it.
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }, [order, notice, saveError])

  return (
    <div className="ticket-rail">
      <section className="ticket" aria-label="Order">
        <ol ref={list} className="ticket-lines">
          <Lines lines={order.lines} markLast={order.count === ''} />
          {order.count !== '' && (
            <li className="ticket-waiting">
              <strong>{order.count}</strong> ×
            </li>
          )}
          {order.lines.length === 0 && order.count === '' && (
            <li className="ticket-empty">
              <strong>Next order</strong>
              <span className="for-keys">
                <span className="ticket-example">
                  <kbd>2</kbd> <kbd>Z</kbd> <kbd>C</kbd> <kbd>Enter</kbd>
                </span>
                sells two zingers and a cold drink.
              </span>
              <span className="for-touch">For more than one, tap the number first.</span>
            </li>
          )}
        </ol>
        <p className="ticket-notice" role="status">
          {notice}
        </p>
        {saveError !== null && (
          <p className="ticket-error" role="alert">
            <strong>Not saved.</strong> {saveError} The order is still here. Press Enter to try again.
          </p>
        )}
        <Total total={orderTotal(order.lines)} />
      </section>
      {torn && (
        <div key={torn.id} className="ticket ticket-torn" aria-hidden="true">
          <ol className="ticket-lines">
            <Lines lines={torn.lines} markLast={false} />
          </ol>
          <Total total={torn.total} />
        </div>
      )}
    </div>
  )
}
