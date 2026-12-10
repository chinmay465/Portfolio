export interface Paper {
  id: string
  name: { mr: string; en: string }
  url: string
  hue: number
  mode: 'mirror' | 'link'
  reason?: string
}
export interface City { id: string; mr: string; en: string }
export interface Edition {
  paper: string
  city: string
  date: string
  pages: number
  status: 'ok' | 'empty' | 'refused' | 'error'
  note: string | null
  fetched_at: string
}
export interface Library { today: string; cities: City[]; papers: Paper[]; editions: Edition[]; ready: boolean }

export async function loadLibrary(): Promise<Library> {
  const res = await fetch('/api/library', { credentials: 'same-origin' })
  if (res.status === 401) {
    window.location.assign('/login')
    throw new Error('signed out')
  }
  if (!res.ok) throw new Error(`library ${res.status}`)
  return res.json()
}

export async function requestRefresh(): Promise<boolean> {
  const res = await fetch('/api/refresh', { method: 'POST', credentials: 'same-origin' })
  return res.ok && (await res.json()).started === true
}

export const pageUrl = (e: Pick<Edition, 'paper' | 'city' | 'date'>, n: number) =>
  `/api/pages/${e.paper}/${e.city}/${e.date}/${n}`
