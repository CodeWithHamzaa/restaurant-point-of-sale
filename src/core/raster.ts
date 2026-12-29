import { GLYPHS } from './glyphs'
import type { PaperImage, PaperLine, PaperWidth } from './types'

/** Dots across the paper: 8 to a millimetre on the part that prints. */
export const DOTS: Record<PaperWidth, number> = { 58: 384, 80: 576 }

/** White kept around every letter, so the picture never touches the order. */
const CLEAR = 5
const LINE = 30
const LARGE_LINE = 52
/** Brings a small figure down to the foot of the large letters beside it. */
const DROP = 19

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

export function fromBase64(text: string): Uint8Array {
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
  return Uint8Array.from(bytes)
}

/** A black and white surface, one byte for each dot while drawing. */
class Sheet {
  readonly dots: Uint8Array
  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.dots = new Uint8Array(width * height)
  }

  draw(bytes: Uint8Array, from: number, bytesWide: number, width: number, height: number, left: number, top: number): void {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const on = ((bytes[from + y * bytesWide + (x >> 3)] ?? 0) >> (7 - (x & 7))) & 1
        if (on && left + x >= 0 && left + x < this.width && top + y >= 0 && top + y < this.height) this.dots[(top + y) * this.width + left + x] = 1
      }
    }
  }

  image(image: PaperImage, top: number): void {
    const width = image.bytesWide * 8
    this.draw(fromBase64(image.bits), 0, image.bytesWide, width, image.height, (this.width - width) >> 1, top)
  }

  text(text: string, style: keyof typeof GLYPHS, left: number, top: number): void {
    const { wide, high } = GLYPHS[style]
    const bytes = glyphBytes(style)
    const bytesWide = Math.ceil(wide / 8)
    ;[...text].forEach((char, i) => {
      const code = char.charCodeAt(0)
      const known = code >= 0x20 && code <= 0x7e ? code : 0x3f
      this.draw(bytes, (known - 0x20) * bytesWide * high, bytesWide, wide, high, left + i * wide, top)
    })
  }

  /** Adds what lies behind, except close to anything already drawn. */
  behind(back: Sheet): void {
    const { width, height, dots } = this
    const taken = new Uint8Array(dots.length)
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!dots[y * width + x]) continue
        for (let dy = Math.max(0, y - CLEAR); dy <= Math.min(height - 1, y + CLEAR); dy++) {
          taken.fill(1, dy * width + Math.max(0, x - CLEAR), dy * width + Math.min(width, x + CLEAR + 1))
        }
      }
    }
    for (let i = 0; i < dots.length; i++) if (!taken[i] && back.dots[i]) dots[i] = 1
  }

  pack(): Uint8Array {
    const bytesWide = this.width / 8
    const packed = new Uint8Array(bytesWide * this.height)
    this.dots.forEach((on, i) => {
      const at = Math.floor(i / this.width) * bytesWide + ((i % this.width) >> 3)
      if (on) packed[at] = (packed[at] ?? 0) | (0x80 >> (i % this.width & 7))
    })
    return packed
  }
}

const opened = new Map<string, Uint8Array>()
function glyphBytes(style: keyof typeof GLYPHS): Uint8Array {
  const bytes = opened.get(style) ?? fromBase64(GLYPHS[style].bits)
  opened.set(style, bytes)
  return bytes
}

const heightOf = (line: PaperLine): number => (line.image ? line.image.height + 6 : line.size === 'normal' ? LINE : LARGE_LINE)

/** A slip drawn as one picture, because a printer cannot put its own letters over a picture. */
export function drawSlip(lines: readonly PaperLine[], paperWidth: PaperWidth, picture: PaperImage | null): { bytesWide: number; height: number; bytes: Uint8Array } {
  const width = DOTS[paperWidth]
  const text = lines.reduce((sum, line) => sum + heightOf(line), 0)
  const height = Math.max(text, picture?.height ?? 0)
  const sheet = new Sheet(width, height)
  let top = 0
  for (const line of lines) {
    if (line.image) sheet.image(line.image, top)
    else {
      const style = line.size === 'normal' ? (line.bold ? 'bold' : 'normal') : line.size
      sheet.text(line.text, style, line.align === 'center' ? (width - line.text.length * GLYPHS[style].wide) >> 1 : 0, top)
      if (line.end !== undefined) sheet.text(line.end, 'normal', width - line.end.length * GLYPHS.normal.wide, top + (line.size === 'normal' ? 0 : DROP))
    }
    top += heightOf(line)
  }
  if (picture) {
    const back = new Sheet(width, height)
    back.image(picture, (height - picture.height) >> 1)
    sheet.behind(back)
  }
  return { bytesWide: width / 8, height, bytes: sheet.pack() }
}
