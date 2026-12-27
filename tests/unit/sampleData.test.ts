import { describe, expect, it } from 'vitest'
import { orderTotal } from '../../src/core/order'
import { sampleDay, sampleSales } from '../../src/web/sampleData'
import { businessDayOf } from '../../src/core/businessDay'

describe('sample sales', () => {
  const now = new Date(2026, 5, 10, 21).getTime()

  it('covers 60 days up to now, each sale in its own business day', () => {
    const sales = sampleSales('2026-06-10', now, new Set())
    expect(new Set(sales.map((s) => s.businessDay)).size).toBe(60)
    expect(sales.every((s) => businessDayOf(s.createdAt, 300) === s.businessDay && s.createdAt <= now)).toBe(true)
    expect(sales.every((s) => s.total === orderTotal(s.lines) && s.lines.length > 0)).toBe(true)
    expect(sales.some((s) => s.cancelledAt !== null)).toBe(true)
  })

  it('is the same every time, and leaves filled days alone', () => {
    expect(sampleDay('2026-06-01')).toEqual(sampleDay('2026-06-01'))
    expect(sampleSales('2026-06-10', now, new Set(['2026-06-01'])).some((s) => s.businessDay === '2026-06-01')).toBe(false)
  })
})
