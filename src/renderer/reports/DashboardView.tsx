import { useState } from 'react'
import { amount, rupees } from '../../core/money'
import type { CounterApi, ItemTotal } from '../../core/types'
import { FoodPicture } from '../pictures/FoodPicture'
import { useData } from '../useData'
import { DayBars } from './DayBars'

const RANGES = [7, 30]

function Ranking({ title, items, best, empty }: { title: string; items: readonly ItemTotal[]; best: number; empty: string }) {
  return (
    <section className="panel" aria-label={title}>
      <h2 className="panel-title">
        {title} <span>number sold</span>
      </h2>
      {items.length === 0 && <p className="nothing">{empty}</p>}
      <ol className="ranking">
        {items.map((item) => (
          <li key={item.itemId}>
            <FoodPicture itemId={item.itemId} />
            <span className="ranking-name">{item.name}</span>
            <strong>{item.qty === 0 ? 'Not sold' : amount(item.qty)}</strong>
            <span className="ranking-bar">
              <span style={{ width: `${(item.qty / best) * 100}%` }} />
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

interface DashboardProps {
  api: CounterApi
  today: string
  newest: string
  openDay: (day: string) => void
}

export function DashboardView({ api, today, newest, openDay }: DashboardProps) {
  const [range, setRange] = useState(30)
  const { data: board, error } = useData(`${range} ${newest}`, () => api.dashboard(range))
  const best = Math.max(1, ...(board?.top.map((item) => item.qty) ?? []))
  return (
    <div className="board">
      <section className="panel board-days" aria-label="Sales by day">
        <div className="panel-top">
          <h2 className="panel-title">Sales by day</h2>
          <div className="choice" role="group" aria-label="Days shown">
            {RANGES.map((days) => (
              <button key={days} type="button" aria-pressed={days === range} onClick={() => setRange(days)}>
                {days} days
              </button>
            ))}
          </div>
          {board && (
            <p className="panel-sum">
              <strong>{rupees(board.total)}</strong> from {amount(board.orders)} {board.orders === 1 ? 'order' : 'orders'}
            </p>
          )}
        </div>
        {error !== null && (
          <p className="problem" role="alert">
            {error}
          </p>
        )}
        {board?.orders === 0 && <p className="nothing">No sales in these {range} days.</p>}
        {board && board.orders > 0 && <DayBars days={board.days} today={today} openDay={openDay} />}
      </section>
      {board && <Ranking title="Top items" items={board.top} best={best} empty="Nothing sold in these days." />}
      {board && <Ranking title="Slow items" items={board.slow} best={best} empty="Every item on the menu is a top item." />}
    </div>
  )
}
