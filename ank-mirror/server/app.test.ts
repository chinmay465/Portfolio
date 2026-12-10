import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from './app.ts'
import { Editions } from './editions.ts'

let server: Server
let base: string
const loads: string[] = []

beforeAll(() => {
  const editions = new Editions({
    load: async (paper, city, edition, date, onPage) => {
      loads.push(`${paper}/${city}/${edition}/${date}`)
      if (date === '2026-12-10') onPage({ n: 1, mime: 'image/jpeg', bytes: Buffer.from([1, 2, 3]) })
    },
  })
  server = createApp({ editions, password: 'pw', secret: 'sec', loginLimit: 3 }).listen(0)
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(() => {
  server.close()
})

const login = (password: string) =>
  fetch(`${base}/login`, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `password=${password}` })

describe('private by default', () => {
  it('keeps every route but sign-in and health behind the password', async () => {
    expect((await fetch(`${base}/api/library`)).status).toBe(401)
    expect((await fetch(`${base}/api/editions/sakal/pune/Main/2026-12-10`, { method: 'POST' })).status).toBe(401)
    expect((await fetch(`${base}/api/pages/sakal/pune/Main/2026-12-10/1`)).status).toBe(401)
    const home = await fetch(`${base}/`, { redirect: 'manual' })
    expect(home.status).toBe(303)
    expect(home.headers.get('location')).toBe('/login')
    expect((await fetch(`${base}/api/health`)).status).toBe(200)
    expect(loads).toEqual([])
  })

  it('tells crawlers to stay away', async () => {
    expect(await (await fetch(`${base}/robots.txt`)).text()).toContain('Disallow: /')
    expect((await fetch(`${base}/login`)).headers.get('x-robots-tag')).toContain('noindex')
  })

  it('fetches an edition only when it’s opened, then serves its pages', async () => {
    const bad = await login('nope')
    expect(bad.headers.get('location')).toBe('/login?error=1')
    const ok = await login('pw')
    const cookie = ok.headers.get('set-cookie')!.split(';')[0]
    expect(cookie).toMatch(/^ank_session=/)

    const lib = (await (await fetch(`${base}/api/library`, { headers: { cookie } })).json()) as {
      dates: string[]; freePages: number; cities: { id: string; editions: { id: string }[] }[]
    }
    expect(lib.dates).toHaveLength(7)
    expect(lib.freePages).toBe(3)
    expect(lib.cities.find((c) => c.id === 'pune')!.editions.map((e) => e.id)).toEqual(expect.arrayContaining(['Main', 'District-Main', 'Saptarang']))
    expect(lib.cities.map((c) => c.id)).toContain('pune')
    expect(loads).toEqual([])

    expect((await fetch(`${base}/api/pages/sakal/pune/Main/2026-12-10/1`, { headers: { cookie } })).status).toBe(404)
    const open = await fetch(`${base}/api/editions/sakal/pune/Main/2026-12-10`, { method: 'POST', headers: { cookie } })
    expect(await open.json()).toMatchObject({ status: 'ok', pages: 1 })
    const progress = await fetch(`${base}/api/editions/sakal/pune/Main/2026-12-10`, { headers: { cookie } })
    expect(await progress.json()).toEqual({ pages: 1, done: true })
    expect((await fetch(`${base}/api/pages/sakal/pune/Main/2026-12-10/2`, { headers: { cookie } })).status).toBe(404)
    const img = await fetch(`${base}/api/pages/sakal/pune/Main/2026-12-10/1`, { headers: { cookie } })
    expect(img.headers.get('content-type')).toBe('image/jpeg')
    expect(new Uint8Array(await img.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
    expect(loads).toEqual(['sakal/pune/Main/2026-12-10'])

    const empty = await fetch(`${base}/api/editions/sakal/pune/Main/2026-12-09`, { method: 'POST', headers: { cookie } })
    expect(empty.status).toBe(404)
    expect((await fetch(`${base}/api/editions/lokmat/pune/Main/2026-12-10`, { method: 'POST', headers: { cookie } })).status).toBe(404)
    expect((await fetch(`${base}/api/editions/sakal/thane/Main/2026-12-10`, { method: 'POST', headers: { cookie } })).status).toBe(404)
    // Only editions in the catalogue can be opened.
    expect((await fetch(`${base}/api/editions/sakal/pune/..%2FMain/2026-12-10`, { method: 'POST', headers: { cookie } })).status).toBe(404)
    expect((await fetch(`${base}/api/editions/sakal/pune/Bogus/2026-12-10`, { method: 'POST', headers: { cookie } })).status).toBe(404)
    const sunday = await fetch(`${base}/api/editions/sakal/pune/Saptarang/2026-12-10`, { method: 'POST', headers: { cookie } })
    expect(sunday.status).toBe(200)
    expect(loads).toContain('sakal/pune/Saptarang/2026-12-10')
  })

  it('slows down repeated wrong passwords', async () => {
    for (let i = 0; i < 3; i++) await login('wrong')
    expect((await login('pw')).headers.get('location')).toBe('/login?wait=1')
  })
})
