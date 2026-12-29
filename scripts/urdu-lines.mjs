// Draws the Urdu waiting line as black and white dots, because receipt printers have no Urdu letters.
// Run `node scripts/urdu-lines.mjs` after changing the words or the choices. It writes src/core/urduLines.ts.
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const MINUTES = [10, 15, 20, 25, 30, 40, 60]
const rows = (minutes) => [`پرچی لینے کے بعد <b>${minutes}</b> منٹ تک`, 'انتظار فرمائیں، شکریہ']
const WIDTH = 384 // the dots across 58 mm paper, so one drawing fits both widths

const font = (file) => readFileSync(new URL(`../node_modules/@fontsource/noto-nastaliq-urdu/files/${file}`, import.meta.url)).toString('base64')
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
const page = await browser.newPage({ viewport: { width: WIDTH, height: 300 } })
const drawn = []
for (const minutes of MINUTES) {
  await page.setContent(`<style>
    @font-face { font-family: U; font-weight: 700; src: url(data:font/woff2;base64,${font('noto-nastaliq-urdu-arabic-700-normal.woff2')}) }
    body { margin: 0; background: #fff; color: #000; font: 700 31px/62px U; text-align: center; direction: rtl; white-space: nowrap }
    b { font: 700 42px/1 'DejaVu Sans', Arial, sans-serif }
  </style>${rows(minutes).map((row) => `<div>${row}</div>`).join('')}`)
  await page.evaluate(() => document.fonts.ready)
  const png = (await page.screenshot()).toString('base64')
  const image = await page.evaluate(async (data) => {
    const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
    const canvas = new OffscreenCanvas(picture.width, picture.height)
    const context = canvas.getContext('2d')
    context.drawImage(picture, 0, 0)
    const { data: pixels, width, height } = context.getImageData(0, 0, picture.width, picture.height)
    const lines = []
    for (let y = 0; y < height; y++) {
      const line = new Uint8Array(width / 8)
      for (let x = 0; x < width; x++) if (pixels[(y * width + x) * 4] < 150) line[x >> 3] |= 0x80 >> (x & 7)
      lines.push(line)
    }
    const inked = lines.map((line) => line.some((byte) => byte !== 0))
    const used = lines.slice(inked.indexOf(true), inked.lastIndexOf(true) + 1)
    return { height: used.length, bits: btoa(used.map((line) => String.fromCharCode(...line)).join('')) }
  }, png)
  drawn.push(`  ${minutes}: { text: '${rows(minutes).join(' ').replace(/<\/?b>/g, '')}', bytesWide: ${WIDTH / 8}, height: ${image.height}, bits: '${image.bits}' },`)
}
await browser.close()
writeFileSync(
  new URL('../src/core/urduLines.ts', import.meta.url),
  `// Made by scripts/urdu-lines.mjs. Do not edit by hand.\nimport type { PaperImage } from './types'\n\n/** The waiting line by its minutes: "After taking the slip, please wait up to 25 minutes, thank you." */\nexport const WAIT_LINES: Readonly<Record<number, PaperImage>> = {\n${drawn.join('\n')}\n}\n`,
)
