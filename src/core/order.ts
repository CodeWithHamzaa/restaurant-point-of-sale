import type { MenuItem, SaleLine } from './types'

/** The order being entered. `count` holds the digits typed before an item letter. */
export interface Order {
  lines: SaleLine[]
  count: string
}

export type OrderAction =
  | { type: 'digit'; digit: string }
  | { type: 'item'; item: MenuItem }
  | { type: 'back' }
  | { type: 'clear' }

export const EMPTY_ORDER: Order = { lines: [], count: '' }
export const MAX_QTY = 999

export const lineTotal = (line: Pick<SaleLine, 'price' | 'qty'>): number => line.price * line.qty
export const orderTotal = (lines: readonly SaleLine[]): number => lines.reduce((sum, line) => sum + lineTotal(line), 0)
export const itemCount = (lines: readonly SaleLine[]): number => lines.reduce((sum, line) => sum + line.qty, 0)
export const isEmpty = (order: Order): boolean => order.lines.length === 0 && order.count === ''

export function updateOrder(order: Order, action: OrderAction): Order {
  switch (action.type) {
    case 'digit': {
      if (!/^[0-9]$/.test(action.digit)) return order
      const count = (order.count + action.digit).replace(/^0+/, '')
      return Number(count) > MAX_QTY ? order : { ...order, count }
    }
    case 'item': {
      const { id: itemId, name, price } = action.item
      const qty = order.count === '' ? 1 : Number(order.count)
      const last = order.lines.at(-1)
      // Z Z Z grows one line. Anything else starts a new line, so Backspace takes back only the latest entry.
      if (last?.itemId === itemId && last.price === price && order.count === '' && last.qty < MAX_QTY) {
        return { lines: [...order.lines.slice(0, -1), { ...last, qty: last.qty + 1 }], count: '' }
      }
      return { lines: [...order.lines, { itemId, name, price, qty }], count: '' }
    }
    case 'back':
      return order.count !== '' ? { ...order, count: order.count.slice(0, -1) } : { ...order, lines: order.lines.slice(0, -1) }
    case 'clear':
      return EMPTY_ORDER
  }
}

/** One line for each item, in the order first said, so the kitchen reads each item once. */
export function combineLines(lines: readonly SaleLine[]): SaleLine[] {
  const combined: SaleLine[] = []
  for (const line of lines) {
    const same = combined.find((l) => l.itemId === line.itemId && l.price === line.price && l.name === line.name)
    if (same) same.qty += line.qty
    else combined.push({ ...line })
  }
  return combined
}
