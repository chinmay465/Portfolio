// Checks every external link in the course: resources, sources, company posts and links inside the docs.
// Usage: node scripts/check-links.mjs [--json out.json]
// Exit code 1 only for links that are clearly gone (404, 410, DNS failure). Bot walls (401/403/429/999)
// and timeouts are reported as warnings, because many big sites refuse scripted requests.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const files = [
  ...readdirSync(join(root, 'src/content')).filter((f) => f.endsWith('.ts')).map((f) => join(root, 'src/content', f)),
  ...readdirSync(join(root, 'public/docs')).map((f) => join(root, 'public/docs', f)),
]
const urls = new Set()
for (const file of files) {
  for (const m of readFileSync(file, 'utf8').matchAll(/https:\/\/[^\s'"`<>\],]+/g)) {
    let url = m[0].replace(/[.;:]+$/, '')
    // Markdown links end in ")": drop closing brackets that have no opening partner in the URL.
    while (url.endsWith(')') && (url.match(/\(/g)?.length ?? 0) < (url.match(/\)/g)?.length ?? 0)) url = url.slice(0, -1)
    urls.add(url.replace(/[.;:]+$/, ''))
  }
}

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36 disha-link-check'

async function check(url) {
  for (const method of ['HEAD', 'GET']) {
    try {
      const res = await fetch(url, { method, redirect: 'follow', headers: { 'user-agent': UA, accept: 'text/html,*/*' }, signal: AbortSignal.timeout(20000) })
      if (res.ok) return { url, status: res.status, ok: true, final: res.url }
      if (method === 'GET' || ![403, 405, 400, 501].includes(res.status)) return { url, status: res.status, ok: false, final: res.url }
    } catch (e) {
      if (method === 'GET') return { url, status: 0, ok: false, error: String(e.cause?.code ?? e.name ?? e) }
    }
  }
}

const list = [...urls]
const results = []
const queue = [...list]
await Promise.all(
  Array.from({ length: 8 }, async () => {
    while (queue.length) results.push(await check(queue.shift()))
  }),
)

const gone = results.filter((r) => !r.ok && (r.status === 404 || r.status === 410 || r.error === 'ENOTFOUND'))
const warn = results.filter((r) => !r.ok && !gone.includes(r))
console.log(`Checked ${results.length} links: ${results.filter((r) => r.ok).length} ok, ${warn.length} warnings, ${gone.length} broken.`)
for (const r of warn) console.log(`WARN ${r.status || r.error} ${r.url}`)
for (const r of gone) console.log(`BROKEN ${r.status || r.error} ${r.url}`)
const out = process.argv.indexOf('--json')
if (out > 0) writeFileSync(process.argv[out + 1], JSON.stringify(results, null, 2))
process.exit(gone.length ? 1 : 0)
