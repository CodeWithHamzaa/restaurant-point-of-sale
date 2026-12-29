import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

const type = async (page: Page, keys: string) => {
  for (const key of keys.split(' ')) await page.keyboard.press(key)
}
const status = (page: Page, text: string | RegExp): Locator => page.getByRole('status').filter({ hasText: text })
const number = (text: string | null): number => Number((text ?? '').replace(/\D/g, ''))

/** Sells one order and returns its number. */
async function sell(page: Page, keys: string): Promise<number> {
  await type(page, `${keys} Enter`)
  await expect(status(page, 'saved')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Order' })).toContainText('Next order')
  return Number(/Order (\d+) saved/.exec((await status(page, 'saved').textContent()) ?? '')?.[1])
}
const dayTotal = async (page: Page) => number(await page.getByRole('region', { name: 'Totals' }).locator('strong').first().textContent())

test.beforeEach(async ({ page }) => {
  // The evening of a fixed day, so every run sees the same calendar and a counter that has been selling.
  await page.clock.install({ time: new Date('2026-12-29T21:40:00+05:00') })
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Order' })).toContainText('Next order')
})

test('changes screens with F1 to F4, and keeps an order that was started', async ({ page }) => {
  await type(page, '2 z F2')
  await expect(page.getByRole('button', { name: /^Orders/ })).toHaveAttribute('aria-current', 'page')
  await type(page, 'F3')
  await expect(page.getByRole('button', { name: 'Print day end' })).toBeVisible()
  await type(page, 'F4')
  await expect(page.getByRole('region', { name: 'Restaurant' })).toBeVisible()
  await type(page, 'Escape')
  await expect(page.getByRole('region', { name: 'Order' }).getByRole('listitem')).toHaveText([/2\s*Zinger\s*960/])
  await page.getByRole('button', { name: /^Reports/ }).click()
  await page.getByRole('button', { name: /^Counter/ }).click()
  await type(page, 'c Enter')
  await expect(status(page, 'saved')).toContainText('Rs 1,080')
})

test('an order sent with Enter is in the list when F2 follows at once', async ({ page }) => {
  await type(page, '3 r Enter F2')
  await expect(page.getByRole('region', { name: /^Order \d+$/ })).toContainText(/3\s*Roll\s*900/)
})

test('cancels an order after asking, and takes it out of every report', async ({ page }) => {
  const keep = await sell(page, 'z')
  const wrong = await sell(page, '7 b')
  await type(page, 'F3')
  await expect(page.getByRole('region', { name: 'Totals' })).toBeVisible()
  const before = await dayTotal(page)

  await type(page, `F2 ${[...String(wrong)].join(' ')}`)
  const one = page.getByRole('region', { name: `Order ${wrong}`, exact: true })
  await expect(one).toContainText('4,550')
  await page.getByRole('button', { name: 'Cancel order' }).click()
  // Escape and Enter both keep the order. Only the named button cancels it.
  await expect(page.getByRole('dialog')).toContainText('7 Broast, Rs 4,550')
  await type(page, 'Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(one).toBeVisible()
  await page.getByRole('button', { name: 'Cancel order' }).click()
  await type(page, 'Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(one).not.toContainText('Cancelled')
  await page.getByRole('button', { name: 'Cancel order' }).click()
  await page.getByRole('button', { name: `Cancel order ${wrong}` }).click()
  await expect(one).toContainText('Cancelled 9:40 PM')
  await expect(page.getByRole('button', { name: /^Reprint/ })).toHaveCount(0)

  await type(page, 'F3')
  await expect(page.getByRole('list', { name: 'Cancelled orders' })).toContainText(`Order ${wrong}, 9:40 PM`)
  expect(await dayTotal(page)).toBe(before - 4550)
  await page.getByRole('button', { name: 'Month' }).click()
  await expect(page.getByRole('button', { name: /^Tue 29 Dec 2026/ })).toHaveAccessibleName(new RegExp(`Rs ${(before - 4550).toLocaleString('en-US')},`))
  await page.getByRole('button', { name: 'Dashboard' }).click()
  await expect(page.getByRole('button', { name: /^Tue 29 Dec 2026/ })).toHaveAccessibleName(new RegExp(`Rs ${(before - 4550).toLocaleString('en-US')},`))

  // The counter cannot reprint it either, and the number is not used again.
  await type(page, 'F1')
  await expect(page.getByRole('button', { name: /^Reprint last/ })).toBeDisabled()
  expect(await sell(page, 'c')).toBe(keep + 2)
})

test('finds an order by its number and moves with the arrow keys', async ({ page }) => {
  const last = await sell(page, 'z')
  await type(page, 'F2')
  await expect(page.getByRole('region', { name: `Order ${last}`, exact: true })).toBeVisible()
  await type(page, 'ArrowDown')
  await expect(page.getByRole('region', { name: `Order ${last - 1}`, exact: true })).toBeVisible()
  await type(page, '1 2')
  await expect(page.getByRole('region', { name: 'Order 12', exact: true })).toBeVisible()
  await type(page, '9 9')
  await expect(page.getByText('There is no order 1299 on this day.')).toBeVisible()
  await type(page, 'Backspace Backspace Backspace Backspace ArrowLeft')
  await expect(page.getByText('Mon 28 Dec 2026')).toBeVisible()
  await type(page, '/')
  await expect(status(page, 'This website has no printer')).toBeVisible()
  await type(page, 'ArrowRight')
  await expect(page.getByText('Today, Tue 29 Dec 2026')).toBeVisible()
})

test('the month adds up, reaches earlier months, and opens a day', async ({ page }) => {
  await type(page, 'F3')
  await page.getByRole('button', { name: 'Month' }).click()
  await expect(page.getByRole('region', { name: 'December 2026' })).toContainText('Today')
  await type(page, 'ArrowLeft')
  const month = page.getByRole('region', { name: 'November 2026' })
  await expect(month.locator('.month-day')).toHaveCount(30)
  const days = (await month.locator('.month-day strong').allTextContents()).map(number)
  expect(days.reduce((sum, d) => sum + d, 0)).toBe(number(await month.locator('.panel-sum strong').textContent()))
  await page.getByRole('button', { name: /^Sat 7 Nov 2026/ }).click()
  await expect(page.getByText('Sat 7 Nov 2026')).toBeVisible()
  expect(await dayTotal(page)).toBe(days[6])
  await page.getByRole('button', { name: 'Show the orders' }).click()
  await expect(page.getByRole('region', { name: 'Orders of the day' })).toContainText('Sat 7 Nov 2026')
  // October holds the first sales, so there is nothing before it to go to.
  await type(page, 'F3')
  await page.getByRole('button', { name: 'Month' }).click()
  await type(page, 'ArrowLeft ArrowLeft')
  await expect(page.getByRole('region', { name: 'October 2026' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Earlier month' })).toBeDisabled()
})

test('the dashboard ranks items, shows an unsold one as slow, and tells a day by pointing', async ({ page }) => {
  await type(page, 'F4')
  await page.getByRole('button', { name: 'Add an item' }).click()
  await page.getByRole('dialog').getByLabel('Name').fill('Fish burger')
  await page.getByLabel('Price in rupees').fill('520')
  await page.getByLabel('Keyboard letter').selectOption('H')
  await page.keyboard.press('Tab')
  await page.getByRole('button', { name: 'Add item' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await type(page, 'F3')
  await page.getByRole('button', { name: 'Dashboard' }).click()
  await expect(page.getByRole('region', { name: 'Slow items' }).getByRole('listitem').first()).toHaveText(/Fish burger\s*Not sold/)
  const top = (await page.getByRole('region', { name: 'Top items' }).locator('strong').allTextContents()).map(number)
  expect(top).toHaveLength(5)
  expect(top).toEqual([...top].sort((a, b) => b - a))
  const bars = page.getByRole('region', { name: 'Sales by day' }).getByRole('listitem')
  await expect(bars).toHaveCount(30)
  await bars.nth(3).getByRole('button').hover()
  await expect(bars.nth(3)).toContainText(/Rs [\d,]+Thu 3 Dec 2026, \d+ orders/)
  await page.getByRole('button', { name: '7 days' }).click()
  await expect(bars).toHaveCount(7)
})

test('a new price reaches the counter, and the old sale keeps the old one', async ({ page }) => {
  const old = await sell(page, 'z')
  await type(page, 'F4')
  await page.getByRole('button', { name: 'Edit Zinger' }).click()
  await page.getByLabel('Price in rupees').fill('499.50')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alert')).toContainText('whole rupees')
  await page.getByLabel('Price in rupees').fill('600')
  await page.getByRole('dialog').getByLabel('Name').fill('Zinger supreme')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await type(page, 'F1 z')
  await expect(page.getByRole('region', { name: 'Order' }).getByRole('listitem')).toHaveText([/1\s*Zinger supreme\s*600/])
  await type(page, `Escape F2 ${[...String(old)].join(' ')}`)
  await expect(page.getByRole('region', { name: `Order ${old}`, exact: true })).toContainText(/1\s*Zinger\s*480/)
})

test('a hidden item leaves the counter, and its letter is free for another', async ({ page }) => {
  await type(page, 'F4')
  await page.getByRole('button', { name: 'Hide Roll' }).click()
  await page.getByRole('button', { name: 'Add an item' }).click()
  await page.getByRole('dialog').getByLabel('Name').fill('Rice')
  await page.getByLabel('Price in rupees').fill('250')
  await page.getByLabel('Keyboard letter').selectOption('R')
  await page.getByRole('dialog').getByLabel('Counter').selectOption('Counter 2')
  await page.getByRole('button', { name: 'Add item' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('row', { name: /Rice/ })).toContainText('Counter 2')
  await page.getByRole('button', { name: 'Show Roll' }).click()
  await expect(page.getByRole('alert')).toContainText('R is already the key for Rice')
  await type(page, 'F1')
  await expect(page.getByRole('button', { name: /^Add Roll/ })).toHaveCount(0)
  await type(page, 'r')
  await expect(page.getByRole('region', { name: 'Order' }).getByRole('listitem')).toHaveText([/1\s*Rice\s*250/])
})

test('saves restaurant settings on leaving a field, and keeps them after a reload', async ({ page }) => {
  await type(page, 'F4')
  await page.getByLabel('Name', { exact: true }).fill('')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('alert')).toContainText('The restaurant name is empty')
  await page.getByLabel('Name', { exact: true }).fill('Garam Grill')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Garam Grill')
  await page.getByRole('button', { name: '58 mm' }).click()
  await expect(page.getByRole('button', { name: '58 mm' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('Business day starts at').selectOption('Midnight')
  await expect(status(page, 'Saved')).toBeVisible()
  await page.getByLabel('Waiting time on the receipt').selectOption('40 minutes')
  await expect(page.getByText('پرچی لینے کے بعد 40 منٹ تک')).toBeVisible()
  // The function key leaves the field, and that saves it too.
  await page.getByLabel('Phone').fill('0321 1234567')
  await page.keyboard.press('F1')
  await expect(page.getByRole('region', { name: 'Order' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('region', { name: 'Order' })).toContainText('Next order')
  await type(page, 'F4')
  await expect(page.getByLabel('Phone')).toHaveValue('0321 1234567')
  await expect(page.getByLabel('Business day starts at')).toHaveValue('0')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Garam Grill')

  await page.getByRole('button', { name: 'Start again with new sample data' }).click()
  await page.getByRole('button', { name: 'Start again', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bijli Burger')
})

test('a refused setting explains itself, also when a function key leaves the screen', async ({ page }) => {
  await type(page, 'F4')
  const name = page.getByLabel('Name', { exact: true })
  await name.fill('')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('alert')).toContainText('is empty')
  await name.fill('Bijli Burger')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('alert')).toHaveCount(0)

  await name.fill('بجلی')
  await page.keyboard.press('F1')
  await expect(page.getByRole('alert')).toContainText('cannot print')
  await expect(name).toHaveValue('بجلی')
  await page.keyboard.press('F1')
  await expect(page.getByRole('region', { name: 'Order' })).toBeVisible()
})

test('two tabs open together, and one starting again does not break the other', async ({ browser }) => {
  const context = await browser.newContext()
  const [one, two] = [await context.newPage(), await context.newPage()]
  await Promise.all([one.goto('/'), two.goto('/')])
  for (const tab of [one, two]) await expect(tab.getByRole('region', { name: 'Order' })).toContainText('Next order')
  await type(one, 'F4')
  await one.getByRole('button', { name: 'Start again with new sample data' }).click()
  const reloaded = two.waitForEvent('load')
  await one.getByRole('button', { name: 'Start again', exact: true }).click()
  await reloaded
  await expect(two.getByRole('region', { name: 'Order' })).toContainText('Next order')
  await type(two, 'z Enter')
  await expect(status(two, 'saved')).toBeVisible()
  await context.close()
})

test('takes a picture for the receipt, keeps it, and refuses a file that is not one', async ({ page }) => {
  const photo = await page.screenshot()
  await type(page, 'F4')
  const input = page.locator('input[type=file]')
  await input.setInputFiles({ name: 'notes.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a picture') })
  await expect(page.getByRole('alert')).toContainText('cannot be opened')
  await input.setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: photo })
  const drawn = page.getByRole('img', { name: 'The picture as it prints' })
  await expect(drawn).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('region', { name: 'Order' })).toContainText('Next order')
  await type(page, 'F4')
  await expect(drawn).toBeVisible()
  await page.getByRole('button', { name: 'Remove picture' }).click()
  await expect(drawn).toHaveCount(0)
})

test('two quick changes to the settings are both kept', async ({ page }) => {
  await type(page, 'F4')
  await page.getByLabel('Phone').fill('0321  7654321')
  // Pressing the button leaves the field, so both saves start in the same moment.
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    ;[...document.querySelectorAll('button')].find((b) => b.textContent === '58 mm')?.click()
  })
  await expect(page.getByRole('button', { name: '58 mm' })).toHaveAttribute('aria-pressed', 'true')
  await type(page, 'F1 F4')
  await expect(page.getByLabel('Phone')).toHaveValue('0321 7654321')
  await expect(page.getByRole('button', { name: '58 mm' })).toHaveAttribute('aria-pressed', 'true')
})

test('no screen spills over the window', async ({ page }) => {
  const spill = () =>
    page.evaluate(() => {
      const wide = [...document.querySelectorAll('button, strong, h1, h2, p, label')].filter((e) => {
        const box = e.getBoundingClientRect()
        return box.width > 0 && (box.right > innerWidth + 1 || (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1 && !e.matches('.bars-day')))
      })
      return { page: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight, wide: wide.map((e) => e.textContent) }
    })
  const fits = { page: false, wide: [] }
  await type(page, 'F2')
  await expect(page.getByRole('region', { name: /^Order \d+$/ })).toBeVisible()
  expect(await spill()).toEqual(fits)
  await type(page, 'F3')
  for (const view of ['Day end', 'Month', 'Dashboard']) {
    await page.getByRole('button', { name: view, exact: true }).click()
    expect(await spill()).toEqual(fits)
  }
  await type(page, 'F4')
  expect(await spill()).toEqual(fits)
})

test('a key pressed the moment the counter appears is not lost', async ({ page }) => {
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.querySelector('.counter')) return
      observer.disconnect()
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', cancelable: true }))
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', code: 'F2', cancelable: true }))
    }).observe(document, { childList: true, subtree: true })
  })
  await page.reload()
  await expect(page.getByRole('region', { name: 'Orders of the day' })).toBeVisible()
  await page.keyboard.press('F1')
  await expect(page.getByRole('region', { name: 'Order' }).getByRole('listitem')).toHaveText([/1\s*Zinger\s*480/])
})
