import type { CSSProperties } from 'react'
import { COLUMNS } from '../../core/receipt'
import type { Paper } from '../../core/types'

/** Draws a slip the way the printer would: the same letters across, tall and big letters stretched. */
export function PaperView({ paper }: { paper: Paper }) {
  return (
    <div className="paper" data-width={paper.width} style={{ '--columns': COLUMNS[paper.width] } as CSSProperties}>
      <div className="paper-text">
        {paper.lines.map((line, i) => (
          <div key={i} className={`paper-line is-${line.size} ${line.align === 'center' ? 'text-center' : ''} ${line.bold ? 'font-bold' : ''}`}>
            <span>{line.text}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
