// Draws, as black and white dots, what the receipt needs beyond the printer's own letters:
// the Urdu waiting line, and a set of letters for slips with a picture behind the text.
// Run `node scripts/receipt-art.mjs` after a change here. It writes src/core/urduLines.ts and src/core/glyphs.ts.
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const MINUTES = [10, 15, 20, 25, 30, 40, 60]
const waitLine = (minutes) => `پرچی لینے کے بعد ${minutes} منٹ تک انتظار فرمائیں، شکریہ`
const WIDTH = 384 // the dots across 58 mm paper, so one drawing fits both widths

const font = (file) => readFileSync(new URL(`../node_modules/@fontsource/${file}`, import.meta.url)).toString('base64')
const face = (name, weight, file) => `@font-face { font-family: ${name}; font-weight: ${weight}; src: url(data:font/woff2;base64,${font(file)}) }`
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
const page = await browser.newPage({ viewport: { width: WIDTH, height: 300 } })

/** The page as rows of bytes, one bit for each dot. */
async function dots(width, height, trim) {
  await page.evaluate(() => document.fonts.ready)
  const png = (await page.screenshot({ clip: { x: 0, y: 0, width, height } })).toString('base64')
  return page.evaluate(
    async ([data, trim]) => {
      const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
      const context = new OffscreenCanvas(picture.width, picture.height).getContext('2d')
      context.drawImage(picture, 0, 0)
      const { data: pixels, width, height } = context.getImageData(0, 0, picture.width, picture.height)
      let lines = Array.from({ length: height }, (_, y) => {
        const line = new Uint8Array(Math.ceil(width / 8))
        for (let x = 0; x < width; x++) if (pixels[(y * width + x) * 4] < 150) line[x >> 3] |= 0x80 >> (x & 7)
        return line
      })
      if (trim) {
        const inked = lines.map((line) => line.some((byte) => byte !== 0))
        lines = lines.slice(inked.indexOf(true), inked.lastIndexOf(true) + 1)
      }
      return { height: lines.length, bytes: lines.flatMap((line) => [...line]) }
    },
    [png, trim],
  )
}
const base64 = (bytes) => Buffer.from(bytes).toString('base64')

const urdu = []
for (const minutes of MINUTES) {
  await page.setContent(`<style>${face('U', 400, 'noto-nastaliq-urdu/files/noto-nastaliq-urdu-arabic-400-normal.woff2')}
    body { margin: 0; padding-top: 20px; background: #fff; color: #000; font: 400 21px/60px U, 'DejaVu Sans', Arial; text-align: center; direction: rtl; white-space: nowrap }
  </style>${waitLine(minutes)}`)
  const image = await dots(WIDTH, 110, true)
  urdu.push(`  ${minutes}: { text: '${waitLine(minutes)}', bytesWide: ${WIDTH / 8}, height: ${image.height}, bits: '${base64(image.bytes)}' },`)
}
writeFileSync(
  new URL('../src/core/urduLines.ts', import.meta.url),
  `// Made by scripts/receipt-art.mjs. Do not edit by hand.\nimport type { PaperImage } from './types'\n\n/** The waiting line by its minutes: "After taking the slip, please wait up to 25 minutes, thank you." */\nexport const WAIT_LINES: Readonly<Record<number, PaperImage>> = {\n${urdu.join('\n')}\n}\n`,
)

const STYLES = { normal: [12, 24, 400], bold: [12, 24, 700], tall: [12, 48, 700], big: [24, 48, 700] }
const sets = []
for (const [name, [wide, high, weight]] of Object.entries(STYLES)) {
  const bytes = []
  await page.setContent(`<style>${face('M', 400, 'dejavu-mono/files/dejavu-mono-latin-400-normal.woff2')}${face('M', 700, 'dejavu-mono/files/dejavu-mono-latin-700-normal.woff2')}
    body { margin: 0; background: #fff }
    text { font: ${weight} ${high * 0.83}px M; text-anchor: middle }
  </style><svg width="${wide}" height="${high}"><text transform="translate(${wide / 2} ${Math.round(high * 0.79)}) scale(${(wide * 2) / high} 1)"></text></svg>`)
  for (let code = 32; code < 127; code++) {
    await page.evaluate((char) => (document.querySelector('text').textContent = char), String.fromCharCode(code))
    bytes.push(...(await dots(wide, high, false)).bytes)
  }
  sets.push(`  ${name}: { wide: ${wide}, high: ${high}, bits: '${base64(bytes)}' },`)
}
await browser.close()
writeFileSync(
  new URL('../src/core/glyphs.ts', import.meta.url),
  `// Made by scripts/receipt-art.mjs. Do not edit by hand.\n\n/** The letters from space to ~, in dots, each row filled up to whole bytes. */\nexport const GLYPHS = {\n${sets.join('\n')}\n}\n`,
)
