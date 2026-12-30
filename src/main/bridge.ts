/** What may cross between the screens and the records. Nothing else is reachable from a page. */
export const METHODS = [
  'start',
  'finishOrder',
  'reprint',
  'reprintLast',
  'cancelSale',
  'listDay',
  'dayReport',
  'printDayReport',
  'monthReport',
  'dashboard',
  'today',
  'firstBusinessDay',
  'saveSettings',
  'saveItem',
  'listPrinters',
  'printTest',
  'chooseBackupFolder',
  'backupNow',
  'backupStatus',
  'chooseRestoreFile',
  'restore',
] as const
export type Method = (typeof METHODS)[number]

/** Electron adds its own words to an error that crosses, so errors cross as answers. */
export type Answer = { value: unknown } | { problem: string }

export interface Bridge {
  call(method: Method, ...args: unknown[]): Promise<Answer>
  on(channel: 'print' | 'backup', listener: (event: unknown) => void): () => void
}
