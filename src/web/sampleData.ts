import { addDays, daysBetween, weekday } from '../core/businessDay'
import { DEFAULT_ITEMS } from '../core/defaults'
import { orderTotal } from '../core/order'
import type { MenuItem, Sale, SaleLine, Settings } from '../core/types'

export const SAMPLE_DAYS = 60

/** An invented restaurant. */
export const SAMPLE_SHOP: Pick<Settings, 'restaurantName' | 'phone'> = { restaurantName: 'Bijli Burger', phone: '0300 0000000' }

/** How often each item is ordered, compared with the others. */
const POPULARITY: Record<string, number> = { zinger: 30, chips: 26, 'cold-drink': 25, 'special-burger': 13, roll: 12, 'egg-burger': 7, 'plain-burger': 4, broast: 2 }

/** Orders for each hour from 11 in the morning to 2 at night. */
const RUSH = [1, 3, 5, 5, 3, 2, 3, 4, 7, 10, 12, 11, 8, 5, 2]

/** A small repeatable random source, so a day's sales are the same for every visitor. */
function random(seed: string): () => number {
  let state = 2166136261
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(entries: readonly (readonly [T, number])[], roll: number): T {
  let left = roll * entries.reduce((sum, [, weight]) => sum + weight, 0)
  for (const [value, weight] of entries) {
    left -= weight
    if (left < 0) return value
  }
  const last = entries.at(-1)
  if (!last) throw new Error('Nothing to pick from.')
  return last[0]
}

export function sampleDay(day: string, menu: readonly MenuItem[] = DEFAULT_ITEMS): Sale[] {
  const next = random(day)
  const weights = menu.map((item) => [item, POPULARITY[item.id] ?? 5] as const)
  const hours = RUSH.map((weight, i) => [11 + i, weight] as const)
  const weekend = ['Fri', 'Sat', 'Sun'].includes(weekday(day)) ? 1.45 : 1
  const count = Math.round((48 + next() * 22) * weekend)
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number)
  const times = Array.from({ length: count }, () => new Date(y, m - 1, d, pick(hours, next()), Math.floor(next() * 60), Math.floor(next() * 60)).getTime()).sort((a, b) => a - b)
  return times.map((createdAt, i) => {
    const lines: SaleLine[] = []
    const kinds = pick([[1, 4], [2, 5], [3, 3], [4, 1]] as const, next())
    for (let k = 0; k < kinds; k++) {
      const item = pick(weights, next())
      if (lines.some((line) => line.itemId === item.id)) continue
      lines.push({ itemId: item.id, name: item.name, price: item.price, qty: pick([[1, 12], [2, 6], [3, 2], [5, 1]] as const, next()) })
    }
    const cancelledAt = next() < 0.012 ? createdAt + 120_000 : null
    return { id: `sample-${day}-${i + 1}`, orderNo: i + 1, businessDay: day, createdAt, lines, total: orderTotal(lines), cancelledAt }
  })
}

/** Sales for the last 60 days up to this moment, leaving out days that already have some. */
export function sampleSales(today: string, now: number, filled: ReadonlySet<string>): Sale[] {
  return daysBetween(addDays(today, 1 - SAMPLE_DAYS), today)
    .filter((day) => !filled.has(day))
    .flatMap((day) => sampleDay(day))
    .filter((sale) => sale.createdAt <= now)
    .map((sale) => (sale.cancelledAt !== null && sale.cancelledAt > now ? { ...sale, cancelledAt: null } : sale))
}
