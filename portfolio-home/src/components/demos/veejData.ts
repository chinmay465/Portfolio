// Made-up areas and planned power cuts for the Veej demo. The real app reads
// MSEDCL notices from Pune news sites; nothing here comes from a real notice.

export type City = 'Pune' | 'Pimpri-Chinchwad'

export interface DemoArea {
  id: string
  name: string
  /** Name in Marathi, so a search in either script finds it. */
  mr: string
  city: City
  aliases?: string[]
}

export type Day = 'today' | 'tomorrow'

export interface DemoCut {
  id: string
  day: Day
  /** 24-hour "HH:MM", India time. */
  start: string
  end: string
  areas: string[]
  title: string
  source: 'Free Press Journal' | 'Punekar News'
  /** The notice was in Marathi. */
  marathi?: boolean
}

/** The demo's clock: 8:15 AM today. */
export const NOW_MINUTES = 8 * 60 + 15
export const NOW_LABEL = '8:15'

export const AREAS: DemoArea[] = [
  { id: 'kothrud', name: 'Kothrud', mr: 'कोथरूड', city: 'Pune' },
  { id: 'karve-nagar', name: 'Karve Nagar', mr: 'कर्वेनगर', city: 'Pune', aliases: ['karvenagar'] },
  { id: 'erandwane', name: 'Erandwane', mr: 'एरंडवणे', city: 'Pune' },
  { id: 'warje', name: 'Warje', mr: 'वारजे', city: 'Pune' },
  { id: 'baner', name: 'Baner', mr: 'बाणेर', city: 'Pune' },
  { id: 'balewadi', name: 'Balewadi', mr: 'बालेवाडी', city: 'Pune' },
  { id: 'aundh', name: 'Aundh', mr: 'औंध', city: 'Pune' },
  { id: 'pashan', name: 'Pashan', mr: 'पाषाण', city: 'Pune' },
  { id: 'shivajinagar', name: 'Shivajinagar', mr: 'शिवाजीनगर', city: 'Pune' },
  { id: 'deccan', name: 'Deccan', mr: 'डेक्कन', city: 'Pune' },
  { id: 'hadapsar', name: 'Hadapsar', mr: 'हडपसर', city: 'Pune' },
  { id: 'magarpatta', name: 'Magarpatta', mr: 'मगरपट्टा', city: 'Pune' },
  { id: 'kharadi', name: 'Kharadi', mr: 'खराडी', city: 'Pune' },
  { id: 'viman-nagar', name: 'Viman Nagar', mr: 'विमाननगर', city: 'Pune', aliases: ['vimannagar'] },
  { id: 'yerawada', name: 'Yerawada', mr: 'येरवडा', city: 'Pune', aliases: ['yerwada'] },
  { id: 'katraj', name: 'Katraj', mr: 'कात्रज', city: 'Pune' },
  { id: 'dhankawadi', name: 'Dhankawadi', mr: 'धनकवडी', city: 'Pune' },
  { id: 'sinhagad-road', name: 'Sinhagad Road', mr: 'सिंहगड रोड', city: 'Pune' },
  { id: 'wakad', name: 'Wakad', mr: 'वाकड', city: 'Pimpri-Chinchwad' },
  { id: 'hinjewadi', name: 'Hinjewadi', mr: 'हिंजवडी', city: 'Pimpri-Chinchwad', aliases: ['hinjawadi'] },
  { id: 'pimple-saudagar', name: 'Pimple Saudagar', mr: 'पिंपळे सौदागर', city: 'Pimpri-Chinchwad' },
  { id: 'pimpri', name: 'Pimpri', mr: 'पिंपरी', city: 'Pimpri-Chinchwad' },
  { id: 'chinchwad', name: 'Chinchwad', mr: 'चिंचवड', city: 'Pimpri-Chinchwad' },
  { id: 'akurdi', name: 'Akurdi', mr: 'आकुर्डी', city: 'Pimpri-Chinchwad' },
  { id: 'nigdi', name: 'Nigdi', mr: 'निगडी', city: 'Pimpri-Chinchwad' },
  { id: 'bhosari', name: 'Bhosari', mr: 'भोसरी', city: 'Pimpri-Chinchwad' },
]

export const CUTS: DemoCut[] = [
  {
    id: 'kothrud-line',
    day: 'today',
    start: '10:00',
    end: '15:00',
    areas: ['kothrud', 'karve-nagar', 'erandwane'],
    title: 'Maintenance on a 22 kV line serving Kothrud and Karve Nagar',
    source: 'Free Press Journal',
  },
  {
    id: 'aundh-feeder',
    day: 'today',
    start: '09:00',
    end: '12:00',
    areas: ['aundh', 'pashan'],
    title: 'Tree trimming along the Aundh feeder',
    source: 'Punekar News',
  },
  {
    id: 'hadapsar-substation',
    day: 'today',
    start: '07:00',
    end: '09:30',
    areas: ['hadapsar', 'magarpatta'],
    title: 'Substation work in Hadapsar',
    source: 'Free Press Journal',
  },
  {
    id: 'pcmc-evening',
    day: 'today',
    start: '18:00',
    end: '20:00',
    areas: ['pimpri', 'akurdi', 'nigdi'],
    title: 'Cable work in Pimpri, Akurdi and Nigdi',
    source: 'Punekar News',
  },
  {
    id: 'wakad-morning',
    day: 'tomorrow',
    start: '09:00',
    end: '13:00',
    areas: ['wakad', 'hinjewadi'],
    title: 'Transformer upgrade near Wakad',
    source: 'Punekar News',
  },
  {
    id: 'baner-afternoon',
    day: 'tomorrow',
    start: '14:00',
    end: '17:00',
    areas: ['baner', 'balewadi'],
    title: 'Pre-winter maintenance in Baner and Balewadi',
    source: 'Free Press Journal',
  },
  {
    id: 'viman-nagar-marathi',
    day: 'tomorrow',
    start: '08:00',
    end: '12:00',
    areas: ['viman-nagar', 'kharadi'],
    title: 'विमाननगर, खराडी भागात सकाळी ८ ते १२ वीजपुरवठा बंद',
    source: 'Free Press Journal',
    marathi: true,
  },
  {
    id: 'katraj-midday',
    day: 'tomorrow',
    start: '10:00',
    end: '14:00',
    areas: ['katraj', 'dhankawadi'],
    title: 'Line shifting for road work in Katraj',
    source: 'Punekar News',
  },
]

export const areaById = (id: string) => AREAS.find((a) => a.id === id)

export const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** "9 AM", "2:30 PM". */
export function clock(minutes: number) {
  const m = ((minutes % 1440) + 1440) % 1440
  const h = Math.floor(m / 60)
  const mm = m % 60
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}${mm ? `:${String(mm).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`
}

export function duration(cut: DemoCut) {
  const mins = minutesOf(cut.end) - minutesOf(cut.start)
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return [h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ')
}

export type CutState = 'upcoming' | 'on' | 'over'

export function stateOf(cut: DemoCut, now = NOW_MINUTES): CutState {
  if (cut.day === 'tomorrow') return 'upcoming'
  if (now < minutesOf(cut.start)) return 'upcoming'
  return now < minutesOf(cut.end) ? 'on' : 'over'
}

/** Minutes from the start of today; tomorrow's cuts count from 24:00. Null once it is too late. */
export function reminderAt(cut: DemoCut, lead: number, now = NOW_MINUTES) {
  const at = minutesOf(cut.start) + (cut.day === 'tomorrow' ? 1440 : 0) - lead
  return at > now ? at : null
}

const fold = (s: string) => s.toLowerCase().replace(/[\s-]+/g, '')

/** Areas whose English or Marathi name, or an alias, contains the query. Prefix matches first. */
export function searchAreas(query: string): DemoArea[] {
  const q = fold(query.trim())
  if (!q) return AREAS
  const score = (a: DemoArea) => {
    const names = [a.name, a.mr, ...(a.aliases ?? [])].map(fold)
    if (names.some((n) => n.startsWith(q))) return 2
    if (names.some((n) => n.includes(q))) return 1
    return 0
  }
  return AREAS.map((a) => [a, score(a)] as const)
    .filter(([, s]) => s > 0)
    .sort((x, y) => y[1] - x[1])
    .map(([a]) => a)
}
