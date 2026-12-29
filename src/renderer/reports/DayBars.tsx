import { dayLabel, weekday } from '../../core/businessDay'
import { amount, rupees } from '../../core/money'
import type { DayTotal } from '../../core/types'
import { chartSteps } from './scale'

/** Sales by day. Pointing at a day, or reaching it with Tab, shows its figures. Pressing it opens that day's report. */
export function DayBars({ days, today, openDay }: { days: readonly DayTotal[]; today: string; openDay: (day: string) => void }) {
  const steps = chartSteps(Math.max(...days.map((d) => d.total)))
  const top = steps.at(-1) ?? 1
  const few = days.length <= 7
  return (
    <div className="bars" data-few={few || undefined}>
      <div className="bars-scale" aria-hidden="true">
        {steps.map((step) => (
          <span key={step} style={{ bottom: `${(step / top) * 100}%` }}>
            {amount(step)}
          </span>
        ))}
      </div>
      <ol className="bars-days">
        {days.map((d, i) => {
          const date = Number(d.day.slice(8))
          const month = dayLabel(d.day).split(' ')[2]
          return (
            <li key={d.day}>
              <button
                type="button"
                className="bars-day"
                data-side={i < days.length / 2 ? 'left' : 'right'}
                aria-label={`${dayLabel(d.day)}, ${d.orders === 0 ? 'no sales' : `${rupees(d.total)}, ${d.orders} orders`}`}
                onClick={() => openDay(d.day)}
              >
                <span className="bars-bar" style={{ height: `${(d.total / top) * 100}%` }} />
                <span className="bars-tip">
                  <strong>{d.orders === 0 ? 'No sales' : rupees(d.total)}</strong>
                  {dayLabel(d.day)}
                  {d.day === today && ', so far'}
                  {d.orders > 0 && `, ${d.orders} orders`}
                </span>
              </button>
              <span className="bars-date" aria-hidden="true">
                {few ? (d.day === today ? 'Today' : `${weekday(d.day)} ${date}`) : date}
                {!few && (date === 1 || (i === 0 && date < 26)) && <em>{month}</em>}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
