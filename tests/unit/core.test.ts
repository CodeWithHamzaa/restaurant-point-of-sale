import { describe, expect, it } from 'vitest'
import { addDays, addMonths, businessDayOf, dayLabel, daysOfMonth, timeLabel } from '../../src/core/businessDay'
import { DEFAULT_ITEMS, DEFAULT_SETTINGS } from '../../src/core/defaults'
import { readKey } from '../../src/core/keys'
import { amount } from '../../src/core/money'
import { EMPTY_ORDER, combineLines, orderTotal, updateOrder } from '../../src/core/order'
import type { Order } from '../../src/core/order'
import type { KeyPress } from '../../src/core/keys'
import { checkDraft, checkItem, checkSettings, newItemId } from '../../src/core/validate'
import { chartSteps } from '../../src/renderer/reports/scale'

const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min).getTime()

const press = (key: string, code = /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : key): KeyPress => ({ key, code, ctrlKey: false, altKey: false, metaKey: false })

/** Types keys the way the counter screen does. */
function type(keys: string, start: Order = EMPTY_ORDER): Order {
  return keys.split(' ').reduce((order, key) => {
    const read = readKey(press(key), DEFAULT_ITEMS)
    if (read?.type === 'digit' || read?.type === 'item' || read?.type === 'back' || read?.type === 'clear') return updateOrder(order, read)
    return order
  }, start)
}
const brief = (order: Order) => order.lines.map((l) => `${l.qty} ${l.name}`)

describe('entering an order', () => {
  it('reads "2 Z C" as two zingers and a cold drink', () => {
    const order = type('2 z c')
    expect(brief(order)).toEqual(['2 Zinger', '1 Cold drink'])
    expect(orderTotal(order.lines)).toBe(2 * 480 + 120)
  })

  it('reads several digits as one number, and ignores a leading zero', () => {
    expect(brief(type('1 2 f'))).toEqual(['12 Chips'])
    expect(brief(type('0 z'))).toEqual(['1 Zinger'])
    expect(brief(type('1 0 0 0 z'))).toEqual(['100 Zinger'])
  })

  it('grows the last line when the same letter is pressed again', () => {
    expect(brief(type('z z z'))).toEqual(['3 Zinger'])
    expect(brief(type('z c z'))).toEqual(['1 Zinger', '1 Cold drink', '1 Zinger'])
  })

  it('takes back the latest entry with Backspace: first a typed number, then the last line', () => {
    expect(brief(type('z c Backspace'))).toEqual(['1 Zinger'])
    const typed = type('z 1 2 Backspace')
    expect(typed.count).toBe('1')
    expect(brief(typed)).toEqual(['1 Zinger'])
    expect(type('Backspace')).toEqual(EMPTY_ORDER)
  })

  it('clears everything with Escape', () => {
    expect(type('2 z c 4 Escape')).toEqual(EMPTY_ORDER)
  })

  it('says each item once on the receipt', () => {
    expect(combineLines(type('z c 2 z').lines).map((l) => `${l.qty} ${l.name}`)).toEqual(['3 Zinger', '1 Cold drink'])
  })

  it('leaves the order it was given unchanged', () => {
    const before = type('z')
    const copy = structuredClone(before)
    type('z z c', before)
    expect(before).toEqual(copy)
  })
})

describe('reading keys', () => {
  it('accepts capitals, the number pad with Num Lock off, and an Urdu layout', () => {
    expect(readKey(press('Z'), DEFAULT_ITEMS)).toMatchObject({ type: 'item', item: { id: 'zinger' } })
    expect(readKey(press('ArrowDown', 'Numpad2'), DEFAULT_ITEMS)).toEqual({ type: 'digit', digit: '2' })
    expect(readKey(press('ز', 'KeyZ'), DEFAULT_ITEMS)).toMatchObject({ type: 'item', item: { id: 'zinger' } })
  })

  it('leaves shortcuts alone, and reports a letter with no item', () => {
    expect(readKey({ ...press('c'), ctrlKey: true }, DEFAULT_ITEMS)).toBeNull()
    expect(readKey(press('q'), DEFAULT_ITEMS)).toEqual({ type: 'unknown', letter: 'Q' })
  })

  it('does not sell a hidden item', () => {
    const items = DEFAULT_ITEMS.map((i) => (i.key === 'Z' ? { ...i, hidden: true } : i))
    expect(readKey(press('z'), items)).toEqual({ type: 'unknown', letter: 'Z' })
  })
})

describe('business day', () => {
  it('counts a sale at 1 in the morning for the night before', () => {
    expect(businessDayOf(at(2026, 3, 15, 1), 300)).toBe('2026-03-14')
    expect(businessDayOf(at(2026, 3, 15, 4, 59), 300)).toBe('2026-03-14')
    expect(businessDayOf(at(2026, 3, 15, 5), 300)).toBe('2026-03-15')
  })

  it('crosses the end of a month and of a year', () => {
    expect(businessDayOf(at(2026, 3, 1, 1), 300)).toBe('2026-02-28')
    expect(businessDayOf(at(2027, 1, 1, 1), 300)).toBe('2026-12-31')
    expect(businessDayOf(at(2026, 3, 1, 0), 0)).toBe('2026-03-01')
  })

  it('knows the length of months', () => {
    expect(daysOfMonth('2026-02')).toHaveLength(28)
    expect(daysOfMonth('2028-02').at(-1)).toBe('2028-02-29')
    expect(daysOfMonth('2026-12').at(-1)).toBe('2026-12-31')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })

  it('writes days and times for people', () => {
    expect(dayLabel('2026-01-05')).toBe('Mon 5 Jan 2026')
    expect([0, 9, 12, 23].map((h) => timeLabel(at(2026, 1, 5, h, 5)))).toEqual(['12:05 AM', '9:05 AM', '12:05 PM', '11:05 PM'])
    expect([0, 999, 1000, 1234567].map(amount)).toEqual(['0', '999', '1,000', '1,234,567'])
  })
})

describe('checks before saving', () => {
  const zinger = DEFAULT_ITEMS[3]
  if (!zinger) throw new Error('no zinger')

  it('refuses a broken item with a message that says what to do', () => {
    expect(() => checkItem({ ...zinger, name: '  ' }, [])).toThrow('empty')
    expect(() => checkItem({ ...zinger, price: 99.5 }, [])).toThrow('whole rupees')
    expect(() => checkItem({ ...zinger, price: Number.NaN }, [])).toThrow('whole rupees')
    expect(() => checkItem({ ...zinger, key: 'C' }, DEFAULT_ITEMS)).toThrow('Cold drink')
    expect(() => checkItem({ ...zinger, name: 'زنگر' }, [])).toThrow('cannot print')
  })

  it('tidies names and lets a hidden item share a letter', () => {
    expect(checkItem({ ...zinger, name: ' Jalapeño  ‘hot’ ', key: 'j' }, DEFAULT_ITEMS)).toMatchObject({ name: "Jalapeno 'hot'", key: 'J' })
    expect(checkItem({ ...zinger, key: 'C', hidden: true }, DEFAULT_ITEMS).key).toBe('C')
  })

  it('refuses a counter that does not exist', () => {
    expect(() => checkItem({ ...zinger, station: 'Counter 3' }, [])).toThrow('counters in the list')
  })

  it('refuses broken settings', () => {
    expect(() => checkSettings({ ...DEFAULT_SETTINGS, restaurantName: '' })).toThrow('empty')
    expect(() => checkSettings({ ...DEFAULT_SETTINGS, dayStartMinutes: 13 * 60 })).toThrow('between midnight and noon')
    expect(() => checkSettings({ ...DEFAULT_SETTINGS, waitMinutes: 26 })).toThrow('waiting times')
    expect(() => checkSettings({ ...DEFAULT_SETTINGS, paperWidth: 70 as 80 })).toThrow('58 or 80')
  })

  it('refuses an empty order or a broken line', () => {
    const line = { itemId: 'zinger', name: 'Zinger', price: 480, qty: 1 }
    expect(() => checkDraft({ id: 'a', lines: [] })).toThrow('empty')
    expect(() => checkDraft({ id: 'a', lines: [{ ...line, qty: 0 }] })).toThrow('makes no sense')
    expect(() => checkDraft({ id: 'a', lines: [{ ...line, qty: 1.5 }] })).toThrow('makes no sense')
  })
})

describe('ids for new items', () => {
  it('makes a readable id that is never taken', () => {
    expect(newItemId('Chicken  wings!', DEFAULT_ITEMS)).toBe('chicken-wings')
    expect(newItemId('Zinger', DEFAULT_ITEMS)).toBe('zinger-2')
    expect(newItemId('!!!', DEFAULT_ITEMS)).toBe('item')
  })
})

describe('the scale of the sales chart', () => {
  it('uses at most four round steps and always reaches the best day', () => {
    expect(chartSteps(99_840)).toEqual([25_000, 50_000, 75_000, 100_000])
    for (const best of [0, 1, 7, 120, 480, 999, 1000, 1001, 43_700, 101_320, 2_500_001]) {
      const steps = chartSteps(best)
      expect(steps.length).toBeLessThanOrEqual(4)
      expect(steps.at(-1)).toBeGreaterThanOrEqual(best)
      expect(steps.every((s) => Number.isInteger(s) && s > 0)).toBe(true)
    }
  })
})
