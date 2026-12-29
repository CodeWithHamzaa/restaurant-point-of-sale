import { dayLabel, timeLabel } from './businessDay'
import { STATIONS } from './defaults'
import { amount, rupees } from './money'
import { lineTotal } from './order'
import type { DayReport, MenuItem, Paper, PaperLine, PaperWidth, Sale, SaleLine, Settings } from './types'
import { WAIT_LINES } from './urduLines'

/** Letters across the paper in the printer's standard font. */
export const COLUMNS: Record<PaperWidth, number> = { 58: 32, 80: 48 }

type Style = Partial<Omit<PaperLine, 'text'>>
type Shop = Pick<Settings, 'restaurantName' | 'phone' | 'paperWidth' | 'waitMinutes' | 'picture'>

const line = (text: string, style: Style = {}): PaperLine => ({ text, align: 'left', size: 'normal', bold: false, ...style })
const center = (text: string, style: Style = {}): PaperLine => line(text, { align: 'center', ...style })

function wrap(text: string, width: number): string[] {
  const rows: string[] = []
  let row = ''
  for (let word of text.split(' ')) {
    if (row !== '' && row.length + 1 + word.length > width) {
      rows.push(row)
      row = ''
    }
    while (word.length > width) {
      rows.push(word.slice(0, width))
      word = word.slice(width)
    }
    row = row === '' ? word : `${row} ${word}`
  }
  rows.push(row)
  return rows
}

/** Text on the left, a figure on the right. Long text wraps under itself and never runs into the figure. */
function row(columns: number, left: string, right: string, indent = 0, style: Style = {}): PaperLine[] {
  const width = columns - indent - right.length - 1
  return wrap(left, width).map((text, i) => {
    const start = (i === 0 ? '' : ' '.repeat(indent)) + text
    return line(i === 0 ? start.padEnd(columns - right.length) + right : start, style)
  })
}

function itemRow(columns: number, qty: number, name: string, figure: string, qtyWidth: number, style: Style): PaperLine[] {
  const indent = qtyWidth + 1
  const [first, ...rest] = wrap(name, columns - indent - figure.length - 1)
  const start = `${String(qty).padStart(qtyWidth)} ${first}`
  return [
    line(start.padEnd(columns - figure.length) + figure, style),
    ...rest.map((text) => line(' '.repeat(indent) + text, style)),
  ]
}

const qtyWidthOf = (entries: readonly { qty: number }[]): number => Math.max(2, ...entries.map((e) => String(e.qty).length))

/** Read across a busy kitchen: the count and the food are large, and the price is small on the same line, which saves paper. */
function orderedItem(columns: number, sold: SaleLine, qtyWidth: number): PaperLine[] {
  const indent = qtyWidth + 1
  const figure = amount(lineTotal(sold))
  const room = columns - figure.length - 1
  // A long name gives up its width before it takes a second line.
  const big = indent + sold.name.length <= Math.floor(room / 2)
  return wrap(sold.name, (big ? Math.floor(room / 2) : room) - indent).map((text, i) => ({
    ...line(`${(i === 0 ? String(sold.qty) : '').padStart(qtyWidth)} ${text}`, { size: big ? 'big' : 'tall', bold: true }),
    ...(i === 0 ? { end: figure } : {}),
  }))
}

function totalRow(columns: number, total: number): PaperLine[] {
  const figure = rupees(total)
  // A very large total on narrow paper keeps its height and gives up its width.
  const fits = 'Total '.length + figure.length <= columns / 2
  return row(fits ? columns / 2 : columns, 'Total', figure, 0, { size: fits ? 'big' : 'tall', bold: true })
}

/** One group of lines for each counter in the order. Items without one join the first. */
export function slipsOf(lines: readonly SaleLine[], menu: readonly MenuItem[]): { station: string; lines: SaleLine[] }[] {
  const stationOf = new Map(menu.map((item) => [item.id, item.station]))
  const wanted = new Set(lines.map((l) => stationOf.get(l.itemId) ?? ''))
  const stations = STATIONS.filter((station) => wanted.has(station))
  const first = stations[0] ?? ''
  return (stations.length === 0 ? [''] : stations).map((station) => ({ station, lines: lines.filter((l) => (stationOf.get(l.itemId) || first) === station) }))
}

/** The customer hands each slip to its own counter. An order made at one counter is a single slip. */
export function receiptPaper(sale: Sale, shop: Shop, menu: readonly MenuItem[], reprint = false): Paper {
  const columns = COLUMNS[shop.paperWidth]
  const rule = line('-'.repeat(columns))
  const wait = WAIT_LINES[shop.waitMinutes]
  const slips = slipsOf(sale.lines, menu)
  const when = `${dayLabel(clockDay(sale.createdAt))}  ${timeLabel(sale.createdAt)}`
  const contact = `${shop.restaurantName}  ${shop.phone}`.trim()
  const foot = [
    rule,
    ...totalRow(columns, sale.total),
    // Without this, the total would seem wrong next to the few items above it.
    ...(slips.length === 1 ? [] : [center(`Total of ${slips.length} slips`)]),
    ...(contact.length <= columns ? [contact] : [...wrap(shop.restaurantName, columns), shop.phone]).map((text) => center(text, { bold: true })),
    ...(wait ? [{ ...center(wait.text), image: wait }] : [center('Thank you, come again')]),
  ]
  const lines = slips.flatMap((slip, i): PaperLine[] => {
    const qtyWidth = Math.max(...slip.lines.map((l) => String(l.qty).length))
    const part = slips.length === 1 ? '' : `${i + 1} of ${slips.length}`
    const own: PaperLine[] = [
      ...(reprint ? [center('REPRINT', { size: 'big', bold: true })] : []),
      ...(slip.station === '' ? [line(`Order ${sale.orderNo}`, { bold: true })] : row(columns, slip.station, `Order ${sale.orderNo}`, 0, { bold: true })),
      line((when.padEnd(columns - part.length) + part).trimEnd()),
      rule,
      ...slip.lines.flatMap((l) => orderedItem(columns, l, qtyWidth)),
      // The total, the waiting time and the restaurant are on the first slip. Repeating them would only use paper.
      ...(i === 0 ? foot : []),
    ]
    return i === slips.length - 1 ? own : own.map((l, at) => (at === own.length - 1 ? { ...l, cut: true } : l))
  })
  return { width: shop.paperWidth, lines, ...(shop.picture ? { picture: shop.picture } : {}) }
}

/** The receipt shows the calendar date on the wall, even when the sale counts for the night before. */
function clockDay(at: number): string {
  const d = new Date(at)
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

export function dayReportPaper(report: DayReport, shop: Shop): Paper {
  const columns = COLUMNS[shop.paperWidth]
  const rule = line('-'.repeat(columns))
  const qtyWidth = qtyWidthOf(report.items)
  const cancelled = report.cancelled.flatMap((sale) => row(columns, `Order ${sale.orderNo}, ${timeLabel(sale.createdAt)}`, amount(sale.total)))
  const lines = [
    center('Day end', { size: 'big', bold: true }),
    center(dayLabel(report.day)),
    ...wrap(shop.restaurantName, columns).map((text) => center(text)),
    rule,
    ...(report.items.length === 0 ? [center('No items sold')] : report.items.flatMap((i) => itemRow(columns, i.qty, i.name, amount(i.amount), qtyWidth, {}))),
    rule,
    ...row(columns, 'Orders', amount(report.orders)),
    ...row(columns, 'Total sales', rupees(report.total), 0, { size: 'tall', bold: true }),
    rule,
    ...row(columns, `Cancelled orders: ${report.cancelled.length}`, amount(report.cancelledTotal)),
    ...cancelled,
    ...(report.cancelled.length === 0 ? [] : [line('Not counted in the total.')]),
  ]
  return { width: shop.paperWidth, lines }
}

export function testPaper(shop: Shop): Paper {
  const columns = COLUMNS[shop.paperWidth]
  const ruler = '1234567890'.repeat(5).slice(0, columns)
  return {
    width: shop.paperWidth,
    lines: [
      center('Printer works', { size: 'big', bold: true }),
      center(`${shop.paperWidth} mm paper`),
      line(ruler),
      center('The numbers above should fit'),
      center('on one line, edge to edge.'),
    ],
  }
}
