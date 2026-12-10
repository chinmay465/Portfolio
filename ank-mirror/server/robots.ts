/**
 * A small robots.txt reader: groups by User-agent, longest matching Allow/Disallow
 * wins (as Google and RFC 9309 do), `*` and `$` supported.
 */
interface Rule { allow: boolean; pattern: string }

export class Robots {
  private rules: Rule[]
  readonly blockAll: boolean
  private constructor(rules: Rule[], blockAll: boolean) {
    this.rules = rules
    this.blockAll = blockAll
  }

  static allowAll() { return new Robots([], false) }
  static denyAll() { return new Robots([], true) }

  /** Parses robots.txt text for one user agent token (matched case-insensitively). */
  static parse(text: string, agent: string): Robots {
    const groups: { agents: string[]; rules: Rule[] }[] = []
    let current: { agents: string[]; rules: Rule[] } | null = null
    let lastWasAgent = false
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.replace(/#.*/, '').trim()
      const m = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line)
      if (!m) continue
      const key = m[1].toLowerCase()
      const value = m[2].trim()
      if (key === 'user-agent') {
        if (!current || !lastWasAgent) {
          current = { agents: [], rules: [] }
          groups.push(current)
        }
        current.agents.push(value.toLowerCase())
        lastWasAgent = true
      } else {
        lastWasAgent = false
        if (!current) continue
        if (key === 'allow' || key === 'disallow') {
          // An empty Disallow means "nothing is disallowed".
          if (value) current.rules.push({ allow: key === 'allow', pattern: value })
        }
      }
    }
    const token = agent.toLowerCase()
    const specific = groups.filter((g) => g.agents.some((a) => a !== '*' && token.includes(a)))
    const chosen = specific.length ? specific : groups.filter((g) => g.agents.includes('*'))
    return new Robots(chosen.flatMap((g) => g.rules), false)
  }

  isAllowed(pathAndQuery: string): boolean {
    if (this.blockAll) return false
    let best: Rule | null = null
    for (const rule of this.rules) {
      if (!matches(rule.pattern, pathAndQuery)) continue
      if (!best || rule.pattern.length > best.pattern.length || (rule.pattern.length === best.pattern.length && rule.allow)) best = rule
    }
    return best ? best.allow : true
  }
}

function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$')
  const body = anchored ? pattern.slice(0, -1) : pattern
  const re = body.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')
  return new RegExp(`^${re}${anchored ? '$' : ''}`).test(path)
}
