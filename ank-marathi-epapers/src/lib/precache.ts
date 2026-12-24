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

/**
 * A cache name that changes whenever any precached file does. Bundled assets carry a content
 * hash in their URL; the `public/` files don't, so their contents are hashed in as well.
 */
export function cacheName(urls: string[], publicContents: Uint8Array[]): string {
  // FNV-1a, 32-bit
  let h = 0x811c9dc5
  const add = (n: number) => {
    h ^= n
    h = Math.imul(h, 0x01000193)
  }
  for (const ch of urls.join('\n')) add(ch.codePointAt(0)!)
  for (const bytes of publicContents) {
    // The length keeps bytes that move from one file to the next from hashing the same.
    add(bytes.length)
    for (const byte of bytes) add(byte)
  }
  return `ank-shell-${(h >>> 0).toString(36)}`
}

/** Fills the `__PRECACHE__` and `__CACHE__` placeholders in the service worker template. */
export function renderServiceWorker(
  template: string,
  urls: string[],
  publicContents: Uint8Array[],
): string {
  if (!template.includes('__PRECACHE__') || !template.includes('__CACHE__')) {
    throw new Error('service worker template is missing its __PRECACHE__ / __CACHE__ placeholders')
  }
  return template
    .replace('__PRECACHE__', JSON.stringify(urls))
    .replace('__CACHE__', JSON.stringify(cacheName(urls, publicContents)))
}
