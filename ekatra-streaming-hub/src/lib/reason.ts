import { PROVIDER_BY_ID } from '../data/providers.ts'
import type { Title } from '../types.ts'
import type { Reason } from './recommend.ts'

/** "1 title", "4 titles", "1 entry", "9 entries". */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`
}

/** The History line under a card. Imported rows are episodes for a series and repeat views for a film. */
export function watchedNote(title: Title, plays: number): string {
  if (plays <= 1) return 'Watched'
  return title.kind === 'series' ? `${plays} episodes watched` : `Watched ${plays} times`
}

/** The line under a card that says why it's in the feed. */
export function reasonText(reason: Reason): string {
  switch (reason.type) {
    case 'liked':
      return `Because you liked ${reason.seed.name.split(':')[0]}`
    case 'watched':
      return `Because you watched ${reason.seed.name.split(':')[0]}`
    case 'saved':
      return `Like ${reason.seed.name.split(':')[0]} in your watchlist`
    case 'popular': {
      const provider = reason.provider ? PROVIDER_BY_ID[reason.provider] : undefined
      return provider ? `Popular on ${provider.name}` : 'Popular right now'
    }
  }
}
