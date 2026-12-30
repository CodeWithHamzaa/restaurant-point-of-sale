// Runs in a process of its own. A printer driver that hangs or crashes must never stop the counter.
import type { PrintResult } from '../../core/types'
import { printBytes, stopWaiting } from './spooler'

export interface PrintOrder {
  id: number
  printerName: string
  title: string
  bytes: Uint8Array
}
export interface PrintAnswer {
  id: number
  result: PrintResult
}

process.parentPort.on('message', ({ data }: { data: PrintOrder | 'stop' }) => {
  if (data === 'stop') return stopWaiting()
  const answer = (result: PrintResult) => process.parentPort.postMessage({ id: data.id, result } satisfies PrintAnswer)
  printBytes(data.printerName, data.bytes, data.title).then(answer, (error: unknown) => answer({ ok: false, problem: 'failed', detail: String(error) }))
})
