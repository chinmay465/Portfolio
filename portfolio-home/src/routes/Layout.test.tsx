// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { stubBrowser } from '../test/dom'
import Layout from './Layout'

stubBrowser()

/** A phone-width media query the test can widen. */
let phone: EventTarget & { matches: boolean }

beforeEach(() => {
  phone = Object.assign(new EventTarget(), { matches: true })
  const none = { matches: false, addEventListener() {}, removeEventListener() {} }
  vi.stubGlobal('matchMedia', (query: string) => (query === '(max-width: 700px)' ? phone : none))
  vi.stubGlobal('fetch', () => new Promise(() => {}))
  vi.stubGlobal('scrollTo', () => {})
})

function openMenu() {
  const router = createMemoryRouter(
    [{ path: '/', Component: Layout, children: [{ index: true, element: null }, { path: 'about', element: null }] }],
    { initialEntries: ['/about', '/'], initialIndex: 1 },
  )
  render(<RouterProvider router={router} />)
  fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
  return router
}

function expectClosed() {
  expect(screen.getByRole('button', { name: 'Open menu' }).getAttribute('aria-expanded')).toBe('false')
  expect(document.getElementById('mobile-menu')!.hidden).toBe(true)
  expect(document.body.classList.contains('menu-open')).toBe(false)
  expect(document.querySelector('main')!.hasAttribute('inert')).toBe(false)
  expect(document.querySelector('footer')!.hasAttribute('inert')).toBe(false)
}

describe('phone menu', () => {
  it('locks scrolling and makes the page behind it inert while open', () => {
    openMenu()
    expect(document.body.classList.contains('menu-open')).toBe(true)
    expect(document.querySelector('main')!.hasAttribute('inert')).toBe(true)
    expect(document.querySelector('footer')!.hasAttribute('inert')).toBe(true)
  })

  it('closes on Back', async () => {
    const router = openMenu()
    await act(() => router.navigate(-1))
    expect(router.state.location.pathname).toBe('/about')
    expectClosed()
  })

  it('closes on a navigation from outside the menu', async () => {
    const router = openMenu()
    await act(() => router.navigate('/about'))
    expectClosed()
  })

  it('closes once the screen is wider than a phone', () => {
    openMenu()
    act(() => {
      phone.matches = false
      phone.dispatchEvent(new Event('change'))
    })
    expectClosed()
  })
})
