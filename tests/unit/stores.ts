import 'fake-indexeddb/auto'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { SalesStore } from '../../src/core/types'
import { IndexedDbStore } from '../../src/storage/indexedDbStore'
import { SqliteStore } from '../../src/storage/sqliteStore'

export interface Shelf {
  open(): Promise<SalesStore & { close(): void }>
  remove(): void
}

/** Both versions of the store. Every storage and report test runs on each. */
export const STORES: { name: string; make(): Shelf }[] = [
  {
    name: 'SQLite',
    make() {
      const folder = mkdtempSync(join(tmpdir(), 'counter-'))
      return { open: async () => new SqliteStore(join(folder, 'counter.db')), remove: () => rmSync(folder, { recursive: true, force: true }) }
    },
  },
  {
    name: 'IndexedDB',
    make() {
      const name = randomUUID()
      return { open: () => IndexedDbStore.open(name), remove: () => indexedDB.deleteDatabase(name) }
    },
  },
]
