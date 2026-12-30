import { utilityProcess } from 'electron'
import type { UtilityProcess } from 'electron'
import { fileURLToPath } from 'node:url'
import { toEscPos } from '../../core/escpos'
import type { Paper, PrintResult, Printer, Settings } from '../../core/types'
import type { PrintAnswer, PrintOrder } from './worker'

/** Longer than the worker's own limit. Past this, the driver itself hangs. */
const HANGS_MS = 60_000

export class WindowsPrinter implements Printer {
  private worker: UtilityProcess | null = null
  private nextId = 0
  private waiting = new Map<number, (result: PrintResult) => void>()

  print(paper: Paper, settings: Settings): Promise<PrintResult> {
    if (settings.printerName === '') return Promise.resolve({ ok: false, problem: 'no-printer' })
    const id = ++this.nextId
    return new Promise((resolve) => {
      const hangs = setTimeout(() => this.worker?.kill(), HANGS_MS)
      this.waiting.set(id, (result) => {
        clearTimeout(hangs)
        this.waiting.delete(id)
        resolve(result)
      })
      this.start().postMessage({ id, printerName: settings.printerName, title: 'Tez Counter', bytes: toEscPos(paper) } satisfies PrintOrder)
    })
  }

  close(): void {
    this.worker?.kill()
  }

  private start(): UtilityProcess {
    if (this.worker) return this.worker
    const worker = utilityProcess.fork(fileURLToPath(new URL('./printWorker.js', import.meta.url)), [], { serviceName: 'Receipt printer' })
    worker.on('message', ({ id, result }: PrintAnswer) => this.waiting.get(id)?.(result))
    // Whatever killed it, the next slip starts a new one.
    worker.on('exit', () => {
      if (this.worker === worker) this.worker = null
      for (const answer of [...this.waiting.values()]) answer({ ok: false, problem: 'failed', detail: 'The printer driver stopped.' })
    })
    this.worker = worker
    return worker
  }
}
