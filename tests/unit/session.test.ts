import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_ITEMS } from '../../src/core/defaults'
import { readKey } from '../../src/core/keys'
import { combineLines, orderTotal } from '../../src/core/order'
import type { OrderDraft, PrintEvent, PrintResult, Sale } from '../../src/core/types'
import { CounterSession } from '../../src/renderer/counter/session'

/** A counter whose saves finish only when the test says so. */
class SlowApi {
  readonly kind = 'desktop'
  drafts: OrderDraft[] = []
  reprinted: string[] = []
  private pending: { resolve(): void; reject(error: Error): void }[] = []
  private listener: (event: PrintEvent) => void = () => {}

  finishOrder = (draft: OrderDraft): Promise<Sale> => {
    this.drafts.push(draft)
    const lines = combineLines(draft.lines)
    const sale: Sale = { ...draft, lines, orderNo: this.drafts.length, businessDay: '2026-03-14', createdAt: 0, total: orderTotal(lines), cancelledAt: null }
    return new Promise((resolve, reject) => this.pending.push({ resolve: () => resolve(sale), reject }))
  }
  reprint = async (id: string) => void this.reprinted.push(id)
  reprintLast = async (): Promise<Sale> => {
    throw new Error('There is no receipt to print yet.')
  }
  onPrint = (listener: (event: PrintEvent) => void) => {
    this.listener = listener
    return () => {}
  }
  async settle(error?: Error) {
    const next = this.pending.shift()
    if (error) next?.reject(error)
    else next?.resolve()
    await new Promise((resolve) => setTimeout(resolve))
  }
  print(saleId: string, orderNo: number, result: PrintResult) {
    this.listener({ jobId: 1, subject: { kind: 'receipt', saleId, orderNo }, reprint: false, paper: { width: 80, lines: [] }, result })
  }
}

let api: SlowApi
let session: CounterSession
let ids: number

const type = (keys: string) => {
  for (const key of keys.split(' ')) {
    const read = readKey({ key, code: '', ctrlKey: false, altKey: false, metaKey: false }, DEFAULT_ITEMS)
    if (read) session.press(read)
  }
}
const lines = () => session.getState().order.lines.map((l) => `${l.qty} ${l.name}`)

beforeEach(() => {
  api = new SlowApi()
  ids = 0
  session = new CounterSession(api, null, () => `order-${++ids}`)
  session.connect()
})

describe('finishing an order', () => {
  it('keeps the order on screen until it is stored, then shows an empty one', async () => {
    type('2 z c Enter')
    expect(session.getState().saving).toBe(true)
    expect(lines()).toEqual(['2 Zinger', '1 Cold drink'])
    await api.settle()
    expect(lines()).toEqual([])
    expect(session.getState()).toMatchObject({ saving: false, justSaved: true, last: { orderNo: 1, total: 1080 } })
  })

  it('keeps keys pressed during the save for the next order, even a whole order', async () => {
    type('z Enter 3 f Enter c')
    expect(api.drafts).toHaveLength(1)
    await api.settle()
    expect(api.drafts[1]?.lines).toMatchObject([{ name: 'Chips', qty: 3 }])
    await api.settle()
    expect(lines()).toEqual(['1 Cold drink'])
  })

  it('sells once when Enter is pressed twice', async () => {
    type('z Enter Enter Enter')
    await api.settle()
    expect(api.drafts).toHaveLength(1)
    expect(session.getState().notice).toContain('Nothing to save')
  })

  it('does not sell while a number waits for its item', () => {
    type('z 3 Enter')
    expect(api.drafts).toHaveLength(0)
    expect(session.getState().notice).toContain('3 of what?')
    type('c')
    expect(session.getState().notice).toBeNull()
    expect(lines()).toEqual(['1 Zinger', '3 Cold drink'])
  })

  it('keeps the order when the save fails, and tries again under the same id', async () => {
    type('z Enter c')
    await api.settle(new Error('The disk is full.'))
    expect(session.getState().saveError).toBe('The disk is full.')
    expect(lines()).toEqual(['1 Zinger'])
    type('Enter')
    await api.settle()
    expect(api.drafts.map((d) => d.id)).toEqual(['order-1', 'order-1'])
    expect(session.getState()).toMatchObject({ saveError: null, order: { lines: [] } })
  })

  it('treats a failed order that was changed as a new one', async () => {
    type('z Enter')
    await api.settle(new Error('The disk is full.'))
    type('c Enter')
    expect(api.drafts.map((d) => d.id)).toEqual(['order-1', 'order-2'])
  })
})

describe('receipts that did not print', () => {
  it('lists each one, tries it again, and forgets it when it prints', async () => {
    api.print('a', 1, { ok: false, problem: 'paper-out' })
    api.print('b', 2, { ok: false, problem: 'offline' })
    expect(session.getState().unprinted.map((r) => r.orderNo)).toEqual([1, 2])
    await session.printAgain('a')
    expect(api.reprinted).toEqual(['a'])
    expect(session.getState().unprinted[0]).toMatchObject({ orderNo: 1, trying: true })
    api.print('a', 1, { ok: false, problem: 'offline' })
    expect(session.getState().unprinted[0]).toMatchObject({ problem: 'offline', trying: false })
    api.print('a', 1, { ok: true })
    session.dismiss('b')
    expect(session.getState().unprinted).toEqual([])
  })

  it('drops an order that was cancelled, and does not call it the last one saved', async () => {
    type('z Enter')
    await api.settle()
    const last = session.getState().last
    if (!last) throw new Error('nothing was saved')
    api.print(last.id, 1, { ok: false, problem: 'offline' })
    session.cancelled({ ...last, cancelledAt: 1 })
    expect(session.getState()).toMatchObject({ unprinted: [], justSaved: false, last: { cancelledAt: 1 } })
  })

  it('says so when there is nothing to reprint, or no item on a letter', async () => {
    type('/')
    await Promise.resolve()
    await Promise.resolve()
    expect(session.getState().notice).toContain('no receipt')
    type('q')
    expect(session.getState().notice).toBe('No item on Q')
  })
})
