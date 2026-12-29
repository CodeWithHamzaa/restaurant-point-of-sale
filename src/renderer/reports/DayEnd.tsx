import { useEffect, useState } from 'react'
import { addDays, dayLabel, timeLabel } from '../../core/businessDay'
import { amount } from '../../core/money'
import type { CounterApi } from '../../core/types'
import { Stepper } from '../Stepper'
import { messageOf } from '../counter/session'
import { FoodPicture } from '../pictures/FoodPicture'
import { WHAT_TO_DO } from '../printProblems'
import { useData } from '../useData'

interface DayEndProps {
  api: CounterApi
  today: string
  newest: string
  first: string | null
  day: string
  setDay: (day: string) => void
  showOrders: (day: string) => void
}

type Note = { day: string; text: string; bad?: boolean }

export function DayEnd({ api, today, newest, first, day, setDay, showOrders }: DayEndProps) {
  const { data: report, error } = useData(`${day} ${newest}`, () => api.dayReport(day))
  const [note, setNote] = useState<Note | null>(null)
  useEffect(
    () =>
      api.onPrint(({ subject, result }) => {
        if (subject.kind !== 'day' || api.kind === 'web') return
        setNote({ day: subject.day, ...(result.ok ? { text: 'Day end printed.' } : { text: `Day end not printed. ${WHAT_TO_DO[result.problem]}`, bad: true }) })
      }),
    [api],
  )
  const print = async () => {
    setNote({ day, text: api.kind === 'web' ? 'The desktop app prints this on the receipt printer. This website has no printer.' : 'Printing day end' })
    try {
      await api.printDayReport(day)
    } catch (problem) {
      setNote({ day, text: messageOf(problem), bad: true })
    }
  }
  const shownNote = note?.day === day ? note : null

  return (
    <div className="day">
      <section className="panel" aria-label="Items sold">
        <div className="panel-top">
          <Stepper
            unit="day"
            label={day === today ? `Today so far, ${dayLabel(day)}` : dayLabel(day)}
            back={first !== null && first < day ? () => setDay(addDays(day, -1)) : null}
            forward={day < today ? () => setDay(addDays(day, 1)) : null}
          />
        </div>
        {error !== null && (
          <p className="problem" role="alert">
            {error}
          </p>
        )}
        {report?.items.length === 0 && <p className="nothing">No items sold on this day.</p>}
        {report && report.items.length > 0 && (
          <div className="table-box">
            <table className="table">
              <thead>
                <tr>
                  <th colSpan={2}>Item</th>
                  <th className="num">Sold</th>
                  <th className="num">Rs</th>
                </tr>
              </thead>
              <tbody>
                {report.items.map((item) => (
                  <tr key={item.itemId}>
                    <td className="pic">
                      <FoodPicture itemId={item.itemId} />
                    </td>
                    <th scope="row">{item.name}</th>
                    <td className="num">
                      <strong>{amount(item.qty)}</strong>
                    </td>
                    <td className="num">{amount(item.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {report && (
        <div className="day-side">
          <section className="order" aria-label="Totals">
            <p className="order-total day-total">
              <span>Total sales Rs</span>
              <strong data-long={amount(report.total).length > 6 || undefined}>{amount(report.total)}</strong>
            </p>
            <p className="day-row">
              <span>Orders</span> <strong>{amount(report.orders)}</strong>
            </p>
            <p className="day-row">
              <span>Cancelled orders, not in the total</span> <strong>{amount(report.cancelled.length)}</strong>
            </p>
            {report.cancelled.length > 0 && (
              <ul className="day-cancelled" aria-label="Cancelled orders">
                {report.cancelled.map((sale) => (
                  <li key={sale.id}>
                    <span>
                      Order {sale.orderNo}, {timeLabel(sale.createdAt)}
                    </span>
                    <span>{amount(sale.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <p className={shownNote?.bad ? 'problem' : 'said'} role="status">
            {shownNote?.text}
          </p>
          <button type="button" className="key day-orders" onClick={() => showOrders(day)}>
            Show the orders
          </button>
          <button type="button" className="finish" onClick={() => void print()}>
            Print day end
          </button>
        </div>
      )}
    </div>
  )
}
