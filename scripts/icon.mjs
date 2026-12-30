// Draws build/icon.png, the icon of the desktop app: the counter's receipt on its amber button.
import { chromium } from '@playwright/test'

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
const page = await browser.newPage({ viewport: { width: 512, height: 512 } })
await page.setContent(`<body style="margin:0"><svg width="512" height="512" viewBox="0 0 512 512">
  <rect x="16" y="16" width="480" height="480" rx="104" fill="#ffbd2e"/>
  <path d="M136 84h240v320l-30 26-30-26-30 26-30-26-30 26-30-26-30 26-30-26z" fill="#fff"/>
  <path d="M170 148h172M170 204h112M170 260h146" stroke="#1b1d1f" stroke-width="28" stroke-linecap="round"/>
  <path d="M170 336h172" stroke="#1b1d1f" stroke-width="44" stroke-linecap="round"/>
</svg></body>`)
await page.screenshot({ path: new URL('../build/icon.png', import.meta.url).pathname, omitBackground: true })
await browser.close()
