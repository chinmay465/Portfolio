/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { PUBLIC_SHELL, precacheUrls, renderServiceWorker } from './src/lib/precache.ts'

/** Writes dist/sw.js from src/sw.js, with this build's files as the precache list. */
function serviceWorker(): Plugin {
  return {
    name: 'ank-service-worker',
    apply: 'build',
    // After Vite's own build plugins, so index.html is already in the bundle.
    enforce: 'post',
    generateBundle(_, bundle) {
      const template = readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8')
      const publicContents = PUBLIC_SHELL.map((f) => readFileSync(new URL(`./public/${f}`, import.meta.url)))
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: renderServiceWorker(template, precacheUrls(Object.keys(bundle)), publicContents),
      })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), serviceWorker()],
  test: { environment: 'node' },
})
