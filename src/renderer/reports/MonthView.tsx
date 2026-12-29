import { addMonths, dayLabel, monthLabel, monthOf, weekday } from '../../core/businessDay'
import { amount, rupees } from '../../core/money'
import type { CounterApi } from '../../core/types'
import { Stepper } from '../Stepper'
import { useData } from '../useData'

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

interface MonthProps {
  api: CounterApi
  today: string
  newest: string
  first: string | null
  month: string
  setMonth: (month: string) => void
  openDay: (day: string) => void
}

/** A wall calendar with the sales written on each day. The bars compare days within the month. */
export function MonthView({ api, today, newest, first, month, setMonth, openDay }: MonthProps) {
  const { data: report, error } = useData(`${month} ${newest}`, () => api.monthReport(month))
  const best = Math.max(1, ...(report?.days.map((d) => d.total) ?? []))
  const blanks = report ? WEEK.indexOf(weekday(`${report.month}-01`)) : 0
  const weeks = Math.ceil((blanks + (report?.days.length ?? 0)) / 7)
  return (
    <section className="panel month" aria-label={monthLabel(month)}>
      <div className="panel-top">
        <Stepper
          unit="month"
          label={monthLabel(month)}
          back={first !== null && monthOf(first) < month ? () => setMonth(addMonths(month, -1)) : null}
          forward={month < monthOf(today) ? () => setMonth(addMonths(month, 1)) : null}
        />
        {report && (
          <p className="panel-sum">
            <strong>{rupees(report.total)}</strong> from {amount(report.orders)} {report.orders === 1 ? 'order' : 'orders'}
          </p>
        )}
      </div>
      {error !== null && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {report && (
        <>
          <div className="month-week" aria-hidden="true">
            {WEEK.map((name) => (
              <span key={name}>{name}</span>
            ))}
          </div>
          <ol className="month-days" style={{ gridTemplateRows: `repeat(${weeks}, minmax(3.6em, 1fr))` }}>
            {report.days.map((d, i) => {
              const date = Number(d.day.slice(8))
              const place = i === 0 ? { gridColumnStart: blanks + 1 } : undefined
              if (d.day > today || (first !== null && d.day < first)) {
                return (
                  <li key={d.day} style={place} className="month-off">
                    {date}
                  </li>
                )
              }
              return (
                <li key={d.day} style={place}>
                  <button
                    type="button"
                    className="month-day"
                    data-today={d.day === today || undefined}
                    aria-label={`${dayLabel(d.day)}, ${d.orders === 0 ? 'no sales' : `${rupees(d.total)}, ${d.orders} orders`}`}
                    onClick={() => openDay(d.day)}
                  >
                    <span className="month-date">{date}</span>
                    {d.day === today && <span className="month-now">Today</span>}
                    <strong>{d.orders === 0 ? 'No sales' : amount(d.total)}</strong>
                    <span className="month-bar" style={{ width: `${(d.total / best) * 100}%` }} />
                  </button>
                </li>
              )
            })}
          </ol>
        </>
      )}
    </section>
  )
}
