import { describe, expect, it } from 'vitest'
import { PROVIDERS } from './providers.ts'

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16)
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

describe('service colours', () => {
  it.each(PROVIDERS.map((p) => [p.name, p] as const))('%s button text is readable (4.5:1)', (_name, p) => {
    expect(contrast(p.ink, p.color)).toBeGreaterThanOrEqual(4.5)
  })
})
