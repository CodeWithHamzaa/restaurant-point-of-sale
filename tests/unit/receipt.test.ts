import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DEFAULT_ITEMS, DEFAULT_SETTINGS } from '../../src/core/defaults'
import { toEscPos } from '../../src/core/escpos'
import { COLUMNS, dayReportPaper, receiptPaper, slipsOf, testPaper } from '../../src/core/receipt'
import { dayReport } from '../../src/core/reports'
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
const night = sale(47, at(1, 5, 15), [zinger(2), drink, platter])
const sales = [sale(1, at(18, 0), [zinger(3)]), sale(2, at(18, 4), [drink], at(18, 6)), night]

const folder = new URL('../golden/', import.meta.url)

/** `UPDATE_GOLDEN=1 npx vitest run receipt` writes the samples again after a wanted change. Read the .txt files before saving them. */
function checkSample(name: string, paper: Paper) {
  const bytes = Buffer.from(toEscPos(paper))
  const text = paper.lines.map((l) => ' '.repeat(l.align === 'center' ? Math.floor((COLUMNS[paper.width] - l.text.length * (l.size === 'big' ? 2 : 1)) / 2) : 0) + l.text + '\n' + (l.cut ? '\n~~~~~~~~ cut ~~~~~~~~\n\n' : '')).join('')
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
    for (const l of paper.lines) expect(l.text.length).toBeLessThanOrEqual(COLUMNS[paperWidth] / (l.size === 'big' ? 2 : 1))
  })

  it('prints every item and the total in double size, and the price below in small', () => {
    const { lines } = receiptPaper(small, shop, [])
    expect(lines.filter((l) => l.size === 'big').map((l) => l.text.replace(/\s+/g, ' '))).toEqual(['Order 12', '2 Zinger', '1 Cold drink', '1 Chips', 'Total Rs 1,280'])
    const prices = lines.filter((l) => l.text.includes(' each '))
    expect(prices.map((l) => l.text.trim().replace(/\s+/g, ' '))).toEqual(['480 each 960', '120 each 120', '200 each 200'])
  })

  it('ends the receipt with the name, the phone and a thank you', () => {
    expect(receiptPaper(night, shop, []).lines.slice(-3).map((l) => l.text)).toEqual(['Bijli Burger', '0300 0000000', 'Thank you, come again'])
  })
})

describe('one slip for each kitchen counter', () => {
  const pizza: SaleLine = { itemId: 'pizza', name: 'Pizza', price: 900, qty: 1 }
  const menu = [...DEFAULT_ITEMS, { id: 'pizza', name: 'Pizza', price: 900, key: '', hidden: false, position: 8, station: 'Pizza' }]
  const names = (lines: SaleLine[]) => slipsOf(lines, menu).map((slip) => [slip.station, ...slip.lines.map((l) => l.name)])

  it('keeps an order for one counter on one slip', () => {
    expect(names([zinger(2), { ...drink }])).toEqual([['Burgers', 'Zinger', 'Cold drink']])
    expect(names([drink, roll])).toEqual([['Rolls', 'Cold drink', 'Roll']])
    expect(names([drink])).toEqual([['', 'Cold drink']])
  })

  it('splits an order for two or three counters, with every item on exactly one slip', () => {
    expect(names([pizza, roll, drink, zinger(1)])).toEqual([
      ['Burgers', 'Cold drink', 'Zinger'],
      ['Rolls', 'Roll'],
      ['Pizza', 'Pizza'],
    ])
  })

  it('cuts between the slips, and gives each the order number and the whole total', () => {
    const paper = receiptPaper(mixed, { ...DEFAULT_SETTINGS, restaurantName: 'Bijli Burger' }, menu, true)
    const text = paper.lines.map((l) => l.text.trim().replace(/\s+/g, ' '))
    expect(paper.lines.filter((l) => l.cut)).toHaveLength(1)
    expect(paper.lines.at(-1)?.cut).toBeUndefined()
    for (const part of ['REPRINT', 'Order 13', 'Total Rs 1,380', 'Total of 2 slips']) expect(text.filter((t) => t === part)).toHaveLength(2)
    expect(text).toEqual(expect.arrayContaining(['Slip 1 of 2', 'Slip 2 of 2', 'Burgers', 'Rolls']))
    const bytes = Buffer.from(toEscPos(paper)).toString('latin1')
    expect(bytes.split('\x1dVB\x00')).toHaveLength(3)
  })
})
