// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resetLocalData } from '../lib/storage.ts'
import { ErrorBoundary } from './ErrorBoundary.tsx'

function Boom(): never {
  throw new Error('boom')
}

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('ErrorBoundary', () => {
  it('renders its children when nothing throws', () => {
    render(
      <ErrorBoundary>
        <p>fine</p>
      </ErrorBoundary>,
    )
    expect(screen.getByText('fine')).toBeTruthy()
  })

  it('shows a recovery screen instead of a white page, and resetting clears only Ekatra data', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    localStorage.setItem('ekatra:signals', '{}')
    localStorage.setItem('ekatra:library', '{}')
    localStorage.setItem('other:key', 'keep')
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    )
    expect(screen.getByRole('alert')).toBeTruthy()
    // jsdom can't reload; the button's own work is resetLocalData() then reload.
    const reload = vi.fn()
    vi.stubGlobal('location', { ...window.location, reload })
    fireEvent.click(screen.getByRole('button', { name: 'Reset local data' }))
    expect(localStorage.getItem('ekatra:signals')).toBeNull()
    expect(localStorage.getItem('ekatra:library')).toBeNull()
    expect(localStorage.getItem('other:key')).toBe('keep')
    expect(reload).toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('resetLocalData tolerates blocked storage', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(() => resetLocalData()).not.toThrow()
  })
})
