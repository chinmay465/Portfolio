#!/usr/bin/env node
// Runs axe-core against pages of a built web app and fails on serious or critical
// violations. Moderate and minor ones are listed but don't fail the run.
//
//   node axe-check.mjs <base-url> [path ...]
//   node axe-check.mjs http://localhost:4300 / /about /projects
//
// Pages load in headless Chromium with reduced motion (so animated text has settled)
// and every request that leaves localhost is aborted, so results never depend on
// live services.
import { createRequire } from 'node:module'
import { chromium } from 'playwright'

const require = createRequire(import.meta.url)
const AXE_SOURCE = require.resolve('axe-core/axe.min.js')

/** Impacts that fail the check. */
const FAILING = new Set(['serious', 'critical'])

const [base, ...rest] = process.argv.slice(2)
if (!base || !/^https?:\/\//.test(base)) {
  console.error('usage: node axe-check.mjs <base-url> [path ...]')
  process.exit(2)
}
const paths = rest.length ? rest : ['/']

/** Waits until the app has rendered into #root (or the body, for apps without one). */
async function settle(page) {
  await page
    .waitForFunction(() => {
      const root = document.getElementById('root')
      return root ? root.childElementCount > 0 : document.body.childElementCount > 0
    }, null, { timeout: 15_000 })
    .catch(() => {})
  // Lazy chunks and first data fetches.
  await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {})
  await page.waitForTimeout(500)
}

function describe(violation) {
  const lines = [`  [${violation.impact}] ${violation.id}: ${violation.help}`, `    ${violation.helpUrl}`]
  for (const node of violation.nodes.slice(0, 5)) {
    lines.push(`    - ${node.target.join(' ')}`)
    if (node.failureSummary) {
      lines.push(...node.failureSummary.split('\n').map((l) => `        ${l}`))
    }
  }
  if (violation.nodes.length > 5) lines.push(`    ... and ${violation.nodes.length - 5} more`)
  return lines.join('\n')
}

const browser = await chromium.launch()
const context = await browser.newContext({ reducedMotion: 'reduce' })
await context.route(
  (url) => !['localhost', '127.0.0.1'].includes(url.hostname),
  (route) => route.abort(),
)

let failures = 0
try {
  for (const path of paths) {
    const url = new URL(path, base).toString()
    const page = await context.newPage()
    const response = await page.goto(url, { waitUntil: 'load' })
    if (!response || !response.ok()) {
      console.error(`✖ ${url}: HTTP ${response ? response.status() : 'no response'}`)
      failures++
      await page.close()
      continue
    }
    await settle(page)
    await page.addScriptTag({ path: AXE_SOURCE })
    const { violations } = await page.evaluate(() =>
      axe.run(document, { resultTypes: ['violations'] }),
    )
    await page.close()

    const failing = violations.filter((v) => FAILING.has(v.impact))
    const other = violations.filter((v) => !FAILING.has(v.impact))
    if (failing.length) {
      failures += failing.length
      console.error(`✖ ${url}: ${failing.length} serious or critical`)
      for (const v of failing) console.error(describe(v))
    } else {
      console.log(`✔ ${url}`)
    }
    for (const v of other) console.log(describe(v))
  }
} finally {
  await browser.close()
}

if (failures) {
  console.error(`\naxe: ${failures} serious or critical issue(s)`)
  process.exit(1)
}
console.log('\naxe: no serious or critical issues')
