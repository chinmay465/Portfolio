// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { recoverFromPreloadError } from './preloadRecovery'

describe('recoverFromPreloadError', () => {
  beforeEach(() => sessionStorage.clear())

  it('reloads once and swallows the error', () => {
    const reload = vi.fn()
    const event = new Event('vite:preloadError', { cancelable: true })
    recoverFromPreloadError(event, reload)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(event.defaultPrevented).toBe(true)
  })

  it('does not reload again straight after, so a real fault is shown', () => {
    const reload = vi.fn()
    recoverFromPreloadError(new Event('vite:preloadError', { cancelable: true }), reload)
    const second = new Event('vite:preloadError', { cancelable: true })
    recoverFromPreloadError(second, reload)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(second.defaultPrevented).toBe(false)
  })
})
