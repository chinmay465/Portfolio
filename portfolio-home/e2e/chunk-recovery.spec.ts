import { expect, test } from './fixtures.ts'

const SITE = 'Chinmay Upare'
const chunk = /\/assets\/About-[^/]+\.js$/

test.describe('stale chunks after a deploy', () => {
  test('a missing page chunk reloads once and recovers', async ({ page }) => {
    // First request gets what the Render rewrite returns for a deleted file: index.html.
    let blocked = 0
    await page.route(chunk, (route) => {
      if (blocked++ === 0) return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html></html>' })
      return route.continue()
    })
    await page.goto('/')
    await page.getByRole('link', { name: 'About' }).first().click()
    await expect(page.getByRole('heading', { level: 1, name: 'About me' })).toBeVisible()
    await expect(page).toHaveTitle(`About | ${SITE}`)
  })

  test('a chunk that fails again right after a reload shows the error page with its own title', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('preload-reload-at', String(Date.now())))
    await page.route(chunk, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html></html>' }))
    await page.goto('/')
    await page.getByRole('link', { name: 'About' }).first().click()
    await expect(page.getByRole('heading', { level: 1, name: 'Something broke on this page' })).toBeVisible()
    await expect(page).toHaveTitle(`Something went wrong | ${SITE}`)
  })
})
