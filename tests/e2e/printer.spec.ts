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
