import { dayLabel, timeLabel } from './businessDay'
import { amount, rupees } from './money'
import { lineTotal } from './order'
import type { DayReport, Paper, PaperLine, PaperWidth, Sale, SaleLine, Settings } from './types'

/** Letters across the paper in the printer's standard font. */
export const COLUMNS: Record<PaperWidth, number> = { 58: 32, 80: 48 }

type Style = Partial<Omit<PaperLine, 'text'>>
type Shop = Pick<Settings, 'restaurantName' | 'phone' | 'paperWidth'>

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

/** Read across a busy kitchen: the count and the food fill the width of the paper, and the price is small under them. */
function orderedItem(columns: number, sold: SaleLine, qtyWidth: number): PaperLine[] {
  const indent = qtyWidth + 1
  const names = wrap(sold.name, columns / 2 - indent)
  const figure = amount(lineTotal(sold))
  // Not '2 x 480', because a second number so near the count can be read as the count.
  const each = `${amount(sold.price)} each`
  const start = Math.min(indent * 2, columns - each.length - figure.length - 1)
  return [
    ...names.map((text, i) => line((i === 0 ? String(sold.qty).padStart(qtyWidth) : ' '.repeat(qtyWidth)) + ` ${text}`, { size: 'big', bold: true })),
    line((' '.repeat(start) + each).padEnd(columns - figure.length) + figure),
  ]
}

function totalRow(columns: number, total: number): PaperLine[] {
  const figure = rupees(total)
  // A very large total on narrow paper keeps its height and gives up its width.
  const fits = 'Total '.length + figure.length <= columns / 2
  return row(fits ? columns / 2 : columns, 'Total', figure, 0, { size: fits ? 'big' : 'tall', bold: true })
}

export function receiptPaper(sale: Sale, shop: Shop, reprint = false): Paper {
  const columns = COLUMNS[shop.paperWidth]
  const rule = line('-'.repeat(columns))
  const qtyWidth = Math.max(...sale.lines.map((l) => String(l.qty).length))
  const lines = [
    ...(reprint ? [center('REPRINT', { size: 'big', bold: true })] : []),
    center(`Order ${sale.orderNo}`, { size: 'big', bold: true }),
    center(`${dayLabel(clockDay(sale.createdAt))}  ${timeLabel(sale.createdAt)}`),
    rule,
    ...sale.lines.flatMap((l) => orderedItem(columns, l, qtyWidth)),
    rule,
    ...totalRow(columns, sale.total),
    rule,
    ...wrap(shop.restaurantName, columns).map((text) => center(text, { bold: true })),
    ...(shop.phone === '' ? [] : [center(shop.phone)]),
    center('Thank you, come again'),
  ]
  return { width: shop.paperWidth, lines }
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
