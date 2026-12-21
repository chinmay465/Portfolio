import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { capstones } from '../content/capstones.ts'
import { docs } from '../content/docs.ts'
import { modules } from '../content/modules.ts'
import { routes } from '../router.tsx'

const paths = [
  '/',
  '/role',
  '/roadmap',
  '/modules',
  '/projects',
  '/resources',
  '/interview',
  '/career',
  '/companies',
  '/docs',
  '/progress',
  ...modules.map((m) => `/modules/${m.id}`),
  ...capstones.map((c) => `/projects/${c.id}`),
  ...docs.map((d) => `/docs/${d.id}`),
]

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('# Doc\n\nHello from the doc.\n\n| a | b |\n|---|---|\n| 1 | 2 |\n', { status: 200 })),
  )
  window.scrollTo = () => {}
})

describe('every page renders', () => {
  it.each(paths)('%s', async (path) => {
    const router = createMemoryRouter(routes, { initialEntries: [path] })
    render(<RouterProvider router={router} />)
    const heading = await screen.findByRole('heading', { level: 1 }, { timeout: 4000 })
    expect(heading.textContent).not.toMatch(/not found|went wrong/i)
  })

  it('shows a 404 for unknown pages and unknown ids', async () => {
    for (const path of ['/nope', '/modules/nope', '/projects/nope', '/docs/nope']) {
      const router = createMemoryRouter(routes, { initialEntries: [path] })
      const { unmount } = render(<RouterProvider router={router} />)
      expect((await screen.findByRole('heading', { level: 1 }, { timeout: 4000 })).textContent).toMatch(/isn't here/)
      unmount()
    }
  })
})
