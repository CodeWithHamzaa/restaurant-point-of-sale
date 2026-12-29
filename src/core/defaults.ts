import type { MenuItem, Settings } from './types'

const item = (key: string, id: string, name: string, price: number, position: number, station: string): MenuItem => ({ id, name, price, key, hidden: false, position, station })

/** Sample prices and kitchen counters. The owner changes them in Settings. */
export const DEFAULT_ITEMS: readonly MenuItem[] = [
  item('S', 'special-burger', 'Special burger', 550, 0, 'Burgers'),
  item('E', 'egg-burger', 'Egg burger', 350, 1, 'Burgers'),
  item('P', 'plain-burger', 'Plain burger', 280, 2, 'Burgers'),
  item('Z', 'zinger', 'Zinger', 480, 3, 'Burgers'),
  item('R', 'roll', 'Roll', 300, 4, 'Rolls'),
  item('B', 'broast', 'Broast', 650, 5, 'Burgers'),
  item('F', 'chips', 'Chips', 200, 6, 'Burgers'),
  item('C', 'cold-drink', 'Cold drink', 120, 7, ''),
]

export const DEFAULT_SETTINGS: Settings = {
  restaurantName: 'My Restaurant',
  phone: '',
  paperWidth: 80,
  printerName: '',
  dayStartMinutes: 5 * 60,
  waitMinutes: 25,
  backupFolder: '',
}
