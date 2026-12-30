import Database from 'better-sqlite3'
import { DEFAULT_ITEMS, DEFAULT_SETTINGS } from '../core/defaults'
import type { MenuItem, NewSale, Sale, SaleLine, SalesStore, Settings } from '../core/types'
import { UserError } from '../core/validate'

/** Marks a file as ours, so a restore can refuse any other SQLite file. */
export const APPLICATION_ID = 0x434e5452
export const SCHEMA_VERSION = 1

const SCHEMA = `
  CREATE TABLE settings (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL) STRICT;
  CREATE TABLE items (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, price INTEGER NOT NULL CHECK (price >= 0),
    key TEXT NOT NULL, hidden INTEGER NOT NULL, position INTEGER NOT NULL, station TEXT NOT NULL
  ) STRICT;
  CREATE TABLE sales (
    seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, order_no INTEGER NOT NULL,
    business_day TEXT NOT NULL, created_at INTEGER NOT NULL, total INTEGER NOT NULL, cancelled_at INTEGER,
    UNIQUE (business_day, order_no)
  ) STRICT;
  CREATE TABLE sale_lines (
    sale_seq INTEGER NOT NULL REFERENCES sales (seq), position INTEGER NOT NULL, item_id TEXT NOT NULL,
    name TEXT NOT NULL, price INTEGER NOT NULL, qty INTEGER NOT NULL CHECK (qty > 0),
    PRIMARY KEY (sale_seq, position)
  ) STRICT, WITHOUT ROWID;
`

interface SaleRow {
  seq: number
  id: string
  order_no: number
  business_day: string
  created_at: number
  total: number
  cancelled_at: number | null
}

type LineRow = { sale_seq: number; item_id: string; name: string; price: number; qty: number }
type ItemRow = Omit<MenuItem, 'hidden'> & { hidden: number }

export class SqliteStore implements SalesStore {
  readonly db: Database.Database

  constructor(readonly path: string) {
    this.db = new Database(path)
    try {
      this.db.pragma('journal_mode = WAL')
      this.db.pragma('synchronous = FULL')
      this.db.pragma('foreign_keys = ON')
      this.migrate()
    } catch (error) {
      // Windows would keep a damaged file locked, and a backup could not take its place.
      this.db.close()
      throw error
    }
  }

  private migrate(): void {
    const version = this.db.pragma('user_version', { simple: true }) as number
    if (version > SCHEMA_VERSION) throw new UserError('These records were made by a newer version of the app. Install the newest version.')
    if (version === SCHEMA_VERSION) return
    this.db
      .transaction(() => {
        this.db.exec(SCHEMA)
        for (const item of DEFAULT_ITEMS) this.putItem(item)
        this.db.pragma(`application_id = ${APPLICATION_ID}`)
        this.db.pragma(`user_version = ${SCHEMA_VERSION}`)
      })
      .immediate()
  }

  close(): void {
    this.db.close()
  }

  async getSettings(): Promise<Settings> {
    const row = this.db.prepare('SELECT json FROM settings').get() as { json: string } | undefined
    return { ...DEFAULT_SETTINGS, ...(row ? (JSON.parse(row.json) as Partial<Settings>) : {}) }
  }

  async saveSettings(settings: Settings): Promise<void> {
    this.db.prepare('INSERT INTO settings (id, json) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET json = excluded.json').run(JSON.stringify(settings))
  }

  async listItems(): Promise<MenuItem[]> {
    const rows = this.db.prepare('SELECT id, name, price, key, hidden, position, station FROM items ORDER BY position, id').all() as ItemRow[]
    return rows.map((row) => ({ ...row, hidden: row.hidden === 1 }))
  }

  async saveItem(item: MenuItem): Promise<void> {
    this.putItem(item)
  }

  private putItem(item: MenuItem): void {
    this.db
      .prepare(
        `INSERT INTO items (id, name, price, key, hidden, position, station) VALUES (@id, @name, @price, @key, @hidden, @position, @station)
         ON CONFLICT (id) DO UPDATE SET name = excluded.name, price = excluded.price, key = excluded.key, hidden = excluded.hidden, position = excluded.position, station = excluded.station`,
      )
      .run({ ...item, hidden: item.hidden ? 1 : 0 })
  }

  async addSale(sale: NewSale): Promise<Sale> {
    const add = this.db.transaction((): Sale => {
      const existing = this.find(sale.id)
      if (existing) return existing
      const { next } = this.db.prepare('SELECT coalesce(max(order_no), 0) + 1 AS next FROM sales WHERE business_day = ?').get(sale.businessDay) as { next: number }
      const { lastInsertRowid } = this.db
        .prepare('INSERT INTO sales (id, order_no, business_day, created_at, total) VALUES (?, ?, ?, ?, ?)')
        .run(sale.id, next, sale.businessDay, sale.createdAt, sale.total)
      const addLine = this.db.prepare('INSERT INTO sale_lines (sale_seq, position, item_id, name, price, qty) VALUES (?, ?, ?, ?, ?, ?)')
      sale.lines.forEach((l, i) => addLine.run(lastInsertRowid, i, l.itemId, l.name, l.price, l.qty))
      return { ...sale, orderNo: next, cancelledAt: null }
    })
    return add.immediate()
  }

  async cancelSale(id: string, at: number): Promise<Sale> {
    this.db.prepare('UPDATE sales SET cancelled_at = ? WHERE id = ? AND cancelled_at IS NULL').run(at, id)
    const sale = this.find(id)
    if (!sale) throw new UserError('This order is not in the records.')
    return sale
  }

  async getSale(id: string): Promise<Sale | null> {
    return this.find(id)
  }

  async lastSale(): Promise<Sale | null> {
    return this.read('SELECT * FROM sales ORDER BY seq DESC LIMIT 1')[0] ?? null
  }

  async listSales(fromDay: string, toDay: string): Promise<Sale[]> {
    return this.read('SELECT * FROM sales WHERE business_day BETWEEN ? AND ? ORDER BY business_day, order_no', fromDay, toDay)
  }

  async firstBusinessDay(): Promise<string | null> {
    const { day } = this.db.prepare('SELECT min(business_day) AS day FROM sales').get() as { day: string | null }
    return day
  }

  private find(id: string): Sale | null {
    return this.read('SELECT * FROM sales WHERE id = ?', id)[0] ?? null
  }

  /** Reads sales and all their lines with two queries, however many sales there are. */
  private read(query: string, ...args: string[]): Sale[] {
    const rows = this.db.prepare(query).all(...args) as SaleRow[]
    const lines = this.db
      .prepare(`SELECT sale_seq, item_id, name, price, qty FROM sale_lines WHERE sale_seq IN (SELECT seq FROM (${query})) ORDER BY sale_seq, position`)
      .all(...args) as LineRow[]
    const bySale = new Map<number, SaleLine[]>(rows.map((row) => [row.seq, []]))
    for (const l of lines) bySale.get(l.sale_seq)?.push({ itemId: l.item_id, name: l.name, price: l.price, qty: l.qty })
    return rows.map((row) => ({
      id: row.id,
      orderNo: row.order_no,
      businessDay: row.business_day,
      createdAt: row.created_at,
      lines: bySale.get(row.seq) ?? [],
      total: row.total,
      cancelledAt: row.cancelled_at,
    }))
  }
}
