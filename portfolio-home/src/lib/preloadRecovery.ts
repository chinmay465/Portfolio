const KEY = 'preload-reload-at'
/** A second failure inside this window is a real fault, not a stale deploy, so it is shown. */
const WINDOW_MS = 60_000

/**
 * After a deploy the old hashed chunks are gone and the host's rewrite answers with
 * index.html, so a lazy import fails. Reload once to pick up the new build; if it
 * fails again within a minute, let the error page show instead of looping.
 */
export function recoverFromPreloadError(event: Event, reload: () => void = () => window.location.reload()) {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0)
    if (Date.now() - last < WINDOW_MS) return
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    return // no sessionStorage: cannot guard against a loop, so do not reload
  }
  event.preventDefault()
  reload()
}
