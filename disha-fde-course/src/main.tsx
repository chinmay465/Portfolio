import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import '@fontsource-variable/anek-latin/standard.css'
import '@fontsource-variable/anek-devanagari/wght.css'
import './index.css'
import { router } from './router.tsx'

// A page chunk that vanished in a redeploy: reload once to get the new build.
window.addEventListener('vite:preloadError', () => {
  if (!sessionStorage.getItem('disha:reloaded')) {
    sessionStorage.setItem('disha:reloaded', '1')
    window.location.reload()
  }
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
