import type { CounterKey } from '../../core/keys'
import { rupees } from '../../core/money'
import { EMPTY_ORDER, updateOrder } from '../../core/order'
import type { Order } from '../../core/order'
import type { CounterApi, Paper, PrintEvent, PrintProblem, Sale, SaleLine } from '../../core/types'

export interface UnprintedReceipt {
  saleId: string
  orderNo: number
  problem: PrintProblem
  trying: boolean
}

export interface CounterState {
  order: Order
  saving: boolean
  /** A short answer to the last key press. The next key press clears it. */
  notice: string | null
  /** Why the order could not be saved. The order stays on screen with it. */
  saveError: string | null
  last: Sale | null
  /** True once an order was finished in this session, so the last order is news and not history. */
  justSaved: boolean
  /** The ticket torn off by the last Enter, kept only for its short animation. */
  torn: { id: string; lines: SaleLine[]; total: number } | null
  unprinted: UnprintedReceipt[]
  paper: { jobId: number; paper: Paper } | null
}

const messageOf = (error: unknown): string => (error instanceof Error && error.message !== '' ? error.message : 'Something went wrong.')

/** What happens on the counter screen, key by key. The screen only draws this state. */
export class CounterSession {
  private state: CounterState
  private listeners = new Set<() => void>()
  /** Keys pressed while a sale is being saved. They belong to the next order. */
  private waiting: CounterKey[] = []
  /** The id of an order that failed to save. Trying the same order again must not be able to store it twice. */
  private failedId: string | null = null

  constructor(
    private readonly api: Pick<CounterApi, 'finishOrder' | 'reprint' | 'reprintLast' | 'onPrint'>,
    last: Sale | null,
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {
    this.state = { order: EMPTY_ORDER, saving: false, notice: null, saveError: null, last, justSaved: false, torn: null, unprinted: [], paper: null }
  }

  /** Starts listening to the printer. Returns a function that stops. */
  connect = (): (() => void) => this.api.onPrint((event) => this.printed(event))

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getState = (): CounterState => this.state

  press = (key: CounterKey): void => {
    if (this.state.saving) {
      this.waiting.push(key)
      return
    }
    switch (key.type) {
      case 'finish':
        void this.finish()
        return
      case 'reprint':
        void this.reprintLast()
        return
      case 'unknown':
        this.set({ notice: `No item on ${key.letter}` })
        return
      default: {
        const order = updateOrder(this.state.order, key)
        if (order.lines !== this.state.order.lines) this.failedId = null
        this.set({ order, notice: null, saveError: null })
      }
    }
  }

  printAgain = async (saleId: string): Promise<void> => {
    this.setTrying(saleId, true)
    try {
      await this.api.reprint(saleId)
    } catch (error) {
      this.setTrying(saleId, false)
      this.set({ notice: messageOf(error) })
    }
  }

  dismiss = (saleId: string): void => this.set({ unprinted: this.state.unprinted.filter((r) => r.saleId !== saleId) })

  private async finish(): Promise<void> {
    const { order } = this.state
    if (order.count !== '') {
      this.set({ notice: `${order.count} of what? Press an item, or take the number back.` })
      return
    }
    if (order.lines.length === 0) {
      this.set({ notice: 'Nothing to save yet. Add an item first.' })
      return
    }
    const id = this.failedId ?? this.newId()
    this.set({ saving: true, notice: null, saveError: null })
    try {
      const sale = await this.api.finishOrder({ id, lines: order.lines })
      this.failedId = null
      // The empty ticket is the cashier's proof, so it only appears once the sale is stored.
      this.set({ saving: false, order: EMPTY_ORDER, last: sale, justSaved: true, torn: { id, lines: order.lines, total: sale.total } })
    } catch (error) {
      this.failedId = id
      this.waiting = []
      this.set({ saving: false, saveError: messageOf(error) })
      return
    }
    const waiting = this.waiting
    this.waiting = []
    // An Enter among these starts another save, and the keys after it wait again.
    for (const key of waiting) this.press(key)
  }

  private async reprintLast(): Promise<void> {
    try {
      const sale = await this.api.reprintLast()
      this.set({ notice: `Printing order ${sale.orderNo} again, ${rupees(sale.total)}` })
    } catch (error) {
      this.set({ notice: messageOf(error) })
    }
  }

  private printed({ subject, result, paper, jobId }: PrintEvent): void {
    if (subject.kind !== 'receipt') return
    const { saleId, orderNo } = subject
    if (result.ok) {
      this.set({ paper: { jobId, paper }, unprinted: this.state.unprinted.filter((r) => r.saleId !== saleId) })
      return
    }
    const entry: UnprintedReceipt = { saleId, orderNo, problem: result.problem, trying: false }
    const known = this.state.unprinted.some((r) => r.saleId === saleId)
    this.set({ unprinted: known ? this.state.unprinted.map((r) => (r.saleId === saleId ? entry : r)) : [...this.state.unprinted, entry] })
  }

  private setTrying(saleId: string, trying: boolean): void {
    this.set({ unprinted: this.state.unprinted.map((r) => (r.saleId === saleId ? { ...r, trying } : r)) })
  }

  private set(change: Partial<CounterState>): void {
    this.state = { ...this.state, ...change }
    for (const listener of this.listeners) listener()
  }
}
