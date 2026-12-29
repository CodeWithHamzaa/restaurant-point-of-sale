import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DEFAULT_ITEMS, DEFAULT_SETTINGS } from '../../src/core/defaults'
import { toEscPos } from '../../src/core/escpos'
import { COLUMNS, dayReportPaper, receiptPaper, slipsOf, testPaper } from '../../src/core/receipt'
import { dayReport } from '../../src/core/reports'
import { checkSettings } from '../../src/core/validate'
import { WAIT_LINES } from '../../src/core/urduLines'
import type { Paper, PaperWidth, Sale, SaleLine } from '../../src/core/types'

const at = (h: number, min: number, day = 14) => new Date(2026, 2, day, h, min).getTime()
const sale = (orderNo: number, createdAt: number, lines: SaleLine[], cancelledAt: number | null = null): Sale => ({
  id: `sale-${orderNo}`,
  orderNo,
  businessDay: '2026-03-14',
  createdAt,
  lines,
  total: lines.reduce((sum, l) => sum + l.price * l.qty, 0),
  cancelledAt,
})
const zinger = (qty: number): SaleLine => ({ itemId: 'zinger', name: 'Zinger', price: 480, qty })
const drink: SaleLine = { itemId: 'cold-drink', name: 'Cold drink', price: 120, qty: 1 }
const platter: SaleLine = { itemId: 'platter', name: 'Family broast platter with extra garlic', price: 125000, qty: 12 }

const small = sale(12, at(20, 41), [zinger(2), drink, { itemId: 'chips', name: 'Chips', price: 200, qty: 1 }])
const roll: SaleLine = { itemId: 'roll', name: 'Roll', price: 300, qty: 1 }
const mixed = sale(13, at(20, 45), [roll, zinger(2), drink])
const checker = { text: '[picture]', bytesWide: 20, height: 160, bits: Buffer.alloc(20 * 160, 0x11).toString('base64') }
const night = sale(47, at(1, 5, 15), [zinger(2), drink, platter])
const sales = [sale(1, at(18, 0), [zinger(3)]), sale(2, at(18, 4), [drink], at(18, 6)), night]

const folder = new URL('../golden/', import.meta.url)

/** `UPDATE_GOLDEN=1 npx vitest run receipt` writes the samples again after a wanted change. Read the .txt files before saving them. */
function checkSample(name: string, paper: Paper) {
  const bytes = Buffer.from(toEscPos(paper))
  const text = paper.lines.map((l) => ' '.repeat(l.align === 'center' && !l.image ? Math.floor((COLUMNS[paper.width] - l.text.length * (l.size === 'big' ? 2 : 1)) / 2) : 0) + l.text + (l.end === undefined ? '' : l.end.padStart(COLUMNS[paper.width] - l.text.length * (l.size === 'big' ? 2 : 1))) + '\n' + (l.cut ? '\n~~~~~~~~ cut ~~~~~~~~\n\n' : '')).join('')
  if (process.env.UPDATE_GOLDEN) {
    mkdirSync(folder, { recursive: true })
    writeFileSync(new URL(`${name}.bin`, folder), bytes)
    writeFileSync(new URL(`${name}.txt`, folder), text)
  }
  expect(text).toBe(readFileSync(new URL(`${name}.txt`, folder), 'utf8'))
  expect(bytes.equals(readFileSync(new URL(`${name}.bin`, folder)))).toBe(true)
}

describe.each([58, 80] satisfies PaperWidth[])('paper of %i mm', (paperWidth) => {
  const shop = { ...DEFAULT_SETTINGS, restaurantName: 'Bijli Burger', phone: '0300 0000000', paperWidth }
  const papers: [string, Paper][] = [
    ['receipt', receiptPaper(night, shop, [])],
    ['small', receiptPaper(small, shop, [])],
    ['one-counter', receiptPaper(small, shop, DEFAULT_ITEMS)],
    ['two-counters', receiptPaper(mixed, shop, DEFAULT_ITEMS)],
    ['picture', receiptPaper(mixed, { ...shop, picture: checker }, DEFAULT_ITEMS)],
    ['reprint', receiptPaper(night, shop, [], true)],
    ['day-end', dayReportPaper(dayReport('2026-03-14', sales), shop)],
    ['day-end-empty', dayReportPaper(dayReport('2026-03-14', []), shop)],
    ['test', testPaper(shop)],
    ['largest', receiptPaper(sale(9999, at(20, 0), [{ itemId: 'x', name: 'W'.repeat(40), price: 1_000_000, qty: 99900 }]), shop, [])],
  ]

  it.each(papers)('prints the same bytes as the saved sample: %s', (name, paper) => {
    checkSample(`${name}-${paperWidth}`, paper)
  })

  it.each(papers)('never runs past the edge: %s', (_name, paper) => {
    for (const l of paper.lines) {
      if (l.image) expect(l.image.bytesWide * 8).toBeLessThanOrEqual(COLUMNS[paperWidth] * 12)
      else expect(l.text.length * (l.size === 'big' ? 2 : 1) + (l.end ? l.end.length + 1 : 0)).toBeLessThanOrEqual(COLUMNS[paperWidth])
    }
  })

  it('prints every item on one line, large with its price small, and the total large', () => {
    const { lines } = receiptPaper(small, shop, [])
    expect(lines.filter((l) => l.size === 'big').map((l) => [l.text.replace(/\s+/g, ' '), l.end])).toEqual([
      ['2 Zinger', '960'],
      ['1 Cold drink', '120'],
      ['1 Chips', '200'],
      ['Total Rs 1,280', undefined],
    ])
  })

  it('ends with the name and the phone, and thanks in one language', () => {
    expect(receiptPaper(night, shop, []).lines.at(-2)?.text).toBe('Bijli Burger  0300 0000000')
    expect(receiptPaper(night, { ...shop, waitMinutes: 0 }, []).lines.at(-1)?.text).toBe('Thank you, come again')
  })
})

describe('one slip for each counter', () => {
  const menu = DEFAULT_ITEMS
  const names = (lines: SaleLine[]) => slipsOf(lines, menu).map((slip) => [slip.station, ...slip.lines.map((l) => l.name)])

  it('keeps an order for one counter on one slip', () => {
    expect(names([zinger(2), { ...drink }])).toEqual([['Counter 1', 'Zinger', 'Cold drink']])
    expect(names([drink, roll])).toEqual([['Counter 2', 'Cold drink', 'Roll']])
    expect(names([drink])).toEqual([['', 'Cold drink']])
  })

  it('splits an order for both counters, with every item on exactly one slip', () => {
    expect(names([roll, drink, zinger(1)])).toEqual([
      ['Counter 1', 'Cold drink', 'Zinger'],
      ['Counter 2', 'Roll'],
    ])
  })

  it('cuts between the slips, and prints the whole total once', () => {
    const paper = receiptPaper(mixed, { ...DEFAULT_SETTINGS, restaurantName: 'Bijli Burger' }, menu, true)
    const text = paper.lines.map((l) => l.text.trim().replace(/\s+/g, ' '))
    expect(paper.lines.filter((l) => l.cut)).toHaveLength(1)
    expect(paper.lines.at(-1)?.cut).toBeUndefined()
    expect(text.filter((t) => t === 'REPRINT')).toHaveLength(2)
    for (const part of ['Total Rs 1,380', 'Total of 2 slips']) expect(text.filter((t) => t === part)).toHaveLength(1)
    expect(text).toEqual(expect.arrayContaining(['Counter 1 Order 13', 'Counter 2 Order 13', 'Sat 14 Mar 2026 8:45 PM 1 of 2', 'Sat 14 Mar 2026 8:45 PM 2 of 2']))
    const bytes = Buffer.from(toEscPos(paper)).toString('latin1')
    expect(bytes.split('\x1dVB\x00')).toHaveLength(3)
  })
})

describe('the picture of the restaurant', () => {
  const picture = { text: '[picture]', bytesWide: 2, height: 3, bits: Buffer.from([1, 2, 3, 4, 5, 6]).toString('base64') }

  /** The dots of the first slip as the printer gets them, rebuilt from the bytes. */
  const printedDots = (paper: Paper) => {
    const bytes = Buffer.from(toEscPos(paper))
    const rows: Buffer[] = []
    let at = bytes.indexOf(Buffer.from([0x1d, 0x76, 0x30, 0]))
    while (bytes[at] === 0x1d && bytes[at + 1] === 0x76) {
      const wide = bytes.readUInt16LE(at + 4)
      const high = bytes.readUInt16LE(at + 6)
      at += 8
      for (let y = 0; y < high; y++, at += wide) rows.push(bytes.subarray(at, at + wide))
    }
    return { dot: (x: number, y: number) => ((rows[y]?.[x >> 3] ?? 0) >> (7 - (x & 7))) & 1, high: rows.length, wide: (rows[0]?.length ?? 0) * 8 }
  }

  it.each([58, 80] satisfies PaperWidth[])('lies behind the order without touching a letter, on %i mm', (paperWidth) => {
    const solid = { text: '[picture]', bytesWide: 40, height: 320, bits: Buffer.alloc(40 * 320, 0xff).toString('base64') }
    const blank = { ...solid, bits: Buffer.alloc(40 * 320).toString('base64') }
    const paper = (picture: typeof solid) => receiptPaper(small, { ...DEFAULT_SETTINGS, paperWidth, picture }, [])
    const [letters, both] = [printedDots(paper(blank)), printedDots(paper(solid))]
    expect(both.wide).toBe(paperWidth === 58 ? 384 : 576)
    let behind = 0
    let touching = 0
    for (let y = 0; y < both.high; y++) {
      for (let x = 0; x < both.wide; x++) {
        if (letters.dot(x, y)) {
          if (!both.dot(x, y)) touching++
        } else if (both.dot(x, y)) {
          behind++
          if (letters.dot(x - 3, y) || letters.dot(x + 3, y) || letters.dot(x, y - 3) || letters.dot(x, y + 3)) touching++
        }
      }
    }
    expect(touching).toBe(0)
    expect(behind).toBeGreaterThan(20_000)
  })

  it('is refused when its dots do not add up or it is too large', () => {
    expect(checkSettings({ ...DEFAULT_SETTINGS, picture }).picture).toEqual(picture)
    for (const wrong of [{ height: 4 }, { bytesWide: 0 }, { bytesWide: 41 }, { bits: 'AQID<BUG' }]) {
      expect(() => checkSettings({ ...DEFAULT_SETTINGS, picture: { ...picture, ...wrong } })).toThrow('cannot be printed')
    }
  })
})

describe('the waiting line in Urdu', () => {
  const shop = { ...DEFAULT_SETTINGS, restaurantName: 'Bijli Burger' }

  it('is printed once, with the minutes from the settings, and can be left out', () => {
    const waiting = (waitMinutes: number) => receiptPaper(mixed, { ...shop, waitMinutes }, DEFAULT_ITEMS).lines.filter((l) => l.image)
    expect(waiting(25).map((l) => l.text)).toEqual(['پرچی لینے کے بعد 25 منٹ تک انتظار فرمائیں، شکریہ'])
    expect(waiting(40)[0]?.text).toContain('40')
    expect(waiting(0)).toEqual([])
  })

  it('sends exactly the dots it promises for every waiting time, or the printer would print rubbish', () => {
    for (const image of Object.values(WAIT_LINES)) {
      const line = { text: image.text, align: 'center' as const, size: 'normal' as const, bold: false }
      const bytes = Buffer.from(toEscPos({ width: 58, lines: [{ ...line, image }] }))
      const start = bytes.indexOf(Buffer.from([0x1d, 0x76, 0x30, 0]))
      const size = bytes.readUInt16LE(start + 4) * bytes.readUInt16LE(start + 6)
      expect(bytes.subarray(start + 8, start + 8 + size).toString('base64')).toBe(image.bits)
      expect([...bytes.subarray(start + 8 + size)]).toEqual([0x1b, 0x64, 3, 0x1d, 0x56, 0x42, 0])
    }
  })
})
