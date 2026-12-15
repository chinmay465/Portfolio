import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import '@fontsource-variable/unbounded'
import '@fontsource-variable/anek-latin/standard.css'
import '@fontsource-variable/anek-devanagari/wght.css'
import './index.css'
import { router } from './router'
import { startVisitorTracking } from './lib/visitor'
import { recoverFromPreloadError } from './lib/preloadRecovery'

// A page chunk that vanished in a redeploy: reload once instead of showing the error page.
window.addEventListener('vite:preloadError', (event) =>
  recoverFromPreloadError(event, () => {
    // The URL only changes once the page loads, so reload straight to the page that was asked for.
    const target = router.state.navigation.location
    if (target) window.location.assign(router.createHref(target))
    else window.location.reload()
  }),
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)

// Once per page load, outside React, so route changes never send another visit.
startVisitorTracking()
