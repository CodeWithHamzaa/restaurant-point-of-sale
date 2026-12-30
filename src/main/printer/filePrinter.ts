import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { toEscPos } from '../../core/escpos'
import type { Paper, PrintResult, Printer } from '../../core/types'

/** Writes each slip to a file instead of a printer. Only for tests, and never in the installed app. A file named "broken" makes it fail. */
export class FilePrinter implements Printer {
  constructor(private readonly folder: string) {}

  async print(paper: Paper): Promise<PrintResult> {
    if (existsSync(join(this.folder, 'broken'))) return { ok: false, problem: 'offline' }
    const count = readdirSync(this.folder).filter((name) => name.endsWith('.bin')).length
    writeFileSync(join(this.folder, `${String(count + 1).padStart(4, '0')}.bin`), toEscPos(paper))
    return { ok: true }
  }
}
