import { describe, expect, it } from 'vitest'
import { DEMO_CATALOG } from '../data/catalog.ts'
import type { ProviderId, Title } from '../types.ts'
import { plural, reasonText, watchedNote } from './reason.ts'
import { recommend } from './recommend.ts'
import { EMPTY_SIGNALS } from '../types.ts'

const orphan: Title = { ...DEMO_CATALOG[0], id: 'tmdb:tv:1', name: 'Orphan', providers: [], popularity: 1 }

describe('reasonText', () => {
  it('renders every reason recommend() gives a title with no providers', () => {
    const feed = recommend([...DEMO_CATALOG, orphan], EMPTY_SIGNALS, [], {}, 200)
    const pick = feed.find((p) => p.title.id === orphan.id)
    expect(pick).toBeDefined()
    expect(reasonText(pick!.reason)).toBe('Popular right now')
  })

  it('does not throw for an unknown provider id', () => {
    expect(reasonText({ type: 'popular', provider: 'hulu' as ProviderId })).toBe('Popular right now')
  })

  it('names the provider when there is one', () => {
    expect(reasonText({ type: 'popular', provider: 'netflix' })).toBe('Popular on Netflix')
  })
})

describe('watchedNote', () => {
  const series = DEMO_CATALOG.find((t) => t.kind === 'series')!
  const film = DEMO_CATALOG.find((t) => t.kind === 'film')!

  it('counts imported episodes for a series and repeat views for a film', () => {
    expect(watchedNote(series, 4)).toBe('4 episodes watched')
    expect(watchedNote(film, 2)).toBe('Watched 2 times')
  })

  it('says just "Watched" for a single play or a manual mark', () => {
    expect(watchedNote(series, 1)).toBe('Watched')
    expect(watchedNote(film, 1)).toBe('Watched')
  })
})

describe('plural', () => {
  it('picks the singular only for exactly one', () => {
    expect(plural(1, 'title')).toBe('1 title')
    expect(plural(0, 'title')).toBe('0 titles')
    expect(plural(9, 'entry', 'entries')).toBe('9 entries')
    expect(plural(1, 'entry', 'entries')).toBe('1 entry')
  })
})
