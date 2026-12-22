// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { journey } from '../data/profile'
import { scrollIntoView, stubBrowser } from '../test/dom'
import Journey from './Journey'

stubBrowser()

const AUTOPLAY_MS = 6500
const year = (i: number) => screen.getByRole('button', { name: new RegExp(`^${journey[i].year}`) })
const counter = () => document.querySelector('.jcount') as HTMLElement
const track = () => screen.getByRole('region', { name: 'Career, one year per card' })
const activeIndex = () => journey.findIndex((_, i) => year(i).getAttribute('aria-current') === 'step')

beforeEach(() => {
  vi.useFakeTimers()
  // jsdom has no layout or element scrolling; the component only needs these to exist.
  Element.prototype.scrollTo = vi.fn() as unknown as typeof Element.prototype.scrollTo
  render(<Journey reduced={false} />)
  scrollIntoView(document.getElementById('journey') as HTMLElement) // on screen, so autoplay runs
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('Journey autoplay', () => {
  it('plays on to the next year while on screen', () => {
    expect(activeIndex()).toBe(0)
    act(() => void vi.advanceTimersByTime(AUTOPLAY_MS))
    expect(activeIndex()).toBe(1)
  })

  it('a keyboard click on a year keeps it selected after 7 s', () => {
    // A keyboard Enter or Space fires a click with no pointer events, the path that used to keep autoplay running.
    fireEvent.click(year(2))
    expect(activeIndex()).toBe(2)
    act(() => void vi.advanceTimersByTime(7000))
    expect(activeIndex()).toBe(2)
    expect(counter().textContent).toBe(`3 / ${journey.length}`)
  })

  it('focus entering the carousel stops autoplay', () => {
    act(() => track().focus())
    act(() => void vi.advanceTimersByTime(AUTOPLAY_MS * 2))
    expect(activeIndex()).toBe(0)
  })

  it('the live counter is silent while autoplay runs, and speaks once the reader takes over', () => {
    expect(counter().getAttribute('aria-live')).toBe('off')
    act(() => void vi.advanceTimersByTime(AUTOPLAY_MS))
    expect(counter().textContent).toBe(`2 / ${journey.length}`)
    expect(counter().getAttribute('aria-live')).toBe('off')

    fireEvent.click(year(3))
    expect(counter().getAttribute('aria-live')).toBe('polite')
    expect(counter().textContent).toBe(`4 / ${journey.length}`)
  })
})
