import { isCityId } from './catalogue.ts'
import type { CityId } from './catalogue.ts'

/** Cities to save, from MIRROR_CITIES (comma-separated Ank city ids). Pune and Mumbai by default. */
export function readCities(value: string | undefined): CityId[] {
  const ids = (value ?? 'pune,mumbai').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
  const valid = [...new Set(ids.filter(isCityId))]
  return valid.length ? valid.slice(0, 6) : ['pune']
}

export function readKeepDays(value: string | undefined): number {
  const n = Number(value ?? 7)
  return Number.isInteger(n) && n >= 1 && n <= 60 ? n : 7
}
