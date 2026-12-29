import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { addDays, dayLabel, timeLabel } from '../../core/businessDay'
import { amount, rupees } from '../../core/money'
import { lineTotal } from '../../core/order'
import type { CounterApi, Sale } from '../../core/types'
import { Dialog, dialogIsOpen } from '../Dialog'
import { Stepper } from '../Stepper'
import { messageOf, reprintNotice } from '../counter/session'
import type { CounterSession } from '../counter/session'
import { useData } from '../useData'

const summary = (sale: Sale): string => sale.lines.map((line) => `${line.qty} ${line.name}`).join(', ')

interface OrdersProps {
  api: CounterApi
  session: CounterSession
  today: string
  firstDay: string
  /** Changes when a sale is saved, so an order finished a moment ago is in the list. */
  newest: string
}

export function OrdersScreen({ api, session, today, firstDay, newest }: OrdersProps) {
  const [day, setDay] = useState(firstDay)
  const [find, setFind] = useState('')
  const [chosen, setChosen] = useState<string | null>(null)
  const [changes, setChanges] = useState(0)
  const [asking, setAsking] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const findField = useRef<HTMLInputElement>(null)
  const { data: sales, error } = useData(`${day} ${newest} ${changes}`, () => api.listDay(day))
  const { data: first } = useData('first', () => api.firstBusinessDay())

  const shown = [...(sales ?? [])].reverse().filter((sale) => String(sale.orderNo).startsWith(find))
  const sale = shown.find((s) => s.id === chosen) ?? shown.find((s) => String(s.orderNo) === find) ?? shown[0]

  const choose = (id: string | undefined) => {
    if (id === undefined) return
    setChosen(id)
    setNotice(null)
  }
  const move = (toDay: string) => {
    setDay(toDay)
    setFind('')
    setChosen(null)
    setNotice(null)
  }
  const reprint = async (target: Sale) => {
    try {
      await api.reprint(target.id)
      setNotice(reprintNotice(api.kind, target.orderNo))
    } catch (problem) {
      setNotice(messageOf(problem))
    }
  }
  const cancel = async (target: Sale) => {
    setAsking(false)
    try {
      session.cancelled(await api.cancelSale(target.id))
      setChosen(target.id)
      setNotice(null)
      setChanges((n) => n + 1)
      // The button that opened the question is gone, so the focus goes back to where the next search starts.
      findField.current?.focus()
    } catch (problem) {
      setNotice(messageOf(problem))
    }
  }

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (dialogIsOpen() || event.ctrlKey || event.altKey || event.metaKey) return
    const at = shown.findIndex((s) => s.id === sale?.id)
    if (event.key === 'ArrowDown') choose(shown[at + 1]?.id)
    else if (event.key === 'ArrowUp') choose(shown[at - 1]?.id)
    else if (event.key === '/' && !event.repeat && sale?.cancelledAt === null) void reprint(sale)
    else return
    event.preventDefault()
  })
  useLayoutEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  const list = useRef<HTMLUListElement>(null)
  useEffect(() => {
    list.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
  }, [sale?.id])

  return (
    <main className="orders">
      <section className="panel" aria-label="Orders of the day">
        <div className="panel-top">
          <Stepper
            unit="day"
            label={day === today ? `Today, ${dayLabel(day)}` : dayLabel(day)}
            back={first != null && first < day ? () => move(addDays(day, -1)) : null}
            forward={day < today ? () => move(addDays(day, 1)) : null}
          />
          <label className="find">
            Order number
            <input
              ref={findField}
              autoFocus
              inputMode="numeric"
              autoComplete="off"
              value={find}
              onChange={(event) => {
                setFind(event.target.value.replace(/\D/g, '').slice(0, 5))
                setChosen(null)
                setNotice(null)
              }}
            />
          </label>
        </div>
        {error !== null && (
          <p className="problem" role="alert">
            {error}
          </p>
        )}
        {sales?.length === 0 && <p className="nothing">{day === today ? 'No orders yet today.' : 'No orders on this day.'}</p>}
        {sales !== null && sales.length > 0 && shown.length === 0 && <p className="nothing">There is no order {find} on this day.</p>}
        <ul ref={list} className="orders-list">
          {shown.map((s) => (
            <li key={s.id}>
              <button type="button" className="orders-row" data-cancelled={s.cancelledAt !== null || undefined} aria-current={s.id === sale?.id || undefined} onClick={() => choose(s.id)}>
                <strong>{s.orderNo}</strong>
                <span className="orders-time">{timeLabel(s.createdAt)}</span>
                <span className="orders-what">{summary(s)}</span>
                {s.cancelledAt !== null && <span className="tag">Cancelled</span>}
                <span className="orders-amount">{amount(s.total)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {sale && (
        <div className="orders-one">
          <section className="order" aria-label={`Order ${sale.orderNo}`} data-cancelled={sale.cancelledAt !== null || undefined}>
            <header className="orders-head">
              <h2>Order {sale.orderNo}</h2>
              <p>
                {timeLabel(sale.createdAt)}
                {sale.cancelledAt !== null && <span className="tag">Cancelled {timeLabel(sale.cancelledAt)}</span>}
              </p>
            </header>
            <ol className="order-lines">
              {sale.lines.map((line, i) => (
                <li key={i} className="order-line">
                  <span className="order-qty">{line.qty}</span>
                  <span className="order-item">{line.name}</span>
                  <span className="order-amount">{amount(lineTotal(line))}</span>
                </li>
              ))}
            </ol>
            <p className="order-notice" role="status">
              {notice}
            </p>
            <p className="order-total">
              <span>Total Rs</span>
              <strong data-long={amount(sale.total).length > 6 || undefined}>{amount(sale.total)}</strong>
            </p>
          </section>
          {sale.cancelledAt === null ? (
            <div className="orders-do">
              <button type="button" className="key" aria-label={`Reprint order ${sale.orderNo}, slash key`} onClick={() => void reprint(sale)}>
                Reprint <kbd>/</kbd>
              </button>
              <button type="button" className="key" onClick={() => setAsking(true)}>
                Cancel order
              </button>
            </div>
          ) : (
            <p className="orders-gone">This order is kept in the records and is not counted in sales. Its receipt cannot be printed.</p>
          )}
          {asking && (
            <Dialog title={`Cancel order ${sale.orderNo}?`} onClose={() => setAsking(false)}>
              <p>
                {summary(sale)}, {rupees(sale.total)}.
              </p>
              <p>It stays in the records marked cancelled and no longer counts in sales. This cannot be undone.</p>
              <div className="dialog-do">
                <button type="button" className="key" autoFocus onClick={() => setAsking(false)}>
                  Keep order
                </button>
                <button type="button" className="strong" onClick={() => void cancel(sale)}>
                  Cancel order {sale.orderNo}
                </button>
              </div>
            </Dialog>
          )}
        </div>
      )}
    </main>
  )
}
