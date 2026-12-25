// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.tsx'
import { DEMO_CATALOG } from './data/catalog.ts'
import { TmdbError } from './lib/tmdb.ts'
import type { Title } from './types.ts'

// Each call to the TMDB helpers returns a promise the test settles by hand.
const pending = vi.hoisted(() => ({
  pool: [] as { resolve: (t: Title[]) => void; reject: (e: Error) => void }[],
  search: [] as { resolve: (t: Title[]) => void; reject: (e: Error) => void }[],
}))

vi.mock('./lib/tmdb.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('./lib/tmdb.ts')>()
  return {
    ...real,
    loadPool: vi.fn(() => new Promise<Title[]>((resolve, reject) => pending.pool.push({ resolve, reject }))),
    searchTitles: vi.fn(() => new Promise<Title[]>((resolve, reject) => pending.search.push({ resolve, reject }))),
  }
})

const live = (t: Title): Title => ({ ...t, id: `tmdb:${t.id}`, providers: ['netflix'] })
const [first, second] = DEMO_CATALOG.filter((t) => t.providers.includes('netflix')).map(live)

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.open = false
  }
})

beforeEach(() => {
  pending.pool.length = 0
  pending.search.length = 0
  localStorage.clear()
  localStorage.setItem('ekatra:onboarded', 'true')
  localStorage.setItem('ekatra:services', JSON.stringify(['netflix']))
  localStorage.setItem('ekatra:source', JSON.stringify({ mode: 'tmdb', key: 'test-key' }))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('loading the live TMDB catalog', () => {
  it('shows skeleton cards, not the empty state, while the catalog loads', async () => {
    render(<App />)

    expect(screen.getAllByTestId('skeleton-card')).toHaveLength(12)
    expect(screen.getAllByRole('status').map((s) => s.textContent)).toContain('Loading the live catalog from TMDB…')
    expect(screen.getByRole('heading', { name: 'Popular on your services' })).toBeTruthy()
    expect(screen.queryByText(/Nothing here yet/)).toBeNull()

    await act(async () => pending.pool[0].resolve([first, second]))

    expect(screen.queryAllByTestId('skeleton-card')).toHaveLength(0)
    expect(screen.getByRole('button', { name: first.name })).toBeTruthy()
  })

  it('keeps the skeleton cards out of the accessibility tree', () => {
    render(<App />)
    for (const card of screen.getAllByTestId('skeleton-card')) expect(card.getAttribute('aria-hidden')).toBe('true')
    expect(screen.getAllByTestId('skeleton-card')[0].closest('[aria-busy="true"]')).not.toBeNull()
  })

  it('swaps the skeleton for the error banner if the catalog fails', async () => {
    render(<App />)
    await act(async () => pending.pool[0].reject(new Error('Invalid API key.')))

    expect(screen.queryAllByTestId('skeleton-card')).toHaveLength(0)
    expect(screen.getByRole('alert').textContent).toContain('Invalid API key.')
  })

  it('shows only the banner under a failed catalog, and says so in the source pill', async () => {
    render(<App />)
    expect(screen.getByRole('button', { name: 'Live · TMDB' })).toBeTruthy()
    await act(async () => pending.pool[0].reject(new TmdbError(0, 'Couldn’t reach TMDB. Check your connection.')))

    expect(screen.queryByRole('group', { name: 'Filter the feed' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Popular on your services' })).toBeNull()
    expect(screen.queryByText(/Nothing here yet/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Live · not reachable' })).toBeTruthy()
  })

  it('names a rejected key in the source pill', async () => {
    render(<App />)
    await act(async () => pending.pool[0].reject(new TmdbError(401, 'TMDB rejected the API key.')))
    expect(screen.getByRole('button', { name: 'Live · key rejected' })).toBeTruthy()
  })

  it('points at the key when TMDB rejects it, and offers the demo catalog', async () => {
    render(<App />)
    await act(async () => pending.pool[0].reject(new TmdbError(401, 'TMDB rejected the API key.')))

    expect(screen.getByRole('alert').textContent).toContain('TMDB rejected the API key. Check it in settings')
    fireEvent.click(screen.getByRole('button', { name: 'Use demo' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('button', { name: 'Demo catalog' })).toBeTruthy()
  })

  it('announces loading once when switching to the live catalog', () => {
    localStorage.setItem('ekatra:source', JSON.stringify({ mode: 'demo' }))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    fireEvent.change(screen.getByLabelText('TMDB API key'), { target: { value: 'test-key' } })
    fireEvent.click(screen.getByRole('button', { name: 'Use live data' }))

    const said = screen.getAllByRole('status').map((s) => s.textContent)
    expect(said.filter((t) => t?.includes('Loading the live catalog'))).toHaveLength(1)
  })

  it('gives keyboard and screen reader users one button per card, and returns focus to it', async () => {
    render(<App />)
    await act(async () => pending.pool[0].resolve([first]))

    const hit = document.querySelector<HTMLButtonElement>('.card__hit')!
    expect(hit.tabIndex).toBe(-1)
    expect(hit.getAttribute('aria-hidden')).toBe('true')
    fireEvent.click(hit)
    expect(screen.getByRole('heading', { level: 2, name: first.name })).toBeTruthy()
    fireEvent.keyDown(document.querySelector('dialog[open]')!, { key: 'Escape' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: first.name }))
  })

  it('shows the demo catalog straight away, with no skeleton', () => {
    localStorage.setItem('ekatra:source', JSON.stringify({ mode: 'demo' }))
    render(<App />)
    expect(screen.queryAllByTestId('skeleton-card')).toHaveLength(0)
  })
})

describe('retrying the live catalog', () => {
  it('offers Try again after a network error, and reloads with the same key', async () => {
    render(<App />)
    await act(async () => pending.pool[0].reject(new TmdbError(0, 'Couldn’t reach TMDB. Check your connection.')))
    expect(screen.getByRole('alert').textContent).toContain('Couldn’t reach TMDB.')

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getAllByTestId('skeleton-card')).toHaveLength(12)
    expect(pending.pool).toHaveLength(2)

    await act(async () => pending.pool[1].resolve([first]))
    expect(screen.getByRole('button', { name: first.name })).toBeTruthy()
  })

  it('has no Try again for a rejected key, since retrying the same key cannot help', async () => {
    render(<App />)
    await act(async () => pending.pool[0].reject(new TmdbError(401, 'TMDB rejected the API key.')))
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  })
})

describe('live search', () => {
  it('shows skeleton cards while a search is in flight, then the results', async () => {
    vi.useFakeTimers()
    render(<App />)
    await act(async () => pending.pool[0].resolve([first]))

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'd' } })
    expect(screen.getByRole('heading', { name: 'Keep typing…' })).toBeTruthy()

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'dark' } })
    expect(screen.getByRole('heading', { name: 'Searching for “dark”…' })).toBeTruthy()
    expect(screen.getAllByTestId('skeleton-card')).toHaveLength(8)
    // The home feed doesn't show through while the search runs.
    expect(screen.queryByRole('heading', { name: 'Popular on your services' })).toBeNull()

    await act(async () => vi.advanceTimersByTime(400))
    await act(async () => pending.search[0].resolve([second]))

    expect(screen.queryAllByTestId('skeleton-card')).toHaveLength(0)
    expect(screen.getByRole('heading', { name: 'Results for “dark”' })).toBeTruthy()
    expect(screen.getByRole('button', { name: second.name })).toBeTruthy()
  })

  it('says the search failed instead of "Nothing for"', async () => {
    vi.useFakeTimers()
    render(<App />)
    await act(async () => pending.pool[0].resolve([first]))

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'dark' } })
    await act(async () => vi.advanceTimersByTime(400))
    await act(async () => pending.search[0].reject(new Error('offline')))

    expect(screen.getByRole('heading', { name: 'Couldn’t search TMDB for “dark”.' })).toBeTruthy()

    // Try again runs the same search again, with the skeleton showing meanwhile.
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(screen.getByRole('heading', { name: 'Searching for “dark”…' })).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('searchbox'))
    await act(async () => vi.advanceTimersByTime(400))
    expect(pending.search).toHaveLength(2)
    await act(async () => pending.search[1].resolve([second]))
    expect(screen.getByRole('heading', { name: 'Results for “dark”' })).toBeTruthy()
    expect(screen.getByRole('button', { name: second.name })).toBeTruthy()
  })
})

describe('importing Netflix history (demo catalog)', () => {
  beforeEach(() => localStorage.setItem('ekatra:source', JSON.stringify({ mode: 'demo' })))

  const toast = () => screen.getAllByRole('status').map((s) => s.textContent).join(' ')

  async function upload(file: File) {
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    const input = screen.getByLabelText('Choose NetflixViewingHistory.csv')
    await act(async () => {
      fireEvent.change(input, { target: { files: [file] } })
    })
  }

  it('matches rows to the catalog and lists them in History', async () => {
    render(<App />)
    await upload(new File(['Title,Date\n"Dark: Season 1: Secrets","11/05/26"\n"Dark: Season 1: Lies","11/06/26"\n'], 'h.csv'))

    expect(toast()).toContain('Imported 2 entries: matched 1 title. Your feed is updated.')
    expect(document.querySelector('dialog[open]')).toBeNull()
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Library' })).getByRole('button', { name: /History/ }))
    expect(screen.getByText('2 episodes watched')).toBeTruthy()
  })

  it('treats an import as a snapshot: importing the same file twice leaves counts unchanged', async () => {
    const csv = 'Title,Date\n"Dark: Season 1: Secrets","11/05/26"\n"Dark: Season 1: Lies","11/06/26"\n"Dark: Season 1: Past","11/07/26"\n'
    render(<App />)
    await upload(new File([csv], 'h.csv'))
    await upload(new File([csv], 'h.csv'))

    fireEvent.click(within(screen.getByRole('navigation', { name: 'Library' })).getByRole('button', { name: /History/ }))
    expect(screen.getByText('3 episodes watched')).toBeTruthy()
    expect(screen.queryByText('6 episodes watched')).toBeNull()
  })

  it('keeps a higher count the user already has when a smaller snapshot is imported', async () => {
    localStorage.setItem('ekatra:signals', JSON.stringify({ liked: [], disliked: [], watchlist: [], watched: { 'demo:dark': 5 } }))
    render(<App />)
    await upload(new File(['Title,Date\n"Dark: Season 1: Secrets","11/05/26"\n'], 'h.csv'))

    fireEvent.click(within(screen.getByRole('navigation', { name: 'Library' })).getByRole('button', { name: /History/ }))
    expect(screen.getByText('5 episodes watched')).toBeTruthy()
  })

  it('suggests the live catalog when nothing matches the demo', async () => {
    render(<App />)
    await upload(new File(['Title,Date\n"Some Show: Season 1: Pilot","11/05/26"\n'], 'h.csv'))
    expect(toast()).toContain('Read 1 entry but none are in the demo catalog. Try the live TMDB catalog in settings.')
  })

  it('reports a file it cannot read instead of failing silently', async () => {
    render(<App />)
    const broken = new File([''], 'h.csv')
    broken.text = () => Promise.reject(new Error('NotReadableError'))
    await upload(broken)
    expect(toast()).toContain('Couldn’t read that file.')
  })
})

describe('saved data from an older version or a hand edit', () => {
  it('falls back to defaults for each bad key instead of crashing', () => {
    localStorage.setItem('ekatra:source', JSON.stringify({ mode: 'tmdb' }))
    localStorage.setItem('ekatra:services', JSON.stringify('netflix'))
    localStorage.setItem('ekatra:signals', JSON.stringify({ liked: 'demo:dark' }))
    localStorage.setItem('ekatra:library', JSON.stringify({ 'demo:dark': { id: 'demo:dark' } }))
    localStorage.setItem('ekatra:theme', JSON.stringify('sepia'))
    render(<App />)

    // Demo catalog, every service, no signals: the cold-start feed.
    expect(screen.getByRole('button', { name: 'Demo catalog' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Popular across all services' })).toBeTruthy()
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('drops only the bad entries of a list and saves the rest back', () => {
    const [kept, broken] = DEMO_CATALOG
    localStorage.setItem('ekatra:source', JSON.stringify({ mode: 'demo' }))
    localStorage.setItem('ekatra:services', JSON.stringify(['netflix', 'hbo']))
    localStorage.setItem(
      'ekatra:signals',
      JSON.stringify({ liked: [kept.id], disliked: [], watchlist: [kept.id, 3], watched: { [kept.id]: 2, [broken.id]: 'x' } }),
    )
    localStorage.setItem('ekatra:library', JSON.stringify({ [kept.id]: kept, [broken.id]: { id: broken.id } }))
    render(<App />)

    expect(screen.getByRole('heading', { name: 'Recommended for you' })).toBeTruthy()
    expect(JSON.parse(localStorage.getItem('ekatra:services')!)).toEqual(['netflix'])
    expect(JSON.parse(localStorage.getItem('ekatra:signals')!)).toEqual({
      liked: [kept.id],
      disliked: [],
      watchlist: [kept.id],
      watched: { [kept.id]: 2 },
    })
    expect(Object.keys(JSON.parse(localStorage.getItem('ekatra:library')!))).toEqual([kept.id])
  })

  it('keeps the valid keys alongside a bad one', () => {
    localStorage.setItem('ekatra:source', JSON.stringify({ mode: 'demo' }))
    localStorage.setItem('ekatra:signals', '{not json')
    render(<App />)
    // Services were valid (Netflix only), so the feed still says so.
    expect(screen.getByRole('heading', { name: 'Popular on your services' })).toBeTruthy()
  })
})

describe('library counts after switching between demo and live', () => {
  const sidebar = () => within(screen.getByRole('navigation', { name: 'Library' }))

  it('counts only the liked titles the live catalog lists, not demo likes left from the demo catalog', async () => {
    const [demoA, demoB] = DEMO_CATALOG
    localStorage.setItem(
      'ekatra:signals',
      JSON.stringify({ liked: [demoA.id, demoB.id, first.id], disliked: [], watchlist: [], watched: {} }),
    )
    localStorage.setItem('ekatra:library', JSON.stringify({ [first.id]: first }))
    render(<App />)
    await act(async () => pending.pool[0].resolve([first, second]))

    fireEvent.click(sidebar().getByRole('button', { name: /^Liked/ }))
    const items = document.querySelectorAll('.grid .card')
    expect(items).toHaveLength(1)
    expect(sidebar().getByRole('button', { name: /^Liked/ }).querySelector('.side__count')?.textContent).toBe('1')
  })

  it('says nothing is liked, and shows no count, when only demo likes exist in live mode', async () => {
    const [demoA, demoB] = DEMO_CATALOG
    localStorage.setItem(
      'ekatra:signals',
      JSON.stringify({ liked: [demoA.id, demoB.id], disliked: [], watchlist: [demoA.id], watched: { [demoB.id]: 2 } }),
    )
    render(<App />)
    await act(async () => pending.pool[0].resolve([first, second]))

    expect(sidebar().getByRole('button', { name: /^Liked/ }).querySelector('.side__count')).toBeNull()
    expect(sidebar().getByRole('button', { name: /^Watchlist/ }).querySelector('.side__count')).toBeNull()
    expect(sidebar().getByRole('button', { name: /^History/ }).querySelector('.side__count')).toBeNull()
    expect(screen.getByRole('heading', { name: 'Popular on your services' })).toBeTruthy()

    fireEvent.click(sidebar().getByRole('button', { name: /^Liked/ }))
    expect(screen.getByText('Nothing liked yet. Open any title to add it.')).toBeTruthy()
  })
})

describe('importing Netflix history while the live catalog loads', () => {
  const toast = () => screen.getAllByRole('status').map((s) => s.textContent).join(' ')
  const csv = (titles: string[]) => 'Title,Date\n' + titles.map((t) => `"${t}","11/05/26"`).join('\n') + '\n'

  function openSettings() {
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    return screen.getByLabelText('Choose NetflixViewingHistory.csv') as HTMLInputElement
  }

  it('disables the file input and says why while the catalog is pending', () => {
    render(<App />)
    const input = openSettings()

    expect(input.disabled).toBe(true)
    expect(screen.getByText(/Import is available once the live catalog has loaded/)).toBeTruthy()
  })

  it('neither looks up nor matches anything when an import arrives while the catalog is pending', async () => {
    render(<App />)
    const input = openSettings()
    const shows = Array.from({ length: 20 }, (_, i) => `Show ${i}: Season 1: Pilot`)

    await act(async () => {
      fireEvent.change(input, { target: { files: [new File([csv(shows)], 'h.csv')] } })
    })

    // Before the fix, only the first 15 shows were looked up and the rest were dropped silently.
    expect(pending.search).toHaveLength(0)
    expect(toast()).toContain('The live catalog is still loading. Import again once it’s ready.')
    expect(toast()).not.toContain('Looking up your shows')
  })

  it('enables the import once the catalog arrives, and matches against the loaded catalog', async () => {
    render(<App />)
    expect(openSettings().disabled).toBe(true)

    await act(async () => pending.pool[0].resolve([first, second]))
    const input = screen.getByLabelText('Choose NetflixViewingHistory.csv') as HTMLInputElement
    expect(input.disabled).toBe(false)

    await act(async () => {
      fireEvent.change(input, { target: { files: [new File([csv([first.name])], 'h.csv')] } })
    })

    expect(pending.search).toHaveLength(0)
    expect(toast()).toContain('matched 1 title')
  })
})
