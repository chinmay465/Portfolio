// Build-time helpers for the service worker (see src/sw.js and vite.config.ts).
// Kept free of DOM and Node APIs so both the app and the Vite config can type-check it.

/** Files in `public/` that the shell needs but that never pass through the bundle. */
export const PUBLIC_SHELL = ['icon.svg', 'manifest.webmanifest']

/**
 * The URLs the service worker caches on install, relative to its scope.
 * Every modern browser reads woff2, so the woff fallbacks Fontsource ships are skipped,
 * as are source maps.
 */
export function precacheUrls(bundleFiles: string[]): string[] {
  const files = [...bundleFiles, ...PUBLIC_SHELL].filter(
    (f) => !f.endsWith('.map') && !f.endsWith('.woff') && f !== 'sw.js',
  )
  return ['./', ...[...new Set(files)].sort().map((f) => `./${f}`)]
}

/** A cache name that changes whenever any precached file does (asset names are content-hashed). */
export function cacheName(urls: string[]): string {
  // FNV-1a, 32-bit
  let h = 0x811c9dc5
  for (const ch of urls.join('\n')) {
    h ^= ch.codePointAt(0)!
    h = Math.imul(h, 0x01000193)
  }
  return `ank-shell-${(h >>> 0).toString(36)}`
}

/** Fills the `__PRECACHE__` and `__CACHE__` placeholders in the service worker template. */
export function renderServiceWorker(template: string, urls: string[]): string {
  if (!template.includes('__PRECACHE__') || !template.includes('__CACHE__')) {
    throw new Error('service worker template is missing its __PRECACHE__ / __CACHE__ placeholders')
  }
  return template
    .replace('__PRECACHE__', JSON.stringify(urls))
    .replace('__CACHE__', JSON.stringify(cacheName(urls)))
}
