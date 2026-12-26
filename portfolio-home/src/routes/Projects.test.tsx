// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { projects, type ProjectId } from '../data/projects'
import { stubBrowser } from '../test/dom'
import Projects from './Projects'

stubBrowser()

const names = (ids: ProjectId[]) => ids.map((id) => projects.find((p) => p.id === id)!.name)

async function open(url: string) {
  const router = createMemoryRouter([{ path: '/projects', Component: Projects }], { initialEntries: [url] })
  render(<RouterProvider router={router} />)
  await screen.findByRole('group', { name: 'Filter projects' })
  return router
}

const cards = () =>
  [...document.querySelectorAll('article.pcx')].map((card) => within(card as HTMLElement).getByRole('heading').textContent)

const selected = () => screen.getByRole('button', { pressed: true }).firstChild?.textContent

describe('/projects filter', () => {
  it('shows every app by default', async () => {
    await open('/projects')
    expect(cards()).toEqual(projects.map((p) => p.name))
    expect(selected()).toBe('All')
  })

  it('?type=web shows only the web apps, the private one included', async () => {
    await open('/projects?type=web')
    expect(cards()).toEqual(names(['rail', 'bachat', 'ekatra', 'disha', 'ank', 'nirnay', 'gad', 'shodh', 'setu']))
    expect(selected()).toBe('Web')
    expect(screen.getByRole('region', { name: 'Web apps' })).toBeTruthy()
  })

  it('?type=android shows only the Android apps', async () => {
    await open('/projects?type=android')
    expect(cards()).toEqual(names(['bachat', 'kavach', 'swar', 'rakshak']))
    expect(selected()).toBe('Android')
  })

  it('falls back to every app for an unknown type', async () => {
    await open('/projects?type=desktop')
    expect(cards()).toHaveLength(projects.length)
    expect(selected()).toBe('All')
  })

  it('counts each filter on its button', async () => {
    await open('/projects')
    const count = (label: string) => screen.getByRole('button', { name: new RegExp(`^${label}`) }).querySelector('span')?.textContent
    expect(count('All')).toBe(String(projects.length))
    expect(count('Web')).toBe('9')
    expect(count('Android')).toBe('4')
  })

  it('says which code is private and how many apps share the repository', async () => {
    await open('/projects')
    const coded = projects.filter((p) => p.code).length
    expect(document.body.textContent).toContain(`${coded} of them share`)
    expect(document.body.textContent).toContain('the code for Swar, Rakshak and Disha is private')
  })

  it('updates the URL and the cards when a filter is pressed', async () => {
    const router = await open('/projects')
    fireEvent.click(screen.getByRole('button', { name: /^Android/ }))
    expect(router.state.location.search).toBe('?type=android')
    expect(cards()).toEqual(names(['bachat', 'kavach', 'swar', 'rakshak']))
    fireEvent.click(screen.getByRole('button', { name: /^All/ }))
    expect(router.state.location.search).toBe('')
    expect(cards()).toHaveLength(projects.length)
  })
})
