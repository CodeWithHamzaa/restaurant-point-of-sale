import type { MenuItem, Settings } from './types'

const item = (key: string, id: string, name: string, price: number, position: number, station: string): MenuItem => ({ id, name, price, key, hidden: false, position, station })

/** Where food is made and handed out. An order for both prints a slip for each. */
export const STATIONS: readonly string[] = ['Counter 1', 'Counter 2']

/** Sample prices and counters. The owner changes them in Settings. */
export const DEFAULT_ITEMS: readonly MenuItem[] = [
  item('S', 'special-burger', 'Special burger', 550, 0, 'Counter 1'),
  item('E', 'egg-burger', 'Egg burger', 350, 1, 'Counter 1'),
  item('P', 'plain-burger', 'Plain burger', 280, 2, 'Counter 1'),
  item('Z', 'zinger', 'Zinger', 480, 3, 'Counter 1'),
  item('R', 'roll', 'Roll', 300, 4, 'Counter 2'),
  item('B', 'broast', 'Broast', 650, 5, 'Counter 1'),
  item('F', 'chips', 'Chips', 200, 6, 'Counter 1'),
  item('C', 'cold-drink', 'Cold drink', 120, 7, ''),
]

export const DEFAULT_SETTINGS: Settings = {
  restaurantName: 'My Restaurant',
  phone: '',
  paperWidth: 80,
  printerName: '',
  dayStartMinutes: 5 * 60,
  waitMinutes: 25,
  picture: null,
  backupFolder: '',
}
