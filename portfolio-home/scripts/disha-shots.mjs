// Temporary: screenshots of the Disha project page and demo for review. Removed before merge.
import { mkdirSync } from 'node:fs'
import { chromium, devices } from '@playwright/test'
mkdirSync('shots', { recursive: true })
const base = 'http://localhost:4320'
const errors = []
const browser = await chromium.launch()
for (const [name, opts] of [['desktop', { viewport: { width: 1366, height: 900 } }], ['phone', devices['Pixel 7']]]) {
  const ctx = await browser.newContext(opts)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`))
  await page.goto(base + '/projects', { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  const card = page.locator('article', { hasText: 'Disha' }).first()
  await card.scrollIntoViewIfNeeded()
  await page.waitForTimeout(800)
  await card.screenshot({ path: `shots/${name}-card.png` })
  await page.goto(base + '/projects/disha#demo', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1200)
  const demo = page.locator('#demo')
  await demo.scrollIntoViewIfNeeded()
  await demo.screenshot({ path: `shots/${name}-today.png` })
  await demo.getByRole('button', { name: /^Play$/ }).first().click()
  await page.waitForTimeout(3500)
  await demo.screenshot({ path: `shots/${name}-playing.png` })
  // Skip to the check scene and answer it.
  const seg = demo.locator('button[aria-label*="cene 3"], button[aria-label*="Scene 3"]').first()
  if (await seg.count()) await seg.click()
  await page.waitForTimeout(1500)
  await demo.screenshot({ path: `shots/${name}-check.png` })
  await ctx.close()
}
await browser.close()
if (errors.length) { console.log('Problems:\n' + errors.join('\n')); process.exit(1) }
