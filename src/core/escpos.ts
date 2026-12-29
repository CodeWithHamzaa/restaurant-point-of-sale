import { drawSlip, fromBase64 } from './raster'
import { COLUMNS } from './receipt'
import type { Paper, PaperLine } from './types'

const ESC = 0x1b
const GS = 0x1d
const LF = 0x0a
const BAND = 128

/** GS ! n: the low half is extra height, the high half is extra width. */
const SIZE: Record<PaperLine['size'], number> = { normal: 0x00, tall: 0x01, big: 0x11 }

/** GS v 0 prints dots. Even the cheapest receipt printers know it. Sent in bands, because small printers have little memory. */
function dots(bytes: number[], bytesWide: number, height: number, picture: Uint8Array): void {
  for (let top = 0; top < height; top += BAND) {
    const rows = Math.min(BAND, height - top)
    bytes.push(GS, 0x76, 0x30, 0, bytesWide & 0xff, bytesWide >> 8, rows & 0xff, rows >> 8)
    for (const byte of picture.subarray(top * bytesWide, (top + rows) * bytesWide)) bytes.push(byte)
  }
}

function letters(bytes: number[], text: string): void {
  for (const char of text) {
    const code = char.charCodeAt(0)
    // Control codes inside a name would be printer commands, so only printable letters pass.
    bytes.push(code >= 0x20 && code <= 0x7e ? code : 0x3f)
  }
}

function feedAndCut(bytes: number[], width: Paper['width']): void {
  // Small printers mostly have no cutter, so the last line must clear the tear bar. The cut command itself feeds the wide ones.
  bytes.push(ESC, 0x64, width === 58 ? 3 : 1)
  // GS V B 0 feeds to the cutter and makes the partial cut: a small bridge of paper stays, so the slips hang together until pulled.
  bytes.push(GS, 0x56, 0x42, 0)
}

function slipsOnPaper(lines: readonly PaperLine[]): PaperLine[][] {
  const slips: PaperLine[][] = [[]]
  for (const line of lines) {
    slips.at(-1)?.push(line)
    if (line.cut) slips.push([])
  }
  return slips
}

/** The exact bytes a receipt printer understands (ESC/POS). */
export function toEscPos(paper: Paper): Uint8Array {
  const bytes: number[] = [ESC, 0x40] // ESC @ clears whatever the last job left behind
  if (paper.picture) {
    // The picture lies behind the first slip only. The others are drawn the same way, so all letters look alike.
    slipsOnPaper(paper.lines).forEach((lines, i) => {
      const slip = drawSlip(lines, paper.width, i === 0 ? (paper.picture ?? null) : null)
      bytes.push(ESC, 0x61, 0)
      dots(bytes, slip.bytesWide, slip.height, slip.bytes)
      feedAndCut(bytes, paper.width)
    })
    return Uint8Array.from(bytes)
  }
  for (const line of paper.lines) {
    bytes.push(ESC, 0x61, line.align === 'center' ? 1 : 0)
    if (line.image) {
      dots(bytes, line.image.bytesWide, line.image.height, fromBase64(line.image.bits))
      if (line.cut) feedAndCut(bytes, paper.width)
      continue
    }
    bytes.push(ESC, 0x45, line.bold ? 1 : 0)
    bytes.push(GS, 0x21, SIZE[line.size])
    letters(bytes, line.text)
    if (line.end !== undefined) {
      const used = line.text.length * (line.size === 'big' ? 2 : 1)
      bytes.push(ESC, 0x45, 0, GS, 0x21, SIZE.normal)
      letters(bytes, line.end.padStart(COLUMNS[paper.width] - used))
    }
    bytes.push(LF)
    if (line.cut) feedAndCut(bytes, paper.width)
  }
  feedAndCut(bytes, paper.width)
  return Uint8Array.from(bytes)
}
