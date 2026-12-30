import { _electron, expect, test } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

let place: string
let slips: string
let app: ElectronApplication | undefined

/** The real app, built from the source, with records and printed slips in a folder of this test. */
async function launch(): Promise<Page> {
  // Linux test machines do not allow Chromium's sandbox. On Windows it stays on.
  const root = process.platform === 'linux' ? ['--no-sandbox'] : []
  app = await _electron.launch({ args: [...root, '.'], env: { ...(process.env as Record<string, string>), COUNTER_DATA_DIR: join(place, 'data'), COUNTER_PRINT_DIR: slips } })
  return app.firstWindow()
}
async function start(): Promise<Page> {
  const page = await launch()
  await expect(page.getByRole('region', { name: 'Order' })).toContainText('Next order')
  return page
}
const printed = () => readdirSync(slips).filter((name) => name.endsWith('.bin')).sort()
const slip = (n: number) => readFileSync(join(slips, printed()[n] ?? ''), 'latin1')
const type = async (page: Page, keys: string) => {
  for (const key of keys.split(' ')) await page.keyboard.press(key)
}
const alive = (pid: number) => {
  try {
    return process.kill(pid, 0)
  } catch {
    return false
  }
}
const answerDialog = (path: string) => app?.evaluate(({ dialog }, chosen) => Object.assign(dialog, { showOpenDialog: async () => ({ canceled: false, filePaths: [chosen] }) }), path)

test.beforeEach(() => {
  place = mkdtempSync(join(tmpdir(), 'desktop-'))
  slips = join(place, 'slips')
  mkdirSync(slips)
})
test.afterEach(async () => {
  await app?.close().catch(() => undefined)
  app = undefined
  rmSync(place, { recursive: true, force: true })
})

test('sells a full order with the keyboard alone, and prints a slip for each counter', async () => {
  const page = await start()
  await type(page, '2 z r c Enter')
  await expect(page.getByRole('status').filter({ hasText: 'Order 1 saved' })).toContainText('Rs 1,380')
  await expect.poll(printed).toHaveLength(1)
  expect(slip(0)).toMatch(/Counter 1 +Order 1\n[^]*2 Zinger[^]*Total +Rs 1,380[^]*Counter 2 +Order 1\n[^]*1 Roll/)
  await type(page, '/')
  await expect.poll(printed).toHaveLength(2)
  expect(slip(1)).toContain('REPRINT')
})

test('keeps the sale when the app is killed right after Enter', async () => {
  let page = await start()
  await type(page, '3 b Enter')
  // An empty order is the promise that the sale is on the disk. The app dies the moment it is made.
  await expect(page.getByRole('region', { name: 'Order' })).toContainText('Next order')
  // The app's own process, because on Windows Playwright may hold only the shell that started it.
  const pid = (await app?.evaluate(() => process.pid)) ?? 0
  process.kill(pid, 'SIGKILL')
  await expect.poll(() => alive(pid)).toBe(false)
  page = await start()
  await expect(page.getByText('Last order 1')).toBeVisible()
  await type(page, 'F2')
  await expect(page.getByRole('region', { name: 'Order 1', exact: true })).toContainText(/3\s*Broast\s*1,950/)
})

test('keeps selling with a dead printer, and prints when it is back', async () => {
  writeFileSync(join(slips, 'broken'), '')
  const page = await start()
  await type(page, 'z Enter')
  await expect(page.getByRole('alert')).toContainText('Order 1 saved, not printed.')
  await type(page, 'f Enter')
  await expect(page.getByRole('alert')).toContainText('1 more waiting')
  rmSync(join(slips, 'broken'))
  await page.getByRole('button', { name: 'Print again' }).click()
  await expect.poll(printed).toHaveLength(1)
  expect(slip(0)).toContain('Order 1')
  expect(slip(0)).not.toContain('REPRINT')
})

test('backs up to a chosen folder and restores it', async () => {
  const usb = join(place, 'usb')
  mkdirSync(usb)
  const page = await start()
  await type(page, 'z Enter')
  await expect(page.getByRole('status').filter({ hasText: 'Order 1 saved' })).toBeVisible()
  await type(page, 'F4')
  await answerDialog(usb)
  await page.getByRole('button', { name: 'Choose a folder' }).click()
  await expect(page.getByText(/^Last backup: Today/)).toBeVisible()
  const file = readdirSync(usb)[0] ?? ''

  await type(page, 'F1 c Enter')
  await expect(page.getByRole('status').filter({ hasText: 'Order 2 saved' })).toBeVisible()
  await type(page, 'F4')
  await answerDialog(join(usb, file))
  await page.getByRole('button', { name: 'Restore a backup' }).click()
  await expect(page.getByRole('dialog')).toContainText('It has 1 order,')
  await page.getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(page.getByText('Last order 1')).toBeVisible()

  // The stick is pulled out: the next backup fails, and it shows on every screen.
  rmSync(usb, { recursive: true })
  await type(page, 'F4')
  await page.getByRole('button', { name: 'Back up now' }).click()
  await expect(page.getByRole('alert')).toContainText('backup folder is gone')
  await type(page, 'F1')
  await expect(page.getByText('No backup')).toBeVisible()
})

test('opens to a restore when the records are damaged', async () => {
  mkdirSync(join(place, 'data', 'records'), { recursive: true })
  writeFileSync(join(place, 'data', 'records', 'counter.db'), 'this is no database')
  const page = await launch()
  await expect(page.getByRole('heading')).toHaveText('The counter could not open')
  await expect(page.getByRole('alert')).toContainText('The file with the records is damaged.')
  await expect(page.getByRole('button', { name: 'Restore a backup' })).toBeVisible()
})

test('the page can reach nothing but the counter', async () => {
  const page = await start()
  const reach = await page.evaluate(async () => {
    const { bridge } = window as unknown as { bridge: { call(method: string, ...args: unknown[]): Promise<unknown> } }
    return { node: 'require' in window || 'process' in window, close: await bridge.call('close'), built: await bridge.call('constructor'), store: await bridge.call('store') }
  })
  expect(reach).toEqual({ node: false, close: { problem: 'Unknown request.' }, built: { problem: 'Unknown request.' }, store: { problem: 'Unknown request.' } })
})
