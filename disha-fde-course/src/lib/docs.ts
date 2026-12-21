import { docs } from '../content/docs.ts'
import type { Doc } from '../content/types.ts'
import { byId } from './content.ts'

export const docById = byId(docs)

export function docUrl(doc: Doc): string {
  return `${import.meta.env.BASE_URL}docs/${doc.file}`
}
