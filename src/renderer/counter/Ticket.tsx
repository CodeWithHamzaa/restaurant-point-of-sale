import { useLayoutEffect, useRef } from 'react'
import { amount } from '../../core/money'
import { lineTotal, orderTotal } from '../../core/order'
import type { CounterState } from './session'

export function Ticket({ state }: { state: CounterState }) {
  const { order, notice, saveError } = state
  const total = amount(orderTotal(order.lines))
  const list = useRef<HTMLOListElement>(null)
  // The newest line is the one the cashier checks, so a long order stays scrolled to it.
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }, [order, notice, saveError])

  return (
    <section className="order" aria-label="Order">
      <ol ref={list} className="order-lines">
        {order.lines.map((line, i) => (
          <li key={i} className="order-line" data-newest={(order.count === '' && i === order.lines.length - 1) || undefined}>
            <span className="order-qty">{line.qty}</span>
            <span className="order-item">{line.name}</span>
            <span className="order-amount">{amount(lineTotal(line))}</span>
          </li>
        ))}
        {order.count !== '' && (
          <li className="order-waiting">
            <strong>{order.count}</strong> ×
          </li>
        )}
        {order.lines.length === 0 && order.count === '' && (
          <li className="order-empty">
            <strong>Next order</strong>
            <span>
              <kbd>2</kbd> <kbd>Z</kbd> <kbd>C</kbd> <kbd>Enter</kbd>
            </span>
            <span>sells two zingers and a cold drink.</span>
          </li>
        )}
      </ol>
      <p className="order-notice" role="status">
        {notice}
      </p>
      {saveError !== null && (
        <p className="order-error" role="alert">
          <strong>Not saved.</strong> {saveError} The order is still here. Press Enter to try again.
        </p>
      )}
      <p className="order-total">
        <span>Total Rs</span>
        <strong data-long={total.length > 6 || undefined}>{total}</strong>
      </p>
    </section>
  )
}
