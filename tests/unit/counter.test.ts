import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_ITEMS } from '../../src/core/defaults'
import { CounterService } from '../../src/core/service'
import type { Paper, PrintEvent, PrintResult, SaleLine } from '../../src/core/types'
import { STORES } from './stores'
import type { Shelf } from './stores'

const time = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min).getTime()

function line(key: string, qty = 1): SaleLine {
  const item = DEFAULT_ITEMS.find((i) => i.key === key)
  if (!item) throw new Error(`no item for ${key}`)
  return { itemId: item.id, name: item.name, price: item.price, qty }
}

const heading = (paper: Paper | undefined) => paper?.lines.find((l) => /^REPRINT$|Order \d+$/.test(l.text))?.text.replace(/^Counter \d +/, '')

describe.each(STORES)('the counter on $name', ({ make }) => {
  let shelf: Shelf
  let store: Awaited<ReturnType<Shelf['open']>>
  let counter: CounterService
  let clock: number
  let printed: Paper[]
  let events: PrintEvent[]
  let printer: PrintResult

  const sell = (...lines: SaleLine[]) => counter.finishOrder({ id: randomUUID(), lines })
  const connect = () => {
    counter = new CounterService(
      store,
      {
        print: async (paper) => {
          if (printer.ok) printed.push(paper)
          return printer
        },
      },
      () => clock,
    )
    counter.onPrint((event) => events.push(event))
  }

  beforeEach(async () => {
    shelf = make()
    store = await shelf.open()
    clock = time(2026, 3, 14, 20)
    printed = []
    events = []
    printer = { ok: true }
    connect()
  })
  afterEach(() => {
    store.close()
    shelf.remove()
  })

  it('starts with the sample menu and no sales', async () => {
    const start = await counter.start()
    expect(start.items.map((i) => i.key).join('')).toBe('SEPZRBFC')
    expect(start).toMatchObject({ lastSale: null, today: '2026-03-14' })
    expect(await counter.firstBusinessDay()).toBeNull()
  })

  it('saves an order with its total and keeps it after closing', async () => {
    const sale = await sell(line('Z', 2), line('C'), line('Z'))
    expect(sale).toMatchObject({ orderNo: 1, total: 3 * 480 + 120, businessDay: '2026-03-14', cancelledAt: null })
    expect(sale.lines).toEqual([line('Z', 3), line('C')])
    store.close()
    store = await shelf.open()
    expect(await store.lastSale()).toEqual(sale)
    expect(await store.listItems()).toHaveLength(8)
  })

  it('stores the same order once even when it is sent twice', async () => {
    const draft = { id: randomUUID(), lines: [line('Z')] }
    const [first, second] = await Promise.all([counter.finishOrder(draft), counter.finishOrder(draft)])
    expect(second).toEqual(first)
    expect((await counter.dayReport('2026-03-14')).orders).toBe(1)
  })

  it('numbers orders from 1 each business day, without gaps when orders arrive together', async () => {
    const together = await Promise.all([sell(line('Z')), sell(line('C')), sell(line('F'))])
    expect(together.map((s) => s.orderNo)).toEqual([1, 2, 3])
    clock = time(2026, 3, 15, 1)
    expect(await sell(line('Z'))).toMatchObject({ orderNo: 4, businessDay: '2026-03-14' })
    clock = time(2026, 3, 15, 5)
    expect(await sell(line('Z'))).toMatchObject({ orderNo: 1, businessDay: '2026-03-15' })
  })

  it('counts a sale at 1 in the morning for the night before in every report', async () => {
    clock = time(2026, 3, 15, 1)
    await sell(line('Z'))
    expect((await counter.dayReport('2026-03-14')).total).toBe(480)
    expect((await counter.dayReport('2026-03-15')).total).toBe(0)
    expect((await counter.monthReport('2026-03')).days[13]).toEqual({ day: '2026-03-14', orders: 1, total: 480 })
    expect((await counter.dashboard(7)).days.at(-1)).toEqual({ day: '2026-03-14', orders: 1, total: 480 })
  })

  it('keeps months apart, also just after midnight on the first', async () => {
    clock = time(2026, 2, 28, 23)
    await sell(line('Z'))
    clock = time(2026, 3, 1, 1) // still the night of 28 February
    await sell(line('C'))
    clock = time(2026, 3, 1, 12)
    await sell(line('F'))
    clock = time(2026, 4, 1, 2) // still the night of 31 March
    await sell(line('R'))
    const [feb, mar, apr] = await Promise.all(['2026-02', '2026-03', '2026-04'].map((m) => counter.monthReport(m)))
    expect(feb).toMatchObject({ orders: 2, total: 600 })
    expect(feb?.days).toHaveLength(28)
    expect(mar).toMatchObject({ orders: 2, total: 500 })
    expect(mar?.days.at(-1)).toMatchObject({ day: '2026-03-31', total: 300 })
    expect(apr).toMatchObject({ orders: 0, total: 0 })
  })

  it('leaves old sales alone when a price or name changes', async () => {
    const old = await sell(line('Z'))
    const zinger = (await store.listItems()).find((i) => i.id === 'zinger')
    if (!zinger) throw new Error('no zinger')
    await counter.saveItem({ ...zinger, name: 'Zinger supreme', price: 600 })
    expect(await store.getSale(old.id)).toEqual(old)
    await counter.reprint(old.id)
    await counter.printsDone()
    const slip = printed.at(-1)?.lines.map((l) => l.text.trim().replace(/\s+/g, ' '))
    expect(slip).toContain('1 Zinger')
    expect(printed.at(-1)?.lines.find((l) => l.text === '1 Zinger')?.end).toBe('480')
    expect((await counter.dayReport('2026-03-14')).total).toBe(480)
  })

  it('prints one slip for each counter, also after an item moves to another one', async () => {
    const roll = (await store.listItems()).find((i) => i.id === 'roll')
    if (!roll) throw new Error('no roll')
    await sell(line('Z'), line('R'))
    await counter.printsDone()
    await counter.saveItem({ ...roll, station: 'Counter 1' })
    expect((await store.listItems()).find((i) => i.id === 'roll')?.station).toBe('Counter 1')
    await counter.reprintLast()
    await counter.printsDone()
    expect(printed.map((paper) => paper.lines.filter((l) => l.cut).length)).toEqual([1, 0])
  })

  it('leaves cancelled orders out of every report but keeps them in the records', async () => {
    await sell(line('Z'))
    const wrong = await sell(line('B', 3))
    clock += 60_000
    const cancelled = await counter.cancelSale(wrong.id)
    expect(cancelled.cancelledAt).toBe(clock)
    const day = await counter.dayReport('2026-03-14')
    expect(day).toMatchObject({ orders: 1, total: 480, cancelledTotal: 1950 })
    expect(day.items).toEqual([{ itemId: 'zinger', name: 'Zinger', qty: 1, amount: 480 }])
    expect(day.cancelled).toEqual([cancelled])
    expect(await counter.monthReport('2026-03')).toMatchObject({ orders: 1, total: 480 })
    const board = await counter.dashboard(30)
    expect(board).toMatchObject({ orders: 1, total: 480 })
    expect(board.top.map((i) => i.itemId)).toEqual(['zinger'])
    expect(board.slow.find((i) => i.itemId === 'broast')?.qty).toBe(0)
    expect((await counter.listDay('2026-03-14')).map((s) => s.id)).toContain(wrong.id)
  })

  it('keeps the first time when an order is cancelled twice, and never reuses its number', async () => {
    const sale = await sell(line('Z'))
    const first = await counter.cancelSale(sale.id)
    clock += 60_000
    expect(await counter.cancelSale(sale.id)).toEqual(first)
    expect((await sell(line('C'))).orderNo).toBe(2)
    await expect(counter.cancelSale('nothing')).rejects.toThrow('not in the records')
  })

  it('ranks items, and lists unsold ones as slow but not hidden ones', async () => {
    await sell(line('Z', 5), line('S', 4), line('E', 3), line('P', 2), line('R', 2), line('B'))
    const chips = (await store.listItems()).find((i) => i.id === 'chips')
    if (!chips) throw new Error('no chips')
    await counter.saveItem({ ...chips, hidden: true })
    const board = await counter.dashboard(7)
    expect(board.top.map((i) => i.itemId)).toEqual(['zinger', 'special-burger', 'egg-burger', 'roll', 'plain-burger'])
    expect(board.slow.map((i) => [i.itemId, i.qty])).toEqual([
      ['cold-drink', 0],
      ['broast', 1],
    ])
    expect(board.days).toHaveLength(7)
  })

  it('keeps the sale when the printer fails, then prints the same receipt', async () => {
    printer = { ok: false, problem: 'paper-out' }
    const sale = await sell(line('Z'))
    await counter.printsDone()
    expect(events.at(-1)).toMatchObject({ result: { ok: false, problem: 'paper-out' }, subject: { orderNo: 1 } })
    expect(await store.getSale(sale.id)).toEqual(sale)
    printer = { ok: true }
    await counter.reprintLast()
    await counter.printsDone()
    expect(events.at(-1)).toMatchObject({ result: { ok: true }, reprint: false })
    expect(printed).toHaveLength(1)
    expect(heading(printed[0])).toBe('Order 1')
    await counter.reprintLast()
    await counter.printsDone()
    expect(heading(printed[1])).toBe('REPRINT')
  })

  it('does not wait for the printer, and prints in order', async () => {
    let release = () => {}
    const stuck = new Promise<void>((resolve) => (release = resolve))
    const order: string[] = []
    const slow = new CounterService(store, {
      print: async (paper) => {
        await stuck
        order.push(heading(paper) ?? '')
        return { ok: true }
      },
    })
    await slow.finishOrder({ id: randomUUID(), lines: [line('Z')] })
    await slow.finishOrder({ id: randomUUID(), lines: [line('C')] })
    expect(order).toEqual([])
    release()
    await slow.printsDone()
    expect(order).toEqual(['Order 1', 'Order 2'])
  })

  it('never prints an order that was cancelled while it waited for the printer', async () => {
    let release = () => {}
    const stuck = new Promise<void>((resolve) => (release = resolve))
    const slips: string[] = []
    const slow = new CounterService(store, {
      print: async (paper) => {
        await stuck
        slips.push(heading(paper) ?? '')
        return { ok: true }
      },
    })
    await slow.finishOrder({ id: randomUUID(), lines: [line('Z')] })
    const wrong = await slow.finishOrder({ id: randomUUID(), lines: [line('C')] })
    await slow.finishOrder({ id: randomUUID(), lines: [line('F')] })
    await slow.cancelSale(wrong.id)
    release()
    await slow.printsDone()
    expect(slips).toEqual(['Order 1', 'Order 3'])
  })

  it('marks every slip after the first that came out, whatever failed in between', async () => {
    const first = () => printed.map((paper) => heading(paper))
    await sell(line('Z'))
    await counter.printsDone()
    printer = { ok: false, problem: 'offline' }
    await counter.reprintLast()
    await counter.printsDone()
    expect(events.at(-1)).toMatchObject({ result: { ok: false }, reprint: true })
    printer = { ok: true }
    await counter.reprintLast()
    await counter.printsDone()
    expect(first()).toEqual(['Order 1', 'REPRINT'])
  })

  it('leaves the only copy unmarked when it was asked for before the first try had failed', async () => {
    const slips: (string | undefined)[] = []
    const tries: PrintResult[] = [{ ok: false, problem: 'offline' }, { ok: true }, { ok: true }]
    const slow = new CounterService(store, {
      print: async (paper) => {
        const result = tries.shift() ?? { ok: true }
        if (result.ok) slips.push(heading(paper))
        return result
      },
    })
    await slow.finishOrder({ id: randomUUID(), lines: [line('Z')] })
    await slow.reprintLast()
    await slow.reprintLast()
    await slow.printsDone()
    expect(slips).toEqual(['Order 1', 'REPRINT'])
  })

  it('says nothing about the printer when the order was cancelled during the attempt', async () => {
    let fail = () => {}
    let started = () => {}
    const printing = new Promise<void>((resolve) => (started = resolve))
    const slow = new CounterService(store, {
      print: () => {
        started()
        return new Promise((resolve) => (fail = () => resolve({ ok: false, problem: 'offline' })))
      },
    })
    const heard: PrintEvent[] = []
    slow.onPrint((event) => heard.push(event))
    const sale = await slow.finishOrder({ id: randomUUID(), lines: [line('Z')] })
    await printing
    await slow.cancelSale(sale.id)
    fail()
    await slow.printsDone()
    expect(heard).toEqual([])
  })

  it('refuses to print a cancelled order, or a receipt when there is none', async () => {
    await expect(counter.reprintLast()).rejects.toThrow('no receipt')
    const sale = await sell(line('Z'))
    await counter.cancelSale(sale.id)
    await expect(counter.reprintLast()).rejects.toThrow('Order 1 is cancelled')
  })

  it('saves settings, and a new day start only touches new sales', async () => {
    clock = time(2026, 3, 15, 1)
    const before = await sell(line('Z'))
    const { settings } = await counter.start()
    await counter.saveSettings({ ...settings, restaurantName: 'Test Grill', dayStartMinutes: 0 })
    expect((await counter.start()).settings).toMatchObject({ restaurantName: 'Test Grill', dayStartMinutes: 0 })
    expect((await store.getSale(before.id))?.businessDay).toBe('2026-03-14')
    expect((await sell(line('Z'))).businessDay).toBe('2026-03-15')
    await expect(counter.saveSettings({ ...settings, restaurantName: '' })).rejects.toThrow('empty')
  })
})
