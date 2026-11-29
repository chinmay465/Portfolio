/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react()],
  // e2e/ holds the Playwright specs; `npm run test:e2e` runs those.
  test: { environment: 'node', exclude: ['e2e/**', 'node_modules/**'] },
})
