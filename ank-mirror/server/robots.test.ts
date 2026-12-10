import { describe, expect, it } from 'vitest'
import { Robots } from './robots.ts'

describe('Robots', () => {
  it('allows everything for an empty Disallow', () => {
    expect(Robots.parse('User-Agent: *\nDisallow:', 'AnkPersonalReader').isAllowed('/t/503')).toBe(true)
  })
  it('honours the longest matching rule and wildcards', () => {
    const r = Robots.parse('User-agent: *\nDisallow: /smartepaper/\nAllow: /smartepaper/ui/home.aspx\nDisallow: /*.pdf$', 'AnkPersonalReader')
    expect(r.isAllowed('/smartepaper/ui/home.aspx?q=Pune/Main/2026-12-10')).toBe(true)
    expect(r.isAllowed('/smartepaper/api/pages')).toBe(false)
    expect(r.isAllowed('/files/a.pdf')).toBe(false)
  })
  it('uses a group naming the agent over the * group', () => {
    const r = Robots.parse('User-agent: *\nAllow: /\n\nUser-agent: AnkPersonalReader\nDisallow: /', 'AnkPersonalReader')
    expect(r.isAllowed('/')).toBe(false)
  })
  it('denyAll blocks', () => expect(Robots.denyAll().isAllowed('/')).toBe(false))
})
