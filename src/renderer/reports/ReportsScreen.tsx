import { useState } from 'react'
import { monthOf } from '../../core/businessDay'
import type { CounterApi } from '../../core/types'
import { useData } from '../useData'
import { DashboardView } from './DashboardView'
import { DayEnd } from './DayEnd'
import { MonthView } from './MonthView'

const VIEWS = [
  { view: 'day', name: 'Day end' },
  { view: 'month', name: 'Month' },
  { view: 'dashboard', name: 'Dashboard' },
] as const

interface ReportsProps {
  api: CounterApi
  today: string
  /** Changes when a sale is saved, so the figures include it. */
  newest: string
  showOrders: (day: string) => void
}

export function ReportsScreen({ api, today, newest, showOrders }: ReportsProps) {
  const [view, setView] = useState<(typeof VIEWS)[number]['view']>('day')
  const [day, setDay] = useState(today)
  const [month, setMonth] = useState(monthOf(today))
  const { data: first } = useData('first', () => api.firstBusinessDay())
  const openDay = (chosen: string) => {
    setDay(chosen)
    setView('day')
  }
  const shared = { api, today, newest, first }
  return (
    <main className="reports">
      <div className="views" role="group" aria-label="Report">
        {VIEWS.map((v) => (
          <button key={v.view} type="button" aria-pressed={v.view === view} onClick={() => setView(v.view)}>
            {v.name}
          </button>
        ))}
      </div>
      {view === 'day' && <DayEnd {...shared} day={day} setDay={setDay} showOrders={showOrders} />}
      {view === 'month' && <MonthView {...shared} month={month} setMonth={setMonth} openDay={openDay} />}
      {view === 'dashboard' && <DashboardView {...shared} openDay={openDay} />}
    </main>
  )
}
