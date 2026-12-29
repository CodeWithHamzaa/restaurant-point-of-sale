import { addDays, businessDayOf, daysOfMonth } from './businessDay'
import { combineLines, orderTotal } from './order'
import { dayReportPaper, receiptPaper, testPaper } from './receipt'
import { dashboard, dayReport, monthReport } from './reports'
import type { CounterApi, MenuItem, OrderDraft, Paper, PrintEvent, PrintJob, PrintResult, PrintSubject, Printer, Sale, SalesStore, Settings } from './types'
import { UserError, checkDraft, checkItem, checkSettings } from './validate'

type SharedApi = Omit<CounterApi, 'kind' | 'desktop' | 'web'>

/** The rules of the counter. The desktop app and the website run this same class with a different store and printer. */
export class CounterService implements SharedApi {
  private listeners = new Set<(event: PrintEvent) => void>()
  private printing: Promise<void> = Promise.resolve()
  private jobId = 0
  /** Orders sold since the app started that no slip has come out for. Their next slip is the first copy, all others say REPRINT. */
  private neverPrinted = new Set<string>()

  constructor(
    private readonly store: SalesStore,
    private readonly printer: Printer,
    private readonly now: () => number = Date.now,
  ) {}

  async start() {
    const [settings, items, lastSale] = await Promise.all([this.store.getSettings(), this.store.listItems(), this.store.lastSale()])
    return { settings, items, lastSale, today: businessDayOf(this.now(), settings.dayStartMinutes) }
  }

  async today(): Promise<string> {
    return businessDayOf(this.now(), (await this.store.getSettings()).dayStartMinutes)
  }

  async finishOrder(draft: OrderDraft): Promise<Sale> {
    const lines = combineLines(checkDraft(draft).lines)
    const createdAt = this.now()
    const settings = await this.store.getSettings()
    const businessDay = businessDayOf(createdAt, settings.dayStartMinutes)
    const sale = await this.store.addSale({ id: draft.id, lines, createdAt, businessDay, total: orderTotal(lines) })
    this.neverPrinted.add(sale.id)
    this.queueReceipt(sale)
    return sale
  }

  async reprint(saleId: string): Promise<void> {
    const sale = await this.store.getSale(saleId)
    if (!sale) throw new UserError('This order is not in the records.')
    if (sale.cancelledAt !== null) throw new UserError(`Order ${sale.orderNo} is cancelled, so its receipt is not printed.`)
    this.queueReceipt(sale)
  }

  async reprintLast(): Promise<Sale> {
    const sale = await this.store.lastSale()
    if (!sale) throw new UserError('There is no receipt to print yet.')
    await this.reprint(sale.id)
    return sale
  }

  async cancelSale(saleId: string): Promise<Sale> {
    const sale = await this.store.cancelSale(saleId, this.now())
    this.neverPrinted.delete(saleId)
    return sale
  }

  listDay(day: string): Promise<Sale[]> {
    return this.store.listSales(day, day)
  }

  async dayReport(day: string) {
    return dayReport(day, await this.store.listSales(day, day))
  }

  async printDayReport(day: string): Promise<void> {
    const report = await this.dayReport(day)
    this.queue({ kind: 'day', day }, (settings) => dayReportPaper(report, settings))
  }

  async monthReport(month: string) {
    const days = daysOfMonth(month)
    return monthReport(month, await this.store.listSales(days[0] ?? month, days.at(-1) ?? month))
  }

  async dashboard(days: number) {
    const toDay = await this.today()
    const fromDay = addDays(toDay, 1 - Math.min(366, Math.max(1, Math.trunc(days))))
    const [sales, items] = await Promise.all([this.store.listSales(fromDay, toDay), this.store.listItems()])
    return dashboard(fromDay, toDay, sales, items)
  }

  firstBusinessDay(): Promise<string | null> {
    return this.store.firstBusinessDay()
  }

  async saveSettings(settings: Settings): Promise<Settings> {
    const checked = checkSettings(settings)
    await this.store.saveSettings(checked)
    return checked
  }

  async saveItem(item: MenuItem): Promise<MenuItem[]> {
    await this.store.saveItem(checkItem(item, await this.store.listItems()))
    return this.store.listItems()
  }

  async printTest(): Promise<void> {
    this.queue({ kind: 'test' }, testPaper)
  }

  onPrint(listener: (event: PrintEvent) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Resolves when every receipt queued so far has been tried. */
  printsDone(): Promise<void> {
    return this.printing
  }

  private queueReceipt(sale: Sale): void {
    this.queue({ kind: 'receipt', saleId: sale.id, orderNo: sale.orderNo }, async (settings, reprint) => {
      // Cancelled while it waited behind other slips. Printing it now would get it cooked.
      if (await this.isCancelled(sale.id)) return null
      return receiptPaper(sale, settings, await this.store.listItems(), reprint)
    })
  }

  private async isCancelled(saleId: string): Promise<boolean> {
    return (await this.store.getSale(saleId))?.cancelledAt != null
  }

  /** One slip at a time, in order. Nothing here can throw back into the sale that asked for it. */
  private queue(subject: PrintSubject, draw: (settings: Settings, reprint: boolean) => Paper | null | Promise<Paper | null>): void {
    const jobId = ++this.jobId
    this.printing = this.printing.then(async () => {
      let paper: Paper = { width: 80, lines: [] }
      let result: PrintResult
      // Decided now and not when it was asked for, because a slip ahead in the queue may have failed or come out since.
      const reprint = subject.kind === 'receipt' && !this.neverPrinted.has(subject.saleId)
      try {
        const settings = await this.store.getSettings()
        const drawn = await draw(settings, reprint)
        if (drawn === null) return
        paper = drawn
        result = await this.printer.print(paper, settings)
      } catch (error) {
        result = { ok: false, problem: 'failed', detail: error instanceof Error ? error.message : String(error) }
      }
      if (subject.kind === 'receipt') {
        if (result.ok) this.neverPrinted.delete(subject.saleId)
        // Cancelled during the attempt, so there is nothing left to print and nothing to tell.
        else if (await this.isCancelled(subject.saleId).catch(() => false)) return
      }
      const job: PrintJob = { jobId, subject, reprint, paper }
      for (const listener of this.listeners) listener({ ...job, result })
    })
  }
}
