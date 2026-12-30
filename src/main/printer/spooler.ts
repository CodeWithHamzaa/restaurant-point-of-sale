import koffi from 'koffi'
import { setTimeout as sleep } from 'node:timers/promises'
import { limitFor } from './limits'
import type { PrintProblem, PrintResult } from '../../core/types'

const JOB = { ERROR: 0x2, DELETING: 0x4, PRINTING: 0x10, OFFLINE: 0x20, PAPER_OUT: 0x40, PRINTED: 0x80, DELETED: 0x100, BLOCKED: 0x200, USER: 0x400, COMPLETE: 0x1000 }
const PRINTER = { PAUSED: 0x1, ERROR: 0x2, JAM: 0x8, PAPER_OUT: 0x10, PAPER_PROBLEM: 0x40, OFFLINE: 0x80, NOT_AVAILABLE: 0x1000, USER: 0x100000, DOOR_OPEN: 0x400000 }
const WORK_OFFLINE = 0x400
const DELETE_JOB = 5

/** Trouble has to last this long, because Windows reports some for a moment while a healthy job starts. */
const TROUBLE_MS = 2_500
/** A job nobody works on by now will not print. */
const IDLE_MS = 8_000
/** What a slip still gets when the app is closing. */
const CLOSING_MS = 2_000

let closingAt: number | null = null
export function stopWaiting(): void {
  closingAt ??= Date.now()
}

function load() {
  const winspool = koffi.load('winspool.drv')
  koffi.struct('DOC_INFO_1W', { pDocName: 'str16', pOutputFile: 'str16', pDatatype: 'str16' })
  return {
    open: winspool.func('bool __stdcall OpenPrinterW(str16 name, _Out_ void **handle, void *defaults)'),
    close: winspool.func('bool __stdcall ClosePrinter(void *handle)'),
    startDoc: winspool.func('uint32_t __stdcall StartDocPrinterW(void *handle, uint32_t level, DOC_INFO_1W *info)'),
    startPage: winspool.func('bool __stdcall StartPagePrinter(void *handle)'),
    write: winspool.func('bool __stdcall WritePrinter(void *handle, void *bytes, uint32_t count, _Out_ uint32_t *written)'),
    endPage: winspool.func('bool __stdcall EndPagePrinter(void *handle)'),
    endDoc: winspool.func('bool __stdcall EndDocPrinter(void *handle)'),
    getPrinter: winspool.func('bool __stdcall GetPrinterW(void *handle, uint32_t level, _Out_ uint8_t *info, uint32_t size, _Out_ uint32_t *needed)'),
    getDriver: winspool.func('bool __stdcall GetPrinterDriverW(void *handle, str16 environment, uint32_t level, _Out_ uint8_t *info, uint32_t size, _Out_ uint32_t *needed)'),
    getJob: winspool.func('bool __stdcall GetJobW(void *handle, uint32_t job, uint32_t level, _Out_ uint8_t *info, uint32_t size, _Out_ uint32_t *needed)'),
    setJob: winspool.func('bool __stdcall SetJobW(void *handle, uint32_t job, uint32_t level, void *info, uint32_t command)'),
  }
}

let winspool: ReturnType<typeof load> | undefined
type Handle = unknown

/** The number at `offset` of a structure Windows fills in, or null when Windows refuses. */
function ask(call: (info: Buffer, size: number, needed: number[]) => boolean, offset: number): number | null {
  const info = Buffer.alloc(16_384)
  return call(info, info.length, [0]) ? info.readUInt32LE(offset) : null
}

// Offsets on 64-bit Windows: DRIVER_INFO_2.cVersion, PRINTER_INFO_6.dwStatus, PRINTER_INFO_5.Attributes, JOB_INFO_1.Status.
const driverVersion = (api: ReturnType<typeof load>, handle: Handle) => ask((info, size, needed) => api.getDriver(handle, null, 2, info, size, needed), 0)
const printerStatus = (api: ReturnType<typeof load>, handle: Handle) => ask((info, size, needed) => api.getPrinter(handle, 6, info, size, needed), 0)
const printerAttributes = (api: ReturnType<typeof load>, handle: Handle) => ask((info, size, needed) => api.getPrinter(handle, 5, info, size, needed), 16)
const jobStatus = (api: ReturnType<typeof load>, handle: Handle, job: number) => ask((info, size, needed) => api.getJob(handle, job, 1, info, size, needed), 56)

/** The port's name stands as text in PRINTER_INFO_5. */
function isSerial(api: ReturnType<typeof load>, handle: Handle): boolean {
  const info = Buffer.alloc(16_384)
  return (api.getPrinter(handle, 5, info, info.length, [0]) as boolean) && /COM\d+:/.test(info.toString('utf16le'))
}

function troubleIn(job: number, printer: number, attributes: number): PrintProblem | null {
  if (job & JOB.PAPER_OUT || printer & (PRINTER.PAPER_OUT | PRINTER.PAPER_PROBLEM)) return 'paper-out'
  if (job & JOB.OFFLINE || printer & (PRINTER.OFFLINE | PRINTER.NOT_AVAILABLE) || attributes & WORK_OFFLINE) return 'offline'
  if (job & (JOB.ERROR | JOB.BLOCKED | JOB.USER) || printer & (PRINTER.ERROR | PRINTER.JAM | PRINTER.USER | PRINTER.DOOR_OPEN)) return 'failed'
  return null
}

function write(api: ReturnType<typeof load>, handle: Handle, bytes: Uint8Array, title: string): number {
  // Version 4 drivers take ready-made bytes under another name.
  const datatype = (driverVersion(api, handle) ?? 3) >= 4 ? 'XPS_PASS' : 'RAW'
  const job = api.startDoc(handle, 1, { pDocName: title, pOutputFile: null, pDatatype: datatype }) as number
  if (job === 0) return 0
  let done = api.startPage(handle) as boolean
  for (let at = 0; done && at < bytes.length; ) {
    const written = [0]
    done = api.write(handle, bytes.subarray(at), bytes.length - at, written) && (written[0] ?? 0) > 0
    at += written[0] ?? 0
  }
  api.endPage(handle)
  api.endDoc(handle)
  if (done) return job
  api.setJob(handle, job, 0, null, DELETE_JOB)
  return 0
}

/**
 * Sends ready-made bytes to a Windows printer queue and waits until they have left it.
 * Windows accepts a job even when the printer is off. A job that stays is removed again, or it would come out later, next to the reprint.
 */
export async function printBytes(printerName: string, bytes: Uint8Array, title: string): Promise<PrintResult> {
  const api = (winspool ??= load())
  const opened: [Handle] = [null]
  if (!api.open(printerName, opened, null)) return { ok: false, problem: 'not-found' }
  const handle = opened[0]
  try {
    const job = write(api, handle, bytes, title)
    if (job === 0) return { ok: false, problem: troubleIn(0, printerStatus(api, handle) ?? 0, printerAttributes(api, handle) ?? 0) ?? 'failed', detail: 'Windows did not take the slip.' }

    const limit = limitFor(bytes.length, isSerial(api, handle))
    const started = Date.now()
    let troubleSince: number | null = null
    let busyAt = started
    let couldPrint = true
    for (;;) {
      const status = jobStatus(api, handle, job)
      if (status === null) {
        // Gone from the queue: the printer has it. Unless Windows no longer answers at all.
        if (printerStatus(api, handle) === null) return { ok: false, problem: 'failed', detail: 'Windows printing was stopped.' }
        // It cannot have printed while the queue stood still, so somebody removed it.
        return couldPrint ? { ok: true } : { ok: false, problem: 'failed', detail: 'The slip was removed from the Windows queue.' }
      }
      if (status & (JOB.PRINTED | JOB.COMPLETE)) return { ok: true }
      if (status & (JOB.DELETED | JOB.DELETING)) return { ok: false, problem: 'failed', detail: 'The slip was removed from the Windows queue.' }

      const now = Date.now()
      const state = printerStatus(api, handle) ?? 0
      const trouble = troubleIn(status, state, printerAttributes(api, handle) ?? 0)
      couldPrint = trouble === null && !(state & PRINTER.PAUSED)
      troubleSince = trouble ? (troubleSince ?? now) : null
      if (status & JOB.PRINTING) busyAt = now
      const stuck = (troubleSince !== null && now - troubleSince >= TROUBLE_MS) || now - busyAt >= IDLE_MS || now - started >= limit || (closingAt !== null && now - Math.max(closingAt, started) >= CLOSING_MS)
      if (stuck) {
        api.setJob(handle, job, 0, null, DELETE_JOB)
        for (let i = 0; i < 30 && jobStatus(api, handle, job) !== null; i++) await sleep(100)
        return { ok: false, problem: trouble ?? 'failed', detail: `Job status ${status}.` }
      }
      await sleep(100)
    }
  } finally {
    api.close(handle)
  }
}
