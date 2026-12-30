// @vitest-environment jsdom
import { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useStoredState, type Validator } from './storage'

const isIds: Validator<string[]> = (v): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string')

const roots: Root[] = []

/** One open window: its own instance of the hook over the shared localStorage. */
function openWindow() {
  let current!: ReturnType<typeof useStoredState<string[]>>
  function Probe() {
    current = useStoredState<string[]>('ank:favs', [], isIds)
    return null
  }
  const root = createRoot(document.createElement('div'))
  roots.push(root)
  act(() =>
    root.render(
      <StrictMode>
        <Probe />
      </StrictMode>,
    ),
  )
  return {
    get value() {
      return current[0]
    },
    add: (id: string) => act(() => current[1]((prev) => [...prev, id])),
  }
}

const stored = () => JSON.parse(localStorage.getItem('ank:favs')!) as unknown

/** What a browser does in this window after another one changes storage. */
const storageEvent = (key: string | null) =>
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key, storageArea: localStorage }))
  })

const writeElsewhere = (raw: string, key = 'ank:favs') => {
  localStorage.setItem(key, raw)
  storageEvent(key)
}

beforeAll(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
})

beforeEach(() => localStorage.clear())

afterEach(() => {
  act(() => roots.splice(0).forEach((r) => r.unmount()))
  vi.restoreAllMocks()
})

describe('useStoredState across windows', () => {
  it('updates the state on a StorageEvent for its key', () => {
    const w = openWindow()
    writeElsewhere(JSON.stringify(['sakal']))
    expect(w.value).toEqual(['sakal'])
  })

  it('ignores events for other keys', () => {
    const w = openWindow()
    localStorage.setItem('ank:favs', JSON.stringify(['sakal']))
    storageEvent('ank:city')
    expect(w.value).toEqual([])
  })

  it('returns to the fallback when storage is cleared, without writing it back', () => {
    const w = openWindow()
    w.add('sakal')
    localStorage.clear()
    storageEvent(null)
    expect(w.value).toEqual([])
    expect(localStorage.getItem('ank:favs')).toBeNull()
  })

  it('keeps its value and leaves storage alone when the new value is unusable', () => {
    const w = openWindow()
    w.add('sakal')
    writeElsewhere('{not json')
    expect(w.value).toEqual(['sakal'])
    writeElsewhere('{}')
    expect(w.value).toEqual(['sakal'])
    expect(localStorage.getItem('ank:favs')).toBe('{}')
  })

  it('keeps both changes when two windows each make one', () => {
    const a = openWindow()
    const b = openWindow()
    a.add('sakal')
    // b has not had the event yet.
    b.add('lokmat')
    expect(stored()).toEqual(['sakal', 'lokmat'])
    storageEvent('ank:favs')
    expect(a.value).toEqual(['sakal', 'lokmat'])
    expect(b.value).toEqual(['sakal', 'lokmat'])
  })

  it('keeps changes in memory when storage is full', () => {
    const w = openWindow()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota')
    })
    w.add('sakal')
    w.add('lokmat')
    expect(w.value).toEqual(['sakal', 'lokmat'])
  })
})
