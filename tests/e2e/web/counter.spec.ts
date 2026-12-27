import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

const order = (page: Page): Locator => page.getByRole('region', { name: 'Order' })
const lines = (page: Page): Locator => order(page).getByRole('listitem')
const saved = (page: Page): Locator => page.getByRole('status').filter({ hasText: 'saved' })

const type = async (page: Page, keys: string) => {
  for (const key of keys.split(' ')) await page.keyboard.press(key)
}

const orderNo = async (page: Page): Promise<number> => Number(/Order (\d+) saved/.exec((await saved(page).textContent()) ?? '')?.[1])

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(order(page)).toContainText('Next order')
})

test('sells "2 Z C Enter" with the keyboard alone', async ({ page }) => {
  await type(page, '2 z c')
  await expect(lines(page)).toHaveText([/2\s*Zinger\s*960/, /1\s*Cold drink\s*120/])
  await expect(order(page)).toContainText('1,080')
  await page.keyboard.press('Enter')
  await expect(saved(page)).toContainText('Rs 1,080')
  await expect(order(page)).toContainText('Next order')
})

test('sells an order with the mouse alone', async ({ page }) => {
  await page.getByRole('button', { name: '3', exact: true }).click()
  await page.getByRole('button', { name: /^Add Chips/ }).click()
  await page.getByRole('button', { name: /^Add Broast/ }).click()
  await page.getByRole('button', { name: /^Add Roll/ }).click()
  await page.getByRole('button', { name: /^Remove last/ }).click()
  await expect(lines(page)).toHaveText([/3\s*Chips\s*600/, /1\s*Broast\s*650/])
  await page.getByRole('button', { name: /^Finish order, Rs 1,250/ }).click()
  await expect(saved(page)).toContainText('Rs 1,250')
  await page.getByRole('button', { name: /^Reprint last receipt/ }).click()
  await expect(order(page)).toContainText('This website has no printer')
})

test('keeps up with a hurried cashier: no lost keys and no double sale', async ({ page }) => {
  await type(page, 'z Enter Enter')
  const first = await orderNo(page)
  await type(page, '2 f Enter c c Enter s e')
  await expect(lines(page)).toHaveText([/1\s*Special burger/, /1\s*Egg burger/])
  await expect(saved(page)).toContainText(`Order ${first + 2} saved`)
  await expect(saved(page)).toContainText('Rs 240')
})

test('a held key counts once', async ({ page }) => {
  await page.keyboard.down('z')
  await page.keyboard.down('z')
  await page.keyboard.down('z')
  await page.keyboard.up('z')
  await expect(lines(page)).toHaveText([/1\s*Zinger\s*480/])
})

test('Backspace, Escape, a waiting number and an unknown letter', async ({ page }) => {
  await type(page, 'z c Backspace')
  await expect(lines(page)).toHaveCount(1)
  await type(page, '3 Enter')
  await expect(order(page)).toContainText('3 of what?')
  await type(page, 'Backspace q')
  await expect(order(page)).toContainText('No item on Q')
  await page.keyboard.press('Escape')
  await expect(order(page)).toContainText('Next order')
  await page.keyboard.press('Enter')
  await expect(order(page)).toContainText('Nothing to save yet')
})

test('Enter finishes the order even when a button has the focus, and Space presses it', async ({ page }) => {
  await page.getByRole('button', { name: /^Add Zinger/ }).focus()
  await page.keyboard.press('Space')
  await expect(lines(page)).toHaveText([/1\s*Zinger/])
  await page.keyboard.press('Enter')
  await expect(saved(page)).toContainText('Rs 480')
  await expect(order(page)).toContainText('Next order')
})

test('the sale is still there after closing the page', async ({ page }) => {
  await type(page, 'b Enter')
  const number = await orderNo(page)
  await page.reload()
  await expect(page.getByText(`Last order ${number}`, { exact: true })).toBeVisible()
})

test('keeps the order when it cannot be saved, and Enter tries again', async ({ page }) => {
  await page.evaluate(() => {
    const add = IDBObjectStore.prototype.add
    IDBObjectStore.prototype.add = () => {
      IDBObjectStore.prototype.add = add
      throw new Error('The disk is full.')
    }
  })
  await type(page, '2 z Enter')
  await expect(page.getByRole('alert')).toContainText('Not saved. The disk is full.')
  await expect(lines(page)).toHaveText([/2\s*Zinger/])
  await page.keyboard.press('Enter')
  await expect(saved(page)).toContainText('Rs 960')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('a long order keeps its newest line and its total in view', async ({ page }) => {
  await type(page, 's e p z r b f c s e p z r b 9 9 9 f')
  // Browsers round scroll positions, which can hide a fraction of one pixel.
  await expect(lines(page).last()).toBeInViewport({ ratio: 0.98 })
  await expect(order(page).getByText('205,340')).toBeInViewport({ ratio: 1 })
})

test('everything needed to sell fits without scrolling', async ({ page }) => {
  for (const button of await page.getByRole('main').getByRole('button').all()) await expect(button).toBeInViewport({ ratio: 1 })
  const size = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.documentElement.scrollHeight, innerHeight])
  expect(size[0]).toBeLessThanOrEqual(size[1] ?? 0)
  expect(size[2]).toBeLessThanOrEqual(size[3] ?? 0)
})

test('every item shows its picture, name, price and key', async ({ page }) => {
  const items = page.getByRole('group', { name: 'Items' }).getByRole('button')
  await expect(items).toHaveCount(8)
  await expect(items.locator('.food')).toHaveCount(8)
  await expect(items.nth(3)).toHaveText(/Zinger\s*480\s*Z/)
  await expect(page.getByText('Sample data. Your orders stay in this browser.')).toBeVisible()
})

test('a small screen shows only the note, and sells nothing', async ({ page }) => {
  await type(page, 'z')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('body')).toHaveText('Open this on a laptop.')
  await type(page, 'c Enter')
  await page.setViewportSize({ width: 1366, height: 768 })
  await expect(lines(page)).toHaveText([/1\s*Zinger/])
})
