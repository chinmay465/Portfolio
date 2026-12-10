export interface Paper {
  id: string
  name: { mr: string; en: string }
  url: string
  hue: number
  mode: 'mirror' | 'link'
  reason?: string
}
export interface City { id: string; mr: string; en: string }
export interface Library { today: string; dates: string[]; cities: City[]; papers: Paper[] }
export interface Edition { paper: string; city: string; date: string; pages: number }
export type OpenResult = { status: 'ok'; pages: number } | { status: 'empty' | 'refused' | 'error'; note: string }

function signedOut(res: Response) {
  if (res.status !== 401) return false
  window.location.assign('/login')
  return true
}

export async function loadLibrary(): Promise<Library> {
  const res = await fetch('/api/library', { credentials: 'same-origin' })
  if (signedOut(res)) throw new Error('signed out')
  if (!res.ok) throw new Error(`library ${res.status}`)
  return res.json()
}

/** Asks the server to get the whole edition now. */
export async function openEdition(paper: string, city: string, date: string): Promise<OpenResult> {
  const res = await fetch(`/api/editions/${paper}/${city}/${date}`, { method: 'POST', credentials: 'same-origin' })
  if (signedOut(res)) throw new Error('signed out')
  try {
    return (await res.json()) as OpenResult
  } catch {
    return { status: 'error', note: `The server answered ${res.status}.` }
  }
}

export const pageUrl = (e: Pick<Edition, 'paper' | 'city' | 'date'>, n: number) =>
  `/api/pages/${e.paper}/${e.city}/${e.date}/${n}`
