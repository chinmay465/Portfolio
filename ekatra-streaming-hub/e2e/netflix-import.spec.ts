import { fileURLToPath } from 'node:url'
import type { Page, Request } from '@playwright/test'
import { expect, test } from './fixtures.ts'

const CSV = fileURLToPath(new URL('./data/NetflixViewingHistory.csv', import.meta.url))

/** The four shows in the fixture that are in the demo catalog. "Our Planet" isn't, so it stays unmatched. */
const IMPORTED = ['Dark', 'Stranger Things', 'Black Mirror', 'Glass Onion: A Knives Out Mystery']

/** Card titles in the main feed section, in the order they're shown. */
const feedTitles = (page: Page, heading: string) =>
  page
    .locator('section', { has: page.getByRole('heading', { level: 2, name: heading, exact: true }) })
    .locator('.card__title')
    .allInnerTexts()

/** Fresh visitor: picks Netflix and Prime Video, skips the "tap a few you liked" step. */
async function onboard(page: Page) {
  await page.goto('/')
  const welcome = page.getByRole('dialog', { name: 'Welcome' })
  await welcome.getByRole('button', { name: 'Netflix' }).click()
  await welcome.getByRole('button', { name: 'Prime Video' }).click()
  await welcome.getByRole('button', { name: 'Next' }).click()
  await welcome.getByRole('button', { name: 'Skip for now' }).click()
  await expect(welcome).toBeHidden()
  await expect(page.getByRole('heading', { level: 2, name: 'Popular on your services' })).toBeVisible()
}

async function importHistory(page: Page) {
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await settings.getByLabel('Choose NetflixViewingHistory.csv').setInputFiles(CSV)
  await expect(page.getByRole('status')).toHaveText('Imported 9 entries: matched 4 titles. Your feed is updated.')
  await expect(settings).toBeHidden()
}

test('importing Netflix history re-ranks the feed and explains each pick', async ({ page }) => {
  await onboard(page)
  const before = await feedTitles(page, 'Popular on your services')
  expect(before.length).toBeGreaterThan(8)
  await expect(page.locator('.card__reason').first()).toHaveText(/^Popular on (Netflix|Prime Video)$/)

  await importHistory(page)

  // The feed switches from popularity to taste, and the shows you already watched leave it.
  const after = await feedTitles(page, 'Recommended for you')
  expect(after.length).toBeGreaterThan(8)
  expect(after.slice(0, 8)).not.toEqual(before.slice(0, 8))
  for (const name of IMPORTED) expect(after).not.toContain(name)

  // Each pick close to an imported show says which one. The top pick is one of them.
  const reason = /^Because you watched (Dark|Stranger Things|Black Mirror|Glass Onion)$/
  await expect(page.locator('.card__reason').first()).toHaveText(reason)
  const reasons = await page.locator('.card__reason').allInnerTexts()
  expect(reasons.filter((r) => reason.test(r)).length).toBeGreaterThanOrEqual(3)

  // Episodes rolled up to their show: four rows of Dark count as four plays.
  await page.getByRole('navigation', { name: 'Library' }).getByRole('button', { name: /History/ }).click()
  await expect(page.locator('.card__title')).toHaveText(['Dark', 'Stranger Things', 'Black Mirror', 'Glass Onion: A Knives Out Mystery'])
  await expect(page.locator('.card__reason').first()).toHaveText('4 episodes watched')
})

test('liking an imported show gives cards a "Because you liked" reason', async ({ page }) => {
  await onboard(page)
  await importHistory(page)

  await page.getByRole('navigation', { name: 'Library' }).getByRole('button', { name: /History/ }).click()
  await page.getByRole('button', { name: 'Black Mirror', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'Black Mirror' })
  await sheet.getByRole('button', { name: '👍 Like' }).click()
  await expect(sheet.getByRole('button', { name: '👍 Liked' })).toHaveAttribute('aria-pressed', 'true')
  await sheet.getByRole('button', { name: 'Close' }).click()

  await page.getByRole('navigation', { name: 'Library' }).getByRole('button', { name: /Home/ }).click()
  // On "All", the closest titles get their own shelf, so they leave the main feed.
  const shelf = page.locator('section.shelf', {
    has: page.getByRole('heading', { level: 2, name: 'Because you liked Black Mirror' }),
  })
  await expect(shelf).toBeVisible()
  expect(await shelf.locator('.card').count()).toBeGreaterThan(0)

  // With a filter chip the shelf steps aside, and the cards themselves say which liked show they follow.
  await page.getByRole('group', { name: 'Filter the feed' }).getByRole('button', { name: 'Series', exact: true }).click()
  await expect(shelf).toBeHidden()
  await expect(page.locator('.card__reason').first()).toHaveText('Because you liked Black Mirror')
})

test('the CSV is read in the browser and nothing is sent over the network', async ({ page }) => {
  await onboard(page)
  await page.getByRole('button', { name: 'Settings', exact: true }).click()

  const requests: Request[] = []
  page.on('request', (r) => requests.push(r))

  await page.getByRole('dialog', { name: 'Settings' }).getByLabel('Choose NetflixViewingHistory.csv').setInputFiles(CSV)
  await expect(page.getByRole('status')).toHaveText(/^Imported 9 entries/)
  await expect(page.getByRole('heading', { level: 2, name: 'Recommended for you' })).toBeVisible()
  // Give any late fetch or beacon a moment to show up.
  await page.waitForTimeout(500)

  // The only thing the page may load is its own static files (a font weight it hadn't needed yet, say).
  const describe = (r: Request) => `${r.method()} ${r.url()}`
  const sent = requests.filter((r) => {
    const url = new URL(r.url())
    return r.method() !== 'GET' || url.hostname !== 'localhost' || !url.pathname.startsWith('/assets/')
  })
  expect(sent.map(describe), 'requests made while importing').toEqual([])
  expect(requests.filter((r) => r.postData() !== null).map(describe)).toEqual([])
  const csvText = 'Dark: Season 3'
  expect(requests.filter((r) => decodeURIComponent(r.url()).includes(csvText)).map(describe)).toEqual([])
})
