import type { PaperImage } from '../../core/types'
import { PICTURE_SIZE } from '../../core/validate'

/** How much ink the darkest part gets. The picture lies behind the order and must stay faint. */
const INK = 0.3

/** Turns a photo into black dots. A printer has no grey, so each dot passes its error on to its neighbours (Floyd-Steinberg). */
export async function pictureDots(file: Blob): Promise<PaperImage> {
  const photo = await createImageBitmap(file)
  const scale = PICTURE_SIZE / Math.max(photo.width, photo.height)
  const bytesWide = Math.max(1, Math.round((photo.width * scale) / 8))
  const width = bytesWide * 8
  const height = Math.max(1, Math.round(photo.height * scale))
  const canvas = new OffscreenCanvas(width, height)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No canvas.')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, width, height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(photo, 0, 0, width, height)
  const { data } = context.getImageData(0, 0, width, height)
  const grey = Float32Array.from({ length: width * height }, (_, i) => 0.299 * (data[i * 4] ?? 0) + 0.587 * (data[i * 4 + 1] ?? 0) + 0.114 * (data[i * 4 + 2] ?? 0))

  // Stretch from the darkest to the lightest, because a pale or blurry photo prints as an even grey.
  const sorted = grey.toSorted()
  const dark = sorted[Math.floor(sorted.length * 0.02)] ?? 0
  const light = sorted[Math.floor(sorted.length * 0.98)] ?? 255
  if (light - dark > 8) grey.forEach((value, i) => (grey[i] = ((value - dark) / (light - dark)) * 255))

  grey.forEach((value, i) => (grey[i] = 255 - (255 - Math.min(255, Math.max(0, value))) * INK))

  const bytes = new Uint8Array(bytesWide * height)
  const pass = (x: number, y: number, error: number) => {
    if (x >= 0 && x < width && y < height) grey[y * width + x] = (grey[y * width + x] ?? 0) + error
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const value = grey[y * width + x] ?? 255
      const black = value < 128
      if (black) bytes[y * bytesWide + (x >> 3)] = (bytes[y * bytesWide + (x >> 3)] ?? 0) | (0x80 >> (x & 7))
      const error = (value - (black ? 0 : 255)) / 16
      pass(x + 1, y, error * 7)
      pass(x - 1, y + 1, error * 3)
      pass(x, y + 1, error * 5)
      pass(x + 1, y + 1, error)
    }
  }
  return { text: '[picture]', bytesWide, height, bits: btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join('')) }
}
