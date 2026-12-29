import { expect, test } from './fixtures.ts'

test.use({ viewport: { width: 390, height: 800 } })

test('the phone menu closes on Back and lets go of the page', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.locator('#mobile-menu').getByRole('link', { name: 'About' }).click()
  await expect(page).toHaveURL('/about')

  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.goBack()
  await expect(page).toHaveURL('/')
  await expect(page.locator('#mobile-menu')).toBeHidden()
  await expect(page.locator('body')).not.toHaveClass(/menu-open/)
})

test('Tab does not reach the page behind the open menu', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.locator('#mobile-menu').getByRole('link', { name: 'GitHub' }).focus()
  await page.keyboard.press('Tab')
  await expect(page.locator('main :focus, footer :focus')).toHaveCount(0)
})

test('widening past the phone layout closes the menu', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.setViewportSize({ width: 701, height: 800 })
  await expect(page.locator('#mobile-menu')).toBeHidden()
  await expect(page.locator('body')).not.toHaveClass(/menu-open/)
  await expect(page.locator('main')).not.toHaveAttribute('inert')
})
