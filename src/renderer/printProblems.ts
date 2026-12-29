import type { PrintProblem } from '../core/types'

export const WHAT_TO_DO: Record<PrintProblem, string> = {
  'no-printer': 'No printer is chosen. Choose one in Settings.',
  offline: 'The printer is off or unplugged. Switch it on.',
  'paper-out': 'The printer is out of paper. Put in a new roll.',
  'not-found': 'Windows cannot find the printer. Check its cable.',
  failed: 'The printer did not answer. Check its cable and paper.',
}
