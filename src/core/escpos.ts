import type { Paper, PaperLine } from './types'

const ESC = 0x1b
const GS = 0x1d
const LF = 0x0a

/** GS ! n: the low half is extra height, the high half is extra width. */
const SIZE: Record<PaperLine['size'], number> = { normal: 0x00, tall: 0x01, big: 0x11 }

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

function fromBase64(text: string): number[] {
  const bytes: number[] = []
  let held = 0
  let bits = 0
  for (const char of text.replace(/=+$/, '')) {
    held = ((held << 6) | BASE64.indexOf(char)) & 0xffff
    bits += 6
    if (bits >= 8) {
      bits -= 8
      bytes.push((held >> bits) & 0xff)
    }
  }
  return bytes
}

function feedAndCut(bytes: number[]): void {
  bytes.push(ESC, 0x64, 3) // feed three lines, so the last one clears the tear bar on printers without a cutter
  bytes.push(GS, 0x56, 0x42, 0) // GS V B 0 feeds to the cutter and cuts
}

/** The exact bytes a receipt printer understands (ESC/POS). */
export function toEscPos(paper: Paper): Uint8Array {
  const bytes: number[] = [ESC, 0x40] // ESC @ clears whatever the last job left behind
  for (const line of paper.lines) {
    bytes.push(ESC, 0x61, line.align === 'center' ? 1 : 0)
    if (line.image) {
      const { bytesWide, height, bits } = line.image
      // GS v 0 prints dots. Even the cheapest receipt printers know it.
      bytes.push(GS, 0x76, 0x30, 0, bytesWide & 0xff, bytesWide >> 8, height & 0xff, height >> 8, ...fromBase64(bits))
      continue
    }
    bytes.push(ESC, 0x45, line.bold ? 1 : 0)
    bytes.push(GS, 0x21, SIZE[line.size])
    for (const char of line.text) {
      const code = char.charCodeAt(0)
      // Control codes inside a name would be printer commands, so only printable letters pass.
      bytes.push(code >= 0x20 && code <= 0x7e ? code : 0x3f)
    }
    bytes.push(LF)
    if (line.cut) feedAndCut(bytes)
  }
  feedAndCut(bytes)
  return Uint8Array.from(bytes)
}
