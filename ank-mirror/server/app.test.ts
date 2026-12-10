import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from './app.ts'
import { openDb } from './db.ts'
import type { Db } from './db.ts'
import { MirrorStore } from './store.ts'

let db: Db
let server: Server
let base: string

beforeAll(async () => {
  db = await openDb(undefined, 'memory://')
  const store = new MirrorStore(db)
  await store.migrate()
  await store.saveEdition({ paper: 'sakal', city: 'pune', date: '2026-12-10', pages: 1, status: 'ok', note: null }, [
    { n: 1, mime: 'image/jpeg', bytes: Buffer.from([1, 2, 3]) },
  ])
  server = createApp({ store: () => store, password: 'pw', secret: 'sec', cities: ['pune'], loginLimit: 3 }).listen(0)
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(async () => {
  server.close()
  await db.close()
})

const login = (password: string) =>
  fetch(`${base}/login`, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `password=${password}` })

describe('private by default', () => {
  it('keeps every route but sign-in and health behind the password', async () => {
    expect((await fetch(`${base}/api/library`)).status).toBe(401)
    expect((await fetch(`${base}/api/pages/sakal/pune/2026-12-10/1`)).status).toBe(401)
    const home = await fetch(`${base}/`, { redirect: 'manual' })
    expect(home.status).toBe(303)
    expect(home.headers.get('location')).toBe('/login')
    expect((await fetch(`${base}/api/health`)).status).toBe(200)
  })

  it('tells crawlers to stay away', async () => {
    expect(await (await fetch(`${base}/robots.txt`)).text()).toContain('Disallow: /')
    expect((await fetch(`${base}/login`)).headers.get('x-robots-tag')).toContain('noindex')
  })

  it('serves saved pages after sign-in', async () => {
    const bad = await login('nope')
    expect(bad.headers.get('location')).toBe('/login?error=1')
    const ok = await login('pw')
    const cookie = ok.headers.get('set-cookie')!.split(';')[0]
    expect(cookie).toMatch(/^ank_session=/)
    const lib = (await (await fetch(`${base}/api/library`, { headers: { cookie } })).json()) as { editions: unknown[] }
    expect(lib.editions).toMatchObject([{ paper: 'sakal', city: 'pune', date: '2026-12-10', pages: 1 }])
    const img = await fetch(`${base}/api/pages/sakal/pune/2026-12-10/1`, { headers: { cookie } })
    expect(img.headers.get('content-type')).toBe('image/jpeg')
    expect(new Uint8Array(await img.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
    expect((await fetch(`${base}/api/pages/lokmat/pune/2026-12-10/1`, { headers: { cookie } })).status).toBe(404)
  })

  it('slows down repeated wrong passwords', async () => {
    for (let i = 0; i < 3; i++) await login('wrong')
    expect((await login('pw')).headers.get('location')).toBe('/login?wait=1')
  })
})
