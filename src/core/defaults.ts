import type { MenuItem, Settings } from './types'

const item = (key: string, id: string, name: string, price: number, position: number): MenuItem => ({ id, name, price, key, hidden: false, position })

/** Sample prices. The owner changes them in Settings. */
export const DEFAULT_ITEMS: readonly MenuItem[] = [
  item('S', 'special-burger', 'Special burger', 550, 0),
  item('E', 'egg-burger', 'Egg burger', 350, 1),
  item('P', 'plain-burger', 'Plain burger', 280, 2),
  item('Z', 'zinger', 'Zinger', 480, 3),
  item('R', 'roll', 'Roll', 300, 4),
  item('B', 'broast', 'Broast', 650, 5),
  item('F', 'chips', 'Chips', 200, 6),
  item('C', 'cold-drink', 'Cold drink', 120, 7),
]

export const DEFAULT_SETTINGS: Settings = {
  restaurantName: 'My Restaurant',
  phone: '',
  paperWidth: 80,
  printerName: '',
  dayStartMinutes: 5 * 60,
  backupFolder: '',
}
