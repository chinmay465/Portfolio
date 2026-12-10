/**
 * Which papers the reader fetches, and why the rest stay as links.
 *
 * The reader is private, for one person. A paper is fetched (when its edition is
 * opened) only when its epaper is readable without signing in or paying, its
 * robots.txt and terms allow it, and it answers ordinary requests. Everything
 * else opens on the publisher's own site, exactly like the public Ank hub.
 * Checked December 2026.
 */
export type CityId = 'pune' | 'mumbai' | 'thane' | 'nashik' | 'nagpur' | 'kolhapur' | 'sambhajinagar'
  | 'ahilyanagar' | 'solapur' | 'satara' | 'sangli' | 'ratnagiri' | 'sindhudurg' | 'jalgaon'
  | 'akola' | 'nanded' | 'dhule' | 'belagavi'

export const CITY_NAMES: Record<CityId, { mr: string; en: string }> = {
  pune: { mr: 'पुणे', en: 'Pune' },
  mumbai: { mr: 'मुंबई', en: 'Mumbai' },
  thane: { mr: 'ठाणे', en: 'Thane' },
  nashik: { mr: 'नाशिक', en: 'Nashik' },
  nagpur: { mr: 'नागपूर', en: 'Nagpur' },
  kolhapur: { mr: 'कोल्हापूर', en: 'Kolhapur' },
  sambhajinagar: { mr: 'छत्रपती संभाजीनगर', en: 'Chh. Sambhajinagar' },
  ahilyanagar: { mr: 'अहिल्यानगर', en: 'Ahilyanagar' },
  solapur: { mr: 'सोलापूर', en: 'Solapur' },
  satara: { mr: 'सातारा', en: 'Satara' },
  sangli: { mr: 'सांगली', en: 'Sangli' },
  ratnagiri: { mr: 'रत्नागिरी', en: 'Ratnagiri' },
  sindhudurg: { mr: 'सिंधुदुर्ग', en: 'Sindhudurg' },
  jalgaon: { mr: 'जळगाव', en: 'Jalgaon' },
  akola: { mr: 'अकोला', en: 'Akola' },
  nanded: { mr: 'नांदेड', en: 'Nanded' },
  dhule: { mr: 'धुळे', en: 'Dhule' },
  belagavi: { mr: 'बेळगाव', en: 'Belagavi' },
}

export interface PaperInfo {
  id: string
  name: { mr: string; en: string }
  /** Publisher's epaper home, opened for link-only papers. */
  url: string
  hue: number
  mode: 'mirror' | 'link'
  /** Why a link-only paper isn't fetched (shown in the reader). */
  reason?: string
}

export const PAPERS: PaperInfo[] = [
  { id: 'sakal', name: { mr: 'सकाळ', en: 'Sakal' }, url: 'https://epaper.esakal.com/', hue: 18, mode: 'mirror' },
  {
    id: 'lokmat', name: { mr: 'लोकमत', en: 'Lokmat' }, url: 'https://epaper.lokmat.com/', hue: 352, mode: 'link',
    reason: 'The site turns away automated requests, so it opens on Lokmat.',
  },
  {
    id: 'maharashtra-times', name: { mr: 'महाराष्ट्र टाइम्स', en: 'Maharashtra Times' }, url: 'https://epaper.maharashtratimes.com/', hue: 222, mode: 'link',
    reason: 'The Times epaper site turns away automated requests, so it opens on the publisher’s site.',
  },
  {
    id: 'loksatta', name: { mr: 'लोकसत्ता', en: 'Loksatta' }, url: 'https://epaper.loksatta.com/', hue: 200, mode: 'link',
    reason: 'The site turns away automated requests, so it opens on Loksatta.',
  },
  {
    id: 'punya-nagari', name: { mr: 'पुण्यनगरी', en: 'Punya Nagari' }, url: 'https://epaper.punyanagari.in/', hue: 280, mode: 'link',
    reason: 'Its terms don’t allow automated access or copies without permission.',
  },
  {
    id: 'tarun-bharat', name: { mr: 'तरुण भारत', en: 'Tarun Bharat' }, url: 'https://epaper.tarunbharat.com/', hue: 160, mode: 'link',
    reason: 'Full editions are sold per issue or by subscription.',
  },
  {
    id: 'pudhari', name: { mr: 'पुढारी', en: 'Pudhari' }, url: 'https://epaper.pudhari.news/', hue: 30, mode: 'link',
    reason: 'Reading needs a sign-in.',
  },
]

/** Sakal's own name for each city's edition, as in its reader URLs. */
export const SAKAL_LOCATIONS: Partial<Record<CityId, string>> = {
  pune: 'Pune', mumbai: 'Mumbai', kolhapur: 'Kolhapur', nashik: 'Nashik', nagpur: 'Nagpur',
  solapur: 'Solapur', satara: 'Satara', sangli: 'Sangli', ahilyanagar: 'Nagar',
  sambhajinagar: 'Chh_Sambhajinagar', jalgaon: 'Jalgaon', akola: 'Akola', nanded: 'Nanded',
  dhule: 'Dhule', ratnagiri: 'Ratnagiri', sindhudurg: 'Sindhudurg', belagavi: 'Belgaum',
}

export function isCityId(value: string): value is CityId {
  return value in CITY_NAMES
}
