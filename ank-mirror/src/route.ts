/** The reader's two screens, each with its own address so the phone's back button moves between them. */
export interface EditionRef { paper: string; city: string; edition: string; date: string }
export type Route = { kind: 'home' } | ({ kind: 'reader' } & EditionRef)

const READER = /^\/read\/([^/]+)\/([^/]+)\/([^/]+)\/(\d{4}-\d{2}-\d{2})\/?$/

export function parseRoute(pathname: string): Route {
  const m = READER.exec(pathname)
  if (!m) return { kind: 'home' }
  try {
    const [paper, city, edition, date] = m.slice(1).map(decodeURIComponent)
    return { kind: 'reader', paper, city, edition, date }
  } catch {
    return { kind: 'home' }
  }
}

export function readerPath(e: EditionRef): string {
  return `/read/${[e.paper, e.city, e.edition, e.date].map(encodeURIComponent).join('/')}`
}

export const sameEdition = (a: EditionRef, b: EditionRef) =>
  a.paper === b.paper && a.city === b.city && a.edition === b.edition && a.date === b.date
