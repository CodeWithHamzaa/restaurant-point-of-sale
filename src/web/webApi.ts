import { addDays } from '../core/businessDay'
import { CounterService } from '../core/service'
import type { CounterApi, Printer } from '../core/types'
import { IndexedDbStore } from '../storage/indexedDbStore'
import { SAMPLE_DAYS, SAMPLE_SHOP, sampleSales } from './sampleData'

const DB_NAME = 'tez-counter'

/** The website has no printer. The screen draws the paper it is handed in the print event. */
const screenPrinter: Printer = { print: async () => ({ ok: true }) }

class WebApi extends CounterService implements CounterApi {
  readonly kind = 'web'
  readonly web = {
    resetSampleData: async () => {
      this.webStore.close()
      await new Promise<void>((resolve, reject) => {
        const request = indexedDB.deleteDatabase(DB_NAME)
        request.onsuccess = () => resolve()
        request.onerror = () => reject(request.error)
      })
      location.reload()
    },
  }

  constructor(private readonly webStore: IndexedDbStore) {
    super(webStore, screenPrinter)
  }
}

export async function openWebApi(): Promise<CounterApi> {
  const store = await IndexedDbStore.open(DB_NAME)
  const api = new WebApi(store)
  if ((await store.firstBusinessDay()) === null) await store.saveSettings({ ...(await store.getSettings()), ...SAMPLE_SHOP })
  const today = await api.today()
  const known = await store.listSales(addDays(today, 1 - SAMPLE_DAYS), today)
  const samples = sampleSales(today, Date.now(), new Set(known.map((sale) => sale.businessDay)))
  if (samples.length > 0) await store.addSamples(samples)
  return api
}
