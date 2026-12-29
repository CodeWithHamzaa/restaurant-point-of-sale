import { STATIONS } from './defaults'
import { MAX_QTY, orderTotal } from './order'
import type { MenuItem, OrderDraft, PaperImage, Settings } from './types'
import { WAIT_LINES } from './urduLines'

/** An error whose message is written for the person at the counter. */
export class UserError extends Error {
  override name = 'UserError'
}

const MAX_PRICE = 1_000_000

/** Curly quotes and accents become their plain form, because receipt printers only hold basic letters. */
export function plainText(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
}

function printableText(value: unknown, label: string, max: number, required: boolean): string {
  const text = plainText(typeof value === 'string' ? value : '')
  if (required && text === '') throw new UserError(`${label} is empty. Type it first.`)
  if (text.length > max) throw new UserError(`${label} is too long. Use ${max} letters or fewer.`)
  if (/[^\x20-\x7e]/.test(text)) throw new UserError(`${label} has letters the receipt printer cannot print. Use English letters and numbers.`)
  return text
}

/** A readable id, because a photo is matched to its item by this name: 'Chicken wings' becomes 'chicken-wings'. */
export function newItemId(name: string, items: readonly MenuItem[]): string {
  const base = plainText(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item'
  const taken = new Set(items.map((item) => item.id))
  let id = base
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`
  return id
}

/** The largest side of the picture behind the order, in dots, 8 to a millimetre. It fits both papers. */
export const PICTURE_SIZE = 320

/** The dots go straight to the printer, so a wrong count would come out as pages of rubbish. */
function checkPicture(picture: PaperImage | null): PaperImage | null {
  if (picture === null) return null
  const { bytesWide, height, bits } = picture
  const sizes = Number.isSafeInteger(bytesWide) && Number.isSafeInteger(height) && bytesWide > 0 && height > 0 && bytesWide * 8 <= PICTURE_SIZE && height <= PICTURE_SIZE
  const letters = 4 * Math.ceil((bytesWide * height) / 3)
  if (!sizes || typeof bits !== 'string' || bits.length !== letters || !/^[A-Za-z0-9+/]*={0,2}$/.test(bits)) throw new UserError('This picture cannot be printed. Choose another one.')
  return { text: '[picture]', bytesWide, height, bits }
}

export function checkItem(item: MenuItem, others: readonly MenuItem[]): MenuItem {
  const name = printableText(item.name, 'The item name', 40, true)
  if (!Number.isSafeInteger(item.price) || item.price < 0 || item.price > MAX_PRICE) {
    throw new UserError(`The price must be whole rupees, from 0 to ${MAX_PRICE}.`)
  }
  const key = String(item.key).trim().toUpperCase()
  if (!/^[A-Z]?$/.test(key)) throw new UserError('The key must be one letter from A to Z.')
  const visible = others.filter((other) => other.id !== item.id && !other.hidden)
  const holder = visible.find((other) => key !== '' && other.key === key)
  if (holder && !item.hidden) throw new UserError(`${key} is already the key for ${holder.name}. Choose another letter.`)
  if (item.station !== '' && !STATIONS.includes(item.station)) throw new UserError('Choose one of the counters in the list.')
  if (!item.id) throw new UserError('This item has no id.')
  const position = Number.isSafeInteger(item.position) ? item.position : 0
  return { id: item.id, name, price: item.price, key, hidden: Boolean(item.hidden), position, station: item.station }
}

export function checkSettings(settings: Settings): Settings {
  const { paperWidth, dayStartMinutes, waitMinutes } = settings
  if (waitMinutes !== 0 && !WAIT_LINES[waitMinutes]) throw new UserError('Choose one of the waiting times in the list.')
  if (paperWidth !== 58 && paperWidth !== 80) throw new UserError('Paper width must be 58 or 80 millimetres.')
  if (!Number.isSafeInteger(dayStartMinutes) || dayStartMinutes < 0 || dayStartMinutes > 12 * 60) {
    throw new UserError('The business day must start between midnight and noon.')
  }
  return {
    restaurantName: printableText(settings.restaurantName, 'The restaurant name', 40, true),
    phone: printableText(settings.phone, 'The phone number', 30, false),
    paperWidth,
    dayStartMinutes,
    waitMinutes,
    picture: checkPicture(settings.picture),
    printerName: String(settings.printerName),
    backupFolder: String(settings.backupFolder),
  }
}

/** The screen never sends a bad order. This stops one from reaching the records if it ever does. */
export function checkDraft(draft: OrderDraft): OrderDraft {
  if (!draft.id) throw new UserError('This order has no id.')
  if (draft.lines.length === 0) throw new UserError('The order is empty.')
  for (const line of draft.lines) {
    const whole = Number.isSafeInteger(line.qty) && Number.isSafeInteger(line.price)
    if (!line.itemId || !line.name || !whole || line.qty < 1 || line.price < 0) throw new UserError('This order has a line that makes no sense.')
  }
  if (draft.lines.some((line) => line.qty > MAX_QTY * 100) || !Number.isSafeInteger(orderTotal(draft.lines))) {
    throw new UserError('This order is too large.')
  }
  return draft
}
