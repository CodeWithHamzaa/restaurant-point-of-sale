import type { MenuItem } from './types'

export type CounterKey =
  | { type: 'digit'; digit: string }
  | { type: 'item'; item: MenuItem }
  | { type: 'unknown'; letter: string }
  | { type: 'back' }
  | { type: 'clear' }
  | { type: 'finish' }
  | { type: 'reprint' }

export interface KeyPress {
  key: string
  code: string
  ctrlKey: boolean
  altKey: boolean
  metaKey: boolean
}

/** Turns a key press on the counter screen into what the cashier meant, or null for keys we leave alone. */
export function readKey(press: KeyPress, items: readonly MenuItem[]): CounterKey | null {
  if (press.ctrlKey || press.altKey || press.metaKey) return null
  // The number pad counts as digits even when Num Lock is off.
  const digit = /^(?:Numpad|Digit)([0-9])$/.exec(press.code)?.[1] ?? /^[0-9]$/.exec(press.key)?.[0]
  if (digit !== undefined) return { type: 'digit', digit }
  switch (press.key) {
    case 'Enter':
      return { type: 'finish' }
    case 'Backspace':
      return { type: 'back' }
    case 'Escape':
      return { type: 'clear' }
    case '/':
      return { type: 'reprint' }
  }
  if (press.code === 'Slash' || press.code === 'NumpadDivide') return { type: 'reprint' }
  // With an Urdu keyboard layout the key is not a Latin letter, so fall back to its place on the keyboard.
  const letter = /^[a-z]$/i.test(press.key) ? press.key : /^Key([A-Z])$/.exec(press.code)?.[1]
  if (letter === undefined) return null
  const item = items.find((i) => !i.hidden && i.key === letter.toUpperCase())
  return item ? { type: 'item', item } : { type: 'unknown', letter: letter.toUpperCase() }
}
