import { DEFAULT_ITEMS, DEFAULT_SETTINGS, STATIONS } from '../core/defaults'
import type { MenuItem, NewSale, Sale, SalesStore, Settings } from '../core/types'
import { UserError } from '../core/validate'

/** `seq` keeps the order of saving, which the clock cannot promise. */
type StoredSale = Sale & { seq?: number }

const result = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('The browser could not read its storage.'))
  })

const finished = (tx: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('The browser could not save.'))
  })

const clean = (stored: StoredSale): Sale => {
  const { seq: _seq, ...sale } = stored
  return sale
}

export class IndexedDbStore implements SalesStore {
  private constructor(private readonly db: IDBDatabase) {}

  /** `onDeleted` is called when another tab deletes the database under this one. */
  static async open(name: string, onDeleted?: () => void): Promise<IndexedDbStore> {
    const request = indexedDB.open(name, 1)
    request.onupgradeneeded = () => {
      const sales = request.result.createObjectStore('sales', { keyPath: 'seq', autoIncrement: true })
      sales.createIndex('id', 'id', { unique: true })
      sales.createIndex('order', ['businessDay', 'orderNo'], { unique: true })
      request.result.createObjectStore('settings')
      const items = request.result.createObjectStore('items', { keyPath: 'id' })
      for (const item of DEFAULT_ITEMS) items.put(item)
    }
    const db = await result(request)
    // Another tab deleting or upgrading the database must not hang on this one.
    db.onversionchange = () => {
      db.close()
      onDeleted?.()
    }
    return new IndexedDbStore(db)
  }

  close(): void {
    this.db.close()
  }

  async getSettings(): Promise<Settings> {
    const saved = (await result(this.db.transaction('settings').objectStore('settings').get('all'))) as Partial<Settings> | undefined
    return { ...DEFAULT_SETTINGS, ...saved }
  }

  async saveSettings(settings: Settings): Promise<void> {
    const tx = this.write('settings')
    tx.objectStore('settings').put(settings, 'all')
    await finished(tx)
  }

  async listItems(): Promise<MenuItem[]> {
    const items = (await result(this.db.transaction('items').objectStore('items').getAll())) as MenuItem[]
    // Items saved in a browser by an earlier version have no counter, or one that is gone.
    return items.map((item) => ({ ...item, station: STATIONS.includes(item.station) ? item.station : '' })).sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : 1))
  }

  async saveItem(item: MenuItem): Promise<void> {
    const tx = this.write('items')
    tx.objectStore('items').put(item)
    await finished(tx)
  }

  async addSale(sale: NewSale): Promise<Sale> {
    const tx = this.write('sales')
    const done = finished(tx)
    const sales = tx.objectStore('sales')
    const existing = (await result(sales.index('id').get(sale.id))) as StoredSale | undefined
    if (existing) return clean(existing)
    const ofDay = IDBKeyRange.bound([sale.businessDay, 0], [sale.businessDay, Infinity])
    const last = (await result(sales.index('order').openCursor(ofDay, 'prev')))?.value as StoredSale | undefined
    const saved: Sale = { ...sale, orderNo: (last?.orderNo ?? 0) + 1, cancelledAt: null }
    sales.add(saved)
    await done
    return saved
  }

  /** Writes finished sales as they are, and skips any that another tab has just written. Only the sample data uses this. */
  async addSamples(samples: readonly Sale[]): Promise<void> {
    const tx = this.write('sales')
    const sales = tx.objectStore('sales')
    for (const sale of samples) {
      sales.add(sale).onerror = (event) => {
        event.preventDefault() // Without this, one known sale would undo all the others.
        event.stopPropagation()
      }
    }
    await finished(tx)
  }

  async cancelSale(id: string, at: number): Promise<Sale> {
    const tx = this.write('sales')
    const done = finished(tx)
    const sales = tx.objectStore('sales')
    const sale = (await result(sales.index('id').get(id))) as StoredSale | undefined
    if (!sale) throw new UserError('This order is not in the records.')
    if (sale.cancelledAt === null) {
      sale.cancelledAt = at
      sales.put(sale)
    }
    await done
    return clean(sale)
  }

  async getSale(id: string): Promise<Sale | null> {
    const sale = (await result(this.db.transaction('sales').objectStore('sales').index('id').get(id))) as StoredSale | undefined
    return sale ? clean(sale) : null
  }

  async lastSale(): Promise<Sale | null> {
    const cursor = await result(this.db.transaction('sales').objectStore('sales').openCursor(null, 'prev'))
    return cursor ? clean(cursor.value as StoredSale) : null
  }

  async listSales(fromDay: string, toDay: string): Promise<Sale[]> {
    const range = IDBKeyRange.bound([fromDay, 0], [toDay, Infinity])
    const sales = (await result(this.db.transaction('sales').objectStore('sales').index('order').getAll(range))) as StoredSale[]
    return sales.map(clean)
  }

  async firstBusinessDay(): Promise<string | null> {
    const cursor = await result(this.db.transaction('sales').objectStore('sales').index('order').openCursor())
    return cursor ? (cursor.value as Sale).businessDay : null
  }

  /** `strict` asks the browser to reach the disk before it says the sale is saved. */
  private write(store: 'sales' | 'settings' | 'items'): IDBTransaction {
    return this.db.transaction(store, 'readwrite', { durability: 'strict' })
  }
}
