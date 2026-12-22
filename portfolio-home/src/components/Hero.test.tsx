// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { heroSkills } from '../data/profile'
import { stubBrowser } from '../test/dom'
import Hero from './Hero'

stubBrowser()

const CYCLE = 4200
const chips = () => screen.getAllByRole('button', { pressed: undefined }).filter((b) => b.closest('.skill-dock'))
const pressed = () => chips().map((b) => b.getAttribute('aria-pressed'))
const current = () => pressed().indexOf('true')
const live = () => document.querySelector('[aria-live]') as HTMLElement

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null) // jsdom has no canvas
  render(
    <MemoryRouter>
      <Hero />
    </MemoryRouter>,
  )
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Hero skills board', () => {
  it('advances on its own every cycle', () => {
    expect(current()).toBe(0)
    act(() => void vi.advanceTimersByTime(CYCLE))
    expect(current()).toBe(1)
  })

  it('stops while focus is inside the dock, and resumes when focus leaves', () => {
    act(() => chips()[2].focus())
    expect(current()).toBe(2)
    act(() => void vi.advanceTimersByTime(CYCLE * 3))
    expect(current()).toBe(2)

    // moving between chips keeps it paused
    act(() => chips()[3].focus())
    act(() => void vi.advanceTimersByTime(CYCLE * 2))
    expect(current()).toBe(3)

    act(() => chips()[3].blur())
    act(() => void vi.advanceTimersByTime(CYCLE))
    expect(current()).toBe(4 % heroSkills.length)
  })

  it('announces only what the user chose, never the automatic cycle', () => {
    expect(live().textContent).toBe('')
    act(() => void vi.advanceTimersByTime(CYCLE * 2))
    expect(live().textContent).toBe('')

    fireEvent.click(chips()[1])
    expect(live().textContent).toBe(heroSkills[1].detail)
  })
})
