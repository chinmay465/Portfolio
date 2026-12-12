import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

// Renders the real App against a fake localStorage. Server rendering runs the same
// initial render a browser does, which is where a bad stored value used to throw.
let store: Record<string, string>

beforeEach(() => {
  store = {}
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => {
      store[k] = v
    },
    removeItem: (k: string) => {
      delete store[k]
    },
  })
})

afterEach(() => vi.unstubAllGlobals())

const render = () => renderToString(<App />)

describe('App with unexpected localStorage values', () => {
  it('renders with the stored defaults when storage is empty', () => {
    const html = render()
    expect(html).toContain('Ank')
    expect(html).toContain('<option value="pune" selected')
  })

  const bad: [string, string][] = [
    ['ank:city', JSON.stringify('atlantis')],
    ['ank:city', JSON.stringify(42)],
    ['ank:favs', '{}'],
    ['ank:favs', JSON.stringify([1, null])],
    ['ank:read', 'null'],
    ['ank:read', JSON.stringify({ day: '2026-01-01', ids: 'sakal' })],
    ['ank:lang', JSON.stringify('hi')],
    ['ank:theme', JSON.stringify('sepia')],
    ['ank:lang', '{not json'],
  ]
  it.each(bad)('renders when %s is %s', (key, raw) => {
    store[key] = raw
    expect(() => render()).not.toThrow()
  })

  it('falls back to the default city, language and no favourites', () => {
    store['ank:city'] = JSON.stringify('atlantis')
    store['ank:lang'] = JSON.stringify('hi')
    store['ank:favs'] = '{}'
    store['ank:read'] = 'null'
    const html = render()
    expect(html).toContain('lang') // rendered at all
    expect(html).toContain('<option value="pune" selected')
    expect(html).not.toContain('id="favs"')
  })

  it('keeps valid stored values', () => {
    store['ank:city'] = JSON.stringify('nagpur')
    store['ank:lang'] = JSON.stringify('en')
    store['ank:favs'] = JSON.stringify(['sakal'])
    expect(render()).toContain('<option value="nagpur" selected')
    expect(render()).toContain('id="favs"')
  })

  it('keeps an explicit "any city" choice', () => {
    store['ank:city'] = 'null'
    expect(render()).not.toMatch(/<option value="[a-z]+" selected/)
  })
})

describe('App labels', () => {
  it('marks the language switch with the language its label is written in', () => {
    expect(render()).toMatch(/<button[^>]*lang="en"[^>]*>Switch to English<\/button>/)
    store['ank:lang'] = JSON.stringify('en')
    expect(render()).toMatch(/<button[^>]*lang="mr"[^>]*>मराठीत पाहा<\/button>/)
  })
})
