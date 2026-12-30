import { execFile, execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:net'
import type { Server, Socket } from 'node:net'
import { setTimeout as sleep } from 'node:timers/promises'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { printBytes, stopWaiting } from '../../src/main/printer/spooler'

const QUEUE = 'Counter Test'
const PORT = 9100
const powershell = (command: string) => execFileSync('powershell', ['-NoProfile', '-Command', `$ErrorActionPreference = 'Stop'; ${command}`], { encoding: 'utf8' }).trim()
const waitingJobs = () => Number(powershell(`@(Get-PrintJob -PrinterName '${QUEUE}').Count`))
const printer = `Get-CimInstance Win32_Printer -Filter "Name='${QUEUE}'"`

/** Stands in for a receipt printer: takes what Windows sends and keeps every slip. */
let slips: Buffer[]
let server: Server | null
let sockets: Set<Socket>

async function switchOn() {
  sockets = new Set()
  server = createServer((socket) => {
    const parts: Buffer[] = []
    sockets.add(socket)
    socket.on('data', (part) => parts.push(Buffer.from(part as Uint8Array)))
    socket.on('error', () => undefined)
    socket.on('close', () => {
      sockets.delete(socket)
      if (parts.length > 0) slips.push(Buffer.concat(parts))
    })
  })
  await new Promise<void>((resolve) => server?.listen(PORT, '127.0.0.1', resolve))
}
async function switchOff() {
  for (const socket of sockets) socket.destroy()
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()))
  server = null
}
const slipsArrive = async (count: number) => {
  for (let i = 0; i < 100 && slips.length < count; i++) await sleep(100)
  return slips.length
}

beforeEach(async () => {
  slips = []
  await switchOn()
})
afterEach(switchOff)

describe('the Windows printer queue', () => {
  it.each(['one-counter-58', 'two-counters-80', 'picture-80', 'day-end-58'])('delivers the saved sample byte for byte: %s', async (name) => {
    const bytes = readFileSync(new URL(`../golden/${name}.bin`, import.meta.url))
    const started = Date.now()
    expect(await printBytes(QUEUE, bytes, 'Order 1')).toEqual({ ok: true })
    console.log(name, bytes.length, 'bytes', Date.now() - started, 'ms')
    expect(await slipsArrive(1)).toBe(1)
    expect(slips[0]?.equals(bytes)).toBe(true)
  })

  it('says when there is no such printer', async () => {
    expect(await printBytes('No printer of this name', Buffer.from('x'), 'Order 1')).toEqual({ ok: false, problem: 'not-found' })
  })

  it('reports a printer that is offline, and takes the slip back so it cannot come out later', async () => {
    powershell(`${printer} | Set-CimInstance -Property @{ WorkOffline = $true }`)
    try {
      expect(await printBytes(QUEUE, Buffer.from('late slip'), 'Order 1')).toMatchObject({ ok: false, problem: 'offline' })
      expect(waitingJobs()).toBe(0)
    } finally {
      powershell(`${printer} | Set-CimInstance -Property @{ WorkOffline = $false }`)
    }
    await sleep(2_000)
    expect(slips).toEqual([])
    expect(await printBytes(QUEUE, Buffer.from('reprint'), 'Order 1')).toEqual({ ok: true })
    expect(await slipsArrive(1)).toBe(1)
    expect(slips[0]?.toString()).toBe('reprint')
  })

  it('does the same when the queue is stopped', async () => {
    powershell(`${printer} | Invoke-CimMethod -MethodName Pause | Out-Null`)
    try {
      expect(await printBytes(QUEUE, Buffer.from('late slip'), 'Order 1')).toMatchObject({ ok: false })
      expect(waitingJobs()).toBe(0)
    } finally {
      powershell(`${printer} | Invoke-CimMethod -MethodName Resume | Out-Null`)
    }
    await sleep(2_000)
    expect(slips).toEqual([])
  })

  it('does not call a slip printed that someone removed from the Windows queue', async () => {
    powershell(`${printer} | Invoke-CimMethod -MethodName Pause | Out-Null`)
    try {
      const printing = printBytes(QUEUE, Buffer.from('removed slip'), 'Order 1')
      await sleep(500)
      const removed = promisify(execFile)('powershell', ['-NoProfile', '-Command', `Get-PrintJob -PrinterName '${QUEUE}' | Remove-PrintJob`])
      const result = await printing
      await removed
      expect(result).toMatchObject({ ok: false, detail: 'The slip was removed from the Windows queue.' })
      expect(waitingJobs()).toBe(0)
    } finally {
      powershell(`${printer} | Invoke-CimMethod -MethodName Resume | Out-Null`)
    }
    await sleep(1_000)
    expect(slips).toEqual([])
  })

  it('does the same when nothing answers at the other end of the cable', async () => {
    await switchOff()
    const started = Date.now()
    const result = await printBytes(QUEUE, Buffer.from('late slip'), 'Order 1')
    console.log('dead printer', result, Date.now() - started, 'ms')
    expect(result.ok).toBe(false)
    // Windows is still trying to connect, so it may keep the slip a little longer, marked for deletion.
    console.log('left behind:', powershell(`Get-PrintJob -PrinterName '${QUEUE}' | ForEach-Object { $_.JobStatus }`))
    await switchOn()
    for (let i = 0; i < 40 && waitingJobs() > 0; i++) await sleep(1_000)
    expect(waitingJobs()).toBe(0)
    await sleep(3_000)
    // What matters: the slip never comes out later, next to its reprint.
    expect(slips).toEqual([])
    expect(await printBytes(QUEUE, Buffer.from('reprint'), 'Order 1')).toEqual({ ok: true })
    expect(await slipsArrive(1)).toBe(1)
  })

  // Last, because from here on every slip is hurried.
  it('takes a stuck slip back quickly when the app closes', async () => {
    powershell(`${printer} | Invoke-CimMethod -MethodName Pause | Out-Null`)
    try {
      stopWaiting()
      const started = Date.now()
      expect(await printBytes(QUEUE, Buffer.from('late slip'), 'Order 1')).toMatchObject({ ok: false })
      expect(Date.now() - started).toBeLessThan(7_000)
      expect(waitingJobs()).toBe(0)
    } finally {
      powershell(`${printer} | Invoke-CimMethod -MethodName Resume | Out-Null`)
    }
    await sleep(2_000)
    expect(slips).toEqual([])
  })
})
