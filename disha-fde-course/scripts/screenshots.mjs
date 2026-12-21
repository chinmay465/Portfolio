// Screenshots of the built site for review. Run against `vite preview` on port 4310.
// Usage: node scripts/screenshots.mjs out-dir
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const out = process.argv[2] ?? 'screenshots'
mkdirSync(out, { recursive: true })
const base = 'http://localhost:4310'
const pages = ['/', '/role', '/roadmap', '/modules', '/modules/llm-apps', '/projects', '/projects/support-agent', '/resources', '/interview', '/career', '/companies', '/docs', '/docs/discovery-call-guide', '/progress']
const sizes = [
  { name: 'desktop', width: 1366, height: 900 },
  { name: 'mobile', width: 390, height: 844, isMobile: true },
]

const browser = await chromium.launch()
const errors = []
for (const size of sizes) {
  for (const theme of ['dark', 'light']) {
    if (theme === 'light' && size.name === 'mobile') continue
    const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.isMobile, deviceScaleFactor: 1 })
    await ctx.addInitScript((t) => localStorage.setItem('disha:theme', t), theme)
    const page = await ctx.newPage()
    page.on('pageerror', (e) => errors.push(`${size.name} ${page.url()}: ${e.message}`))
    page.on('console', (m) => m.type() === 'error' && errors.push(`${size.name} ${page.url()}: ${m.text()}`))
    for (const path of pages) {
      await page.goto(base + path, { waitUntil: 'networkidle' })
      await page.waitForSelector('h1')
      if (path === '/') {
        // Tick a few tasks so progress UI shows state.
        const boxes = page.locator('.tasks input[type=checkbox]')
        if ((await boxes.count()) > 1) await boxes.nth(0).check({ force: true })
      }
      const name = `${size.name}-${theme}${path.replace(/\//g, '_') || '_home'}.png`
      await page.screenshot({ path: `${out}/${name}`, fullPage: size.name === 'desktop' ? false : false })
      // A second, taller capture of the full page for desktop dark only.
      if (size.name === 'desktop' && theme === 'dark') await page.screenshot({ path: `${out}/full-${name}`, fullPage: true })
    }
    if (size.name === 'mobile') {
      await page.goto(base + '/', { waitUntil: 'networkidle' })
      await page.click('.menu-btn')
      await page.screenshot({ path: `${out}/mobile-menu.png` })
      await page.keyboard.press('Escape')
      await page.goto(base + '/roadmap', { waitUntil: 'networkidle' })
    }
    await page.goto(base + '/', { waitUntil: 'networkidle' })
    await page.keyboard.press('/')
    await page.fill('input[type=search]', 'webhooks')
    await page.screenshot({ path: `${out}/${size.name}-${theme}-search.png` })
    await ctx.close()
  }
}
await browser.close()
if (errors.length) {
  console.log('Page errors:\n' + errors.join('\n'))
  process.exit(1)
}
console.log('Screenshots written to', out)
