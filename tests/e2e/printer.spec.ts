import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { PrintResult } from '../../src/core/types'

const setPrinter = (page: Page, result: PrintResult) =>
  page.evaluate((json) => Object.assign(window, { printer: JSON.parse(json) as unknown }), JSON.stringify(result))

test('a printer without paper never stops the next order, and the receipt prints later', async ({ page }) => {
  await page.goto('/')
  const order = page.getByRole('region', { name: 'Order' })
  await expect(order).toContainText('Next order')
  const zinger = page.getByRole('button', { name: /^Add Zinger/ })
  const place = await zinger.boundingBox()

  await setPrinter(page, { ok: false, problem: 'paper-out' })
  await page.keyboard.press('z')
  await page.keyboard.press('Enter')
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('Order 1 saved, not printed.')
  await expect(alert).toContainText('out of paper')
  expect(await zinger.boundingBox()).toEqual(place)

  await page.keyboard.press('c')
  await page.keyboard.press('Enter')
  await expect(alert).toContainText('1 more waiting')
  await expect(order).toContainText('Next order')

  await setPrinter(page, { ok: true })
  await page.getByRole('button', { name: 'Print again' }).click()
  await expect(alert).toContainText('Order 2 saved, not printed.')
  await page.getByRole('button', { name: 'Print again' }).click()
  await expect(alert).toHaveCount(0)
})

test('a receipt that did not print follows to the other screens, and goes when its order is cancelled', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Order' })).toContainText('Next order')
  await setPrinter(page, { ok: false, problem: 'offline' })
  await page.keyboard.press('z')
  await page.keyboard.press('Enter')
  await page.keyboard.press('F2')
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('Order 1 saved, not printed.')
  await page.getByRole('button', { name: 'Cancel order' }).click()
  await page.getByRole('button', { name: 'Cancel order 1' }).click()
  await expect(alert).toHaveCount(0)
})

test('does not call an order unprinted when only a further copy failed', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Order' })).toContainText('Next order')
  await page.keyboard.press('z')
  await page.keyboard.press('Enter')
  // The sale is saved before its slip prints, so wait for the slip too before the printer goes off.
  await expect.poll(() => page.evaluate(() => (window as unknown as { prints: number }).prints)).toBe(1)
  await setPrinter(page, { ok: false, problem: 'offline' })
  await page.keyboard.press('/')
  await expect(page.getByRole('alert')).toContainText('Order 1 was not printed again.')
})

test('prints the day end, and says what is wrong when it cannot', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Order' })).toContainText('Next order')
  await page.keyboard.press('F3')
  await expect(page.getByText('No items sold on this day.')).toBeVisible()
  await setPrinter(page, { ok: false, problem: 'paper-out' })
  await page.getByRole('button', { name: 'Print day end' }).click()
  await expect(page.getByText('Day end not printed. The printer is out of paper.')).toBeVisible()
  await setPrinter(page, { ok: true })
  await page.getByRole('button', { name: 'Print day end' }).click()
  await expect(page.getByText('Day end printed.')).toBeVisible()
  await page.getByRole('button', { name: 'Month' }).click()
  await page.getByRole('button', { name: 'Dashboard' }).click()
  await expect(page.getByText('No sales in these 30 days.')).toBeVisible()
  await page.keyboard.press('F2')
  await expect(page.getByText('No orders yet today.')).toBeVisible()
})

test('chooses a printer and prints a test', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Order' })).toContainText('Next order')
  await page.keyboard.press('F4')
  const test = page.getByRole('button', { name: 'Print a test' })
  await expect(test).toBeDisabled()
  await page.getByLabel('Receipt printer').selectOption('Counter Printer')
  await setPrinter(page, { ok: false, problem: 'not-found' })
  await test.click()
  await expect(page.getByText('Windows cannot find the printer.')).toBeVisible()
  await setPrinter(page, { ok: true })
  await test.click()
  await expect(page.getByText('The test is printed.')).toBeVisible()
})
