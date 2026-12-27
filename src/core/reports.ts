import { daysBetween, daysOfMonth } from './businessDay'
import { lineTotal } from './order'
import type { Dashboard, DayReport, DayTotal, ItemTotal, MenuItem, MonthReport, Sale } from './types'

const TOP_ITEMS = 5

/** Cancelled orders are taken out here, and every figure below is built from what is left. */
const counted = (sales: readonly Sale[]): Sale[] => sales.filter((sale) => sale.cancelledAt === null)
const sum = (values: readonly { total: number }[]): number => values.reduce((all, v) => all + v.total, 0)

/** Grouped by item, so an item renamed or repriced half way through a day stays one row under its latest name. */
function itemTotals(sales: readonly Sale[]): ItemTotal[] {
  const totals = new Map<string, ItemTotal>()
  for (const sale of sales) {
    for (const line of sale.lines) {
      const entry = totals.get(line.itemId) ?? { itemId: line.itemId, name: line.name, qty: 0, amount: 0 }
      entry.name = line.name
      entry.qty += line.qty
      entry.amount += lineTotal(line)
      totals.set(line.itemId, entry)
    }
  }
  return [...totals.values()].sort((a, b) => b.qty - a.qty || b.amount - a.amount || a.name.localeCompare(b.name))
}

function dayTotals(sales: readonly Sale[], days: readonly string[]): DayTotal[] {
  const byDay = new Map<string, DayTotal>(days.map((day) => [day, { day, orders: 0, total: 0 }]))
  for (const sale of sales) {
    const entry = byDay.get(sale.businessDay)
    if (!entry) continue
    entry.orders += 1
    entry.total += sale.total
  }
  return [...byDay.values()]
}

export function dayReport(day: string, all: readonly Sale[]): DayReport {
  const ofDay = all.filter((sale) => sale.businessDay === day)
  const sales = counted(ofDay)
  const cancelled = ofDay.filter((sale) => sale.cancelledAt !== null)
  return { day, orders: sales.length, total: sum(sales), items: itemTotals(sales), cancelled, cancelledTotal: sum(cancelled) }
}

export function monthReport(month: string, all: readonly Sale[]): MonthReport {
  const days = dayTotals(counted(all), daysOfMonth(month))
  return { month, days, orders: days.reduce((n, d) => n + d.orders, 0), total: sum(days) }
}

export function dashboard(fromDay: string, toDay: string, all: readonly Sale[], menu: readonly MenuItem[]): Dashboard {
  const sales = counted(all).filter((sale) => sale.businessDay >= fromDay && sale.businessDay <= toDay)
  const days = dayTotals(sales, daysBetween(fromDay, toDay))
  // An item still on the menu shows its present name.
  const names = new Map(menu.map((item) => [item.id, item.name]))
  const sold = itemTotals(sales).map((entry) => ({ ...entry, name: names.get(entry.itemId) ?? entry.name }))
  const top = sold.slice(0, TOP_ITEMS)
  const isTop = new Set(top.map((entry) => entry.itemId))
  const slow = menu
    .filter((item) => !item.hidden && !isTop.has(item.id))
    .map((item) => sold.find((entry) => entry.itemId === item.id) ?? { itemId: item.id, name: item.name, qty: 0, amount: 0 })
    .sort((a, b) => a.qty - b.qty || a.name.localeCompare(b.name))
  return { fromDay, toDay, days, orders: sales.length, total: sum(sales), top, slow }
}
