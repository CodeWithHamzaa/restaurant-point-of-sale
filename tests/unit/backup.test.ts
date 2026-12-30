import Database from 'better-sqlite3'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { BackupStatus } from '../../src/core/types'
import { swapIn } from '../../src/main/backup'
import { Records } from '../../src/main/records'

const roll = { itemId: 'roll', name: 'Roll', price: 300, qty: 1 }
const zinger = { itemId: 'zinger', name: 'Zinger', price: 480, qty: 2 }

let place: string
let usb: string
let records: Records
let heard: BackupStatus[]

const open = (name = 'laptop') => new Records(join(place, name), { print: async () => ({ ok: true }) }, () => {}, (status) => heard.push(status))
const sell = (from: Records, line = roll) => from.service.finishOrder({ id: randomUUID(), lines: [line] })
const useFolder = async (from: Records, change = {}) => {
  const { settings } = await from.service.start()
  await from.service.saveSettings({ ...settings, backupFolder: usb, ...change })
}
const files = () => readdirSync(usb).sort()

beforeEach(() => {
  place = mkdtempSync(join(tmpdir(), 'backup-'))
  usb = join(place, 'usb')
  mkdirSync(usb)
  heard = []
  records = open()
})
afterEach(async () => {
  await records.close()
  rmSync(place, { recursive: true, force: true })
})

describe('daily backup', () => {
  it('does nothing until a folder is chosen', async () => {
    expect(await records.backUpNow()).toEqual({ lastBackupAt: null, lastFile: null, error: null })
    expect(files()).toEqual([])
  })

  it('writes one file for the day, with nothing beside it, and brings it up to date', async () => {
    await useFolder(records)
    await sell(records)
    const first = await records.backUpNow()
    await sell(records)
    // Two at once must not meet in the same file.
    await Promise.all([records.backUpNow(), records.backUpNow()])
    expect(first.lastFile).toMatch(/^tez-counter-\d{4}-\d\d-\d\d\.db$/)
    expect(files()).toEqual([first.lastFile])
    expect(records.checkRestore(join(usb, first.lastFile ?? '')).sales).toBe(2)
    expect(heard.every((status) => status.error === null)).toBe(true)
  })

  it('says so when the USB stick is gone, and works again when it is back', async () => {
    await useFolder(records)
    rmSync(usb, { recursive: true })
    expect((await records.backUpNow()).error).toContain('backup folder is gone')
    await sell(records)
    mkdirSync(usb)
    expect((await records.backUpNow()).error).toBeNull()
  })

  it('keeps the newest 60 days, and never touches a file of another name', async () => {
    await useFolder(records)
    for (let i = 0; i < 70; i++) writeFileSync(join(usb, `tez-counter-20${String(10 + (i % 10))}-01-${String(10 + Math.floor(i / 10))}.db`), 'old')
    writeFileSync(join(usb, 'family photos.db'), 'mine')
    await records.backUpNow()
    expect(files().filter((name) => name.startsWith('tez-counter-'))).toHaveLength(60)
    expect(files()).toContain('family photos.db')
  })
})

describe('a stick that comes from another laptop', () => {
  it('keeps the orders already on it, and gives them back', async () => {
    await useFolder(records)
    for (let i = 0; i < 5; i++) await sell(records)
    const { lastFile } = await records.backUpNow()
    await records.close()

    // A new laptop with the same stick backs up at once, before anyone thinks of restoring.
    const fresh = open('new laptop')
    await useFolder(fresh)
    expect((await fresh.backUpNow()).error).toBeNull()
    await fresh.backUpNow()
    const kept = files().filter((name) => name.includes('-kept-'))
    expect(kept).toHaveLength(1)
    expect(files()).toHaveLength(2)
    expect(files()).toContain(lastFile)
    const found = fresh.checkRestore(join(usb, kept[0] ?? ''))
    expect(found.sales).toBe(5)
    await fresh.restore(found.path)
    expect((await fresh.service.start()).lastSale?.orderNo).toBe(5)
    await fresh.close()
  })
})

describe('restore', () => {
  it('works when the records open but their settings cannot be read', async () => {
    await useFolder(records)
    await sell(records)
    const { lastFile } = await records.backUpNow()
    const store = (records as unknown as { open: { store: { getSettings(): Promise<unknown> } } }).open.store
    store.getSettings = () => Promise.reject(new Error('database disk image is malformed'))
    const found = records.checkRestore(join(usb, lastFile ?? ''))
    await records.restore(found.path)
    expect((await records.service.start()).lastSale?.orderNo).toBe(1)
  })

  it('brings back every order, item and setting on another laptop', async () => {
    await useFolder(records, { restaurantName: 'Test Grill', printerName: 'Old printer' })
    const sales = [await sell(records), await sell(records, zinger)]
    await records.service.cancelSale(sales[0]?.id ?? '')
    const item = (await records.service.start()).items[0]
    if (!item) throw new Error('no item')
    await records.service.saveItem({ ...item, price: 999 })
    const { lastFile } = await records.backUpNow()
    const day = sales[0]?.businessDay ?? ''
    const before = { day: await records.service.listDay(day), report: await records.service.dayReport(day), items: (await records.service.start()).items }

    const other = open('new laptop')
    await sell(other)
    const { settings } = await other.service.start()
    await other.service.saveSettings({ ...settings, printerName: 'New printer' })
    const found = other.checkRestore(join(usb, lastFile ?? ''))
    expect(found).toMatchObject({ sales: 2, firstDay: day, lastDay: day })
    await other.restore(found.path)

    const after = await other.service.start()
    expect(await other.service.listDay(day)).toEqual(before.day)
    expect(await other.service.dayReport(day)).toEqual(before.report)
    expect(after.items).toEqual(before.items)
    // The printer belongs to the laptop, everything else comes from the backup.
    expect(after.settings).toMatchObject({ restaurantName: 'Test Grill', printerName: 'New printer', backupFolder: usb })
    // The next order carries on after the restored ones.
    expect((await sell(other)).orderNo).toBe(3)

    // What was on the laptop before is still there, moved aside.
    const aside = readdirSync(join(place, 'new laptop')).find((name) => name.startsWith('before-restore-') && name.endsWith('.db'))
    await other.close()
    const kept = new Database(join(place, 'new laptop', aside ?? ''))
    expect(kept.prepare('SELECT count(*) AS n FROM sales').get()).toEqual({ n: 1 })
    kept.close()
  })

  it('refuses a damaged file, another file, or one that was not checked, and changes nothing', async () => {
    await useFolder(records)
    for (let i = 0; i < 60; i++) await sell(records)
    const { lastFile } = await records.backUpNow()
    const good = join(usb, lastFile ?? '')
    const bytes = readFileSync(good)
    const damaged = join(usb, 'damaged.db')
    writeFileSync(damaged, Buffer.concat([bytes.subarray(0, 8192), Buffer.alloc(bytes.length - 8192, 0x5a)]))
    writeFileSync(join(usb, 'cut.db'), bytes.subarray(0, bytes.length >> 1))
    writeFileSync(join(usb, 'letter.db'), 'Dear sir')
    const foreign = new Database(join(usb, 'foreign.db'))
    foreign.exec('CREATE TABLE sales (id)')
    foreign.close()
    for (const name of ['damaged.db', 'cut.db', 'letter.db', 'foreign.db']) expect(() => records.checkRestore(join(usb, name)), name).toThrow(/not a backup|damaged/)
    await expect(records.restore(damaged)).rejects.toThrow('Choose the backup file again')
    records.checkRestore(good)
    await expect(records.restore(damaged)).rejects.toThrow('Choose the backup file again')
    expect((await records.service.listDay((await records.service.start()).today)).length).toBe(60)
    expect(readFileSync(good).equals(bytes)).toBe(true)
  })

  it('always leaves records in place, and never a moment without any', () => {
    const [copy, file, aside] = ['copy', 'file', 'aside'].map((name) => join(place, name)) as [string, string, string]
    writeFileSync(file, 'old')
    writeFileSync(`${file}-wal`, 'old side')
    writeFileSync(copy, 'new')
    swapIn(copy, file, aside)
    expect([file, aside, `${aside}-wal`].map((path) => readFileSync(path, 'utf8'))).toEqual(['new', 'old', 'old side'])
    expect(existsSync(`${file}-wal`)).toBe(false)
    // When the new file cannot take its place, the old records are still there.
    expect(() => swapIn(join(place, 'missing'), file, join(place, 'aside again'))).toThrow()
    expect(readFileSync(file, 'utf8')).toBe('new')
  })

  it('is the way out when the records themselves are damaged', async () => {
    await useFolder(records)
    await sell(records)
    const { lastFile } = await records.backUpNow()
    await records.close()
    writeFileSync(join(place, 'laptop', 'counter.db'), 'broken')
    records = open()
    expect(() => records.service).toThrow('Restore the newest backup')
    const found = records.checkRestore(join(usb, lastFile ?? ''))
    await records.restore(found.path)
    expect((await records.service.start()).lastSale?.orderNo).toBe(1)
    expect(existsSync(join(place, 'laptop', 'restore.db'))).toBe(false)
  })
})
