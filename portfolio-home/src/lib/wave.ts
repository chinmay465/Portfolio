// A drawn waveform for Nivant's card sketch and illustration: no audio involved.

/** The voice: a few syllable-like swells, between -1 and 1. */
const voice = (u: number, t: number) => Math.sin(u * 46 - t * 5) * (0.2 + 0.8 * Math.sin(u * 9 - t) ** 2)

/** Hiss and rumble, between -1 and 1. The same inputs always give the same noise. */
const noise = (u: number, t: number) =>
  (Math.sin(u * 311 - t * 13) + Math.sin(u * 557 + t * 17) + Math.sin(u * 173 - t * 7)) / 3

/**
 * SVG path for the wave across `width`, centred on `height / 2`.
 * `noiseAt` says how much noise is left at a point from 0 (left) to 1 (right).
 */
export function wavePath(width: number, height: number, t: number, noiseAt: (u: number) => number) {
  const mid = height / 2
  let d = ''
  for (let x = 0; x <= width; x += 2) {
    const u = x / width
    const y = mid + voice(u, t) * mid * 0.4 + noise(u, t) * mid * 0.55 * noiseAt(u)
    d += `${x ? 'L' : 'M'}${x} ${y.toFixed(1)}`
  }
  return d
}
