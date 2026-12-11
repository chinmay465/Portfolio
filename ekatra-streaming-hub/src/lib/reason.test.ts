import { describe, expect, it } from 'vitest'
import { DEMO_CATALOG } from '../data/catalog.ts'
import type { ProviderId, Title } from '../types.ts'
import { reasonText } from './reason.ts'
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
