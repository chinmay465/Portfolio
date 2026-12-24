import { describe, expect, it } from 'vitest'
import template from '../sw.js?raw'
import { cacheName, precacheUrls, renderServiceWorker } from './precache'

const encode = (text: string) => new TextEncoder().encode(text)
const shell = [encode('<svg/>'), encode('{"name":"Ank"}')]

const bundle = [
  'index.html',
  'assets/index-CTeol34f.js',
  'assets/index-CTeol34f.js.map',
  'assets/index-BtQ2IHas.css',
  'assets/anek-devanagari-devanagari-wght-normal-B8fb2BTn.woff2',
  'assets/tiro-devanagari-marathi-latin-400-normal-CP9pdsiu.woff',
]

describe('precacheUrls', () => {
  const urls = precacheUrls(bundle)

  it('starts with the scope root, which the worker serves for offline page loads', () => {
    expect(urls[0]).toBe('./')
    expect(urls).toContain('./index.html')
  })
  it('includes the hashed JS, CSS and woff2 fonts', () => {
    expect(urls).toContain('./assets/index-CTeol34f.js')
    expect(urls).toContain('./assets/index-BtQ2IHas.css')
    expect(urls).toContain('./assets/anek-devanagari-devanagari-wght-normal-B8fb2BTn.woff2')
  })
  it('adds the icon and manifest from public/', () => {
    expect(urls).toContain('./icon.svg')
    expect(urls).toContain('./manifest.webmanifest')
  })
  it('skips source maps, woff fallbacks and the worker itself', () => {
    expect(urls.some((u) => u.endsWith('.map'))).toBe(false)
    expect(urls.some((u) => u.endsWith('.woff'))).toBe(false)
    expect(precacheUrls(['sw.js', 'index.html'])).not.toContain('./sw.js')
  })
  it('is stable regardless of bundle order and has no duplicates', () => {
    expect(precacheUrls([...bundle].reverse())).toEqual(urls)
    expect(new Set(urls).size).toBe(urls.length)
  })
})

describe('cacheName', () => {
  it('is the same for the same files and changes when any file changes', () => {
    const a = precacheUrls(bundle)
    const b = precacheUrls(bundle.map((f) => f.replace('CTeol34f', 'Zz9x8w7v')))
    expect(cacheName(a, shell)).toBe(cacheName([...a], shell))
    expect(cacheName(a, shell)).not.toBe(cacheName(b, shell))
    expect(cacheName(a, shell)).toMatch(/^ank-shell-[0-9a-z]+$/)
  })
  it('changes when a public file changes behind the same URL', () => {
    const urls = precacheUrls(bundle)
    const [icon, manifest] = shell
    const name = cacheName(urls, shell)
    expect(cacheName(urls, [encode('<svg></svg>'), manifest])).not.toBe(name)
    expect(cacheName(urls, [icon, encode('{"name":"Ink"}')])).not.toBe(name)
  })
  it('is the same for the same URLs and contents', () => {
    const urls = precacheUrls(bundle)
    const copy = shell.map((bytes) => bytes.slice())
    expect(cacheName(urls, copy)).toBe(cacheName(urls, shell))
  })
})

describe('renderServiceWorker', () => {
  it('fills both placeholders in the real template', () => {
    const urls = precacheUrls(bundle)
    const sw = renderServiceWorker(template, urls, shell)
    expect(sw).not.toContain('__PRECACHE__')
    expect(sw).not.toContain('__CACHE__')
    expect(sw).toContain(`const PRECACHE = ${JSON.stringify(urls)}`)
    expect(sw).toContain(`const CACHE = "${cacheName(urls, shell)}"`)
  })
  it('refuses a template without placeholders', () => {
    expect(() => renderServiceWorker('self.addEventListener("fetch", () => {})', [], [])).toThrow(/placeholders/)
  })
})
