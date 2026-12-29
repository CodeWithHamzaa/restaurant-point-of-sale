/** Shared types. Money is always whole rupees, days are 'YYYY-MM-DD', months are 'YYYY-MM'. */

export type PaperWidth = 58 | 80

export interface MenuItem {
  id: string
  name: string
  price: number
  /** One letter A-Z, or '' for an item sold by mouse only. Unique among items that are not hidden. */
  key: string
  hidden: boolean
  position: number
  /** One of STATIONS, the counter that makes it. Each counter in an order gets its own slip. '' joins whatever slip there is. */
  station: string
}

export interface Settings {
  restaurantName: string
  phone: string
  paperWidth: PaperWidth
  /** Windows printer queue name, '' until one is chosen. */
  printerName: string
  /** Minutes after midnight at which a new business day begins. */
  dayStartMinutes: number
  /** The waiting time printed in Urdu on every slip, 0 for none. */
  waitMinutes: number
  /** The restaurant's own picture, printed faintly behind the order. Already turned into dots. */
  picture: PaperImage | null
  /** Folder for the daily backup, '' until one is chosen. */
  backupFolder: string
}

/** Name and price are copied from the menu, so later menu changes never reach an old sale. */
export interface SaleLine {
  itemId: string
  name: string
  price: number
  qty: number
}

/** The id is made before saving, so sending the same order twice stores it once. */
export interface OrderDraft {
  id: string
  lines: SaleLine[]
}

export interface Sale {
  id: string
  orderNo: number
  businessDay: string
  createdAt: number
  lines: SaleLine[]
  total: number
  cancelledAt: number | null
}

export interface NewSale extends OrderDraft {
  businessDay: string
  createdAt: number
  total: number
}

/** One interface, two versions: SQLite for the desktop app and IndexedDB for the website. */
export interface SalesStore {
  getSettings(): Promise<Settings>
  saveSettings(settings: Settings): Promise<void>
  listItems(): Promise<MenuItem[]>
  /** Adds the item, or replaces the one with the same id. */
  saveItem(item: MenuItem): Promise<void>
  /** Gives the next order number of the business day and stores the sale in one transaction. */
  addSale(sale: NewSale): Promise<Sale>
  /** Marks a sale cancelled. A sale already cancelled keeps its first time. */
  cancelSale(id: string, at: number): Promise<Sale>
  getSale(id: string): Promise<Sale | null>
  /** The sale saved most recently, cancelled or not. */
  lastSale(): Promise<Sale | null>
  /** Sales of the business days from..to, both included, oldest first. */
  listSales(fromDay: string, toDay: string): Promise<Sale[]>
  firstBusinessDay(): Promise<string | null>
}

export interface ItemTotal {
  itemId: string
  name: string
  qty: number
  amount: number
}

export interface DayReport {
  day: string
  orders: number
  total: number
  items: ItemTotal[]
  cancelled: Sale[]
  cancelledTotal: number
}

export interface DayTotal {
  day: string
  orders: number
  total: number
}

export interface MonthReport {
  month: string
  days: DayTotal[]
  orders: number
  total: number
}

export interface Dashboard {
  fromDay: string
  toDay: string
  days: DayTotal[]
  orders: number
  total: number
  top: ItemTotal[]
  /** Items on the menu outside the top list, fewest sold first, including those never sold. */
  slow: ItemTotal[]
}

/** Black dots for what the printer's own letters cannot say. One bit is one dot, base64, left to right and top to bottom. */
export interface PaperImage {
  text: string
  bytesWide: number
  height: number
  bits: string
}

export interface PaperLine {
  text: string
  align: 'left' | 'center'
  size: 'normal' | 'tall' | 'big'
  bold: boolean
  /** A figure in small letters at the right edge of the same line. */
  end?: string
  /** The paper is cut below this line, and another slip follows. */
  cut?: true
  /** Printed in place of the text. */
  image?: PaperImage
}

/** What a slip of paper says. The printer bytes are made from it. */
export interface Paper {
  width: PaperWidth
  /** Lies faintly behind the first slip. */
  picture?: PaperImage
  lines: PaperLine[]
}

export type PrintProblem = 'no-printer' | 'offline' | 'paper-out' | 'not-found' | 'failed'

export type PrintResult = { ok: true } | { ok: false; problem: PrintProblem; detail?: string }

/** What a print job is for: a sale's receipt, a day end report, or the test page. */
export type PrintSubject = { kind: 'receipt'; saleId: string; orderNo: number } | { kind: 'day'; day: string } | { kind: 'test' }

/** `reprint` marks the slip, so one order is not cooked twice by mistake. */
export interface PrintJob {
  jobId: number
  subject: PrintSubject
  reprint: boolean
  paper: Paper
}

export type PrintEvent = PrintJob & { result: PrintResult }

export interface Printer {
  print(paper: Paper, settings: Settings): Promise<PrintResult>
}

export interface BackupStatus {
  lastBackupAt: number | null
  lastFile: string | null
  error: string | null
}

export interface StartData {
  settings: Settings
  items: MenuItem[]
  lastSale: Sale | null
  today: string
}

/** Everything the screens may ask for. The desktop app and the website each provide one. */
export interface CounterApi {
  readonly kind: 'desktop' | 'web'
  start(): Promise<StartData>
  /** Resolves once the sale is safely stored. Printing carries on afterwards and never delays it. */
  finishOrder(draft: OrderDraft): Promise<Sale>
  /** Queues a receipt. Refuses a cancelled order. */
  reprint(saleId: string): Promise<void>
  reprintLast(): Promise<Sale>
  cancelSale(saleId: string): Promise<Sale>
  listDay(day: string): Promise<Sale[]>
  dayReport(day: string): Promise<DayReport>
  printDayReport(day: string): Promise<void>
  monthReport(month: string): Promise<MonthReport>
  dashboard(days: number): Promise<Dashboard>
  today(): Promise<string>
  firstBusinessDay(): Promise<string | null>
  saveSettings(settings: Settings): Promise<Settings>
  saveItem(item: MenuItem): Promise<MenuItem[]>
  /** Called after every print attempt, good or bad. Returns a function that stops listening. */
  onPrint(listener: (event: PrintEvent) => void): () => void
  /** Only the desktop app has these. */
  desktop?: DesktopApi
  /** Only the website has these. */
  web?: { resetSampleData(): Promise<void> }
}

export interface DesktopApi {
  listPrinters(): Promise<string[]>
  printTest(): Promise<void>
  chooseBackupFolder(): Promise<string | null>
  backupNow(): Promise<BackupStatus>
  backupStatus(): Promise<BackupStatus>
  onBackup(listener: (status: BackupStatus) => void): () => void
  /** Asks for a backup file and checks it. Returns null if the person closed the window. */
  chooseRestoreFile(): Promise<RestoreCandidate | null>
  /** Replaces all data with the chosen file. The current data is copied aside first. */
  restore(path: string): Promise<void>
}

export interface RestoreCandidate {
  path: string
  sales: number
  firstDay: string | null
  lastDay: string | null
}
