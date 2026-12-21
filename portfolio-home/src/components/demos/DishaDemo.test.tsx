// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { stubBrowser } from '../../test/dom'
import DishaDemo from './DishaDemo'

stubBrowser()

const demo = () => screen.getByRole('region', { name: /Disha, interactive demo/ })
const meter = () => screen.getByRole('progressbar', { name: 'Roadmap progress' })
const openLesson = () =>
  fireEvent.click(within(screen.getByRole('navigation', { name: 'Disha' })).getByRole('button', { name: 'Lesson' }))
const answer = (question: RegExp, option: string) =>
  fireEvent.click(within(screen.getByRole('group', { name: question })).getByRole('radio', { name: option }))

describe('Disha demo', () => {
  afterEach(() => vi.useRealTimers())

  it('starts on the roadmap with two of eight tasks done', () => {
    render(<DishaDemo reduced />)
    expect(within(demo()).getByRole('heading', { name: 'Your roadmap' })).toBeTruthy()
    expect(meter().getAttribute('aria-valuetext')).toBe('2 of 8 tasks done')
    expect(meter().getAttribute('aria-valuenow')).toBe('25')
  })

  it('moves the progress bar when a task is ticked or unticked', () => {
    render(<DishaDemo reduced />)
    const task = screen.getByRole('checkbox', { name: 'Coding practice: total a CSV of invoices per customer' })
    fireEvent.click(task)
    expect((task as HTMLInputElement).checked).toBe(true)
    expect(meter().getAttribute('aria-valuetext')).toBe('3 of 8 tasks done')
    expect(screen.getByText('3 of 8 tasks done · 38%')).toBeTruthy()
    fireEvent.click(task)
    expect(meter().getAttribute('aria-valuetext')).toBe('2 of 8 tasks done')
  })

  it('opens the lesson from its roadmap task and focuses its heading', () => {
    render(<DishaDemo reduced />)
    fireEvent.click(screen.getByRole('button', { name: 'Open lesson' }))
    const heading = screen.getByRole('heading', { name: 'Cosine similarity' })
    expect(document.activeElement).toBe(heading)
    const nav = screen.getByRole('navigation', { name: 'Disha' })
    expect(within(nav).getByRole('button', { name: 'Lesson' }).getAttribute('aria-current')).toBe('page')
  })

  it('shows the worked-out output when Run is pressed', () => {
    render(<DishaDemo reduced />)
    openLesson()
    expect(screen.queryByRole('region', { name: 'Output' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Run' }))
    const out = screen.getByRole('region', { name: 'Output' })
    expect(out.textContent).toContain('refund policy 0.984')
    expect(out.textContent).toContain('office hours 0.366')
    expect(screen.getByRole('button', { name: 'Run again' })).toBeTruthy()
  })

  it('shows a short start-up before the output when motion is allowed', () => {
    vi.useFakeTimers()
    render(<DishaDemo reduced={false} />)
    openLesson()
    fireEvent.click(screen.getByRole('button', { name: 'Run' }))
    expect(screen.getByRole('region', { name: 'Output' }).textContent).toBe('Starting Python…')
    act(() => vi.advanceTimersByTime(500))
    expect(screen.getByRole('region', { name: 'Output' }).textContent).toContain('late fees 0.894')
  })

  it('shows and hides the exercise solution', () => {
    render(<DishaDemo reduced />)
    openLesson()
    const toggle = screen.getByRole('button', { name: 'Show solution' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByLabelText('Solution')).toBeNull()
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByLabelText('Solution').textContent).toContain('def top_k(query, docs, k):')
    fireEvent.click(screen.getByRole('button', { name: 'Hide solution' }))
    expect(screen.queryByLabelText('Solution')).toBeNull()
  })

  it('scores the quiz and keeps the best score', () => {
    render(<DishaDemo reduced />)
    openLesson()
    const check = screen.getByRole('button', { name: 'Check answers' }) as HTMLButtonElement
    expect(check.disabled).toBe(true)
    answer(/same direction/, '1')
    answer(/\[1, 0\] and \[0, 1\]/, '1')
    answer(/long document/, 'The score divides by both vector lengths')
    fireEvent.click(check)
    expect(screen.getByRole('status').textContent).toBe('2 of 3 correct · best 2 of 3')
    expect(screen.getByText(/^Not quite\./)).toBeTruthy()
    answer(/\[1, 0\] and \[0, 1\]/, '0')
    fireEvent.click(check)
    expect(screen.getByRole('status').textContent).toBe('3 of 3 correct · best 3 of 3')
    answer(/same direction/, '-1')
    fireEvent.click(check)
    expect(screen.getByRole('status').textContent).toBe('2 of 3 correct · best 3 of 3')
  })

  it('ticks the roadmap task when the lesson is marked done, and keeps it across views', () => {
    render(<DishaDemo reduced />)
    openLesson()
    fireEvent.click(screen.getByRole('button', { name: 'Show solution' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mark lesson done' }))
    expect(screen.getByRole('button', { name: 'Lesson done' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Disha' })).getByRole('button', { name: 'Roadmap' }))
    expect((screen.getByRole('checkbox', { name: 'Lesson: Cosine similarity' }) as HTMLInputElement).checked).toBe(true)
    expect(meter().getAttribute('aria-valuetext')).toBe('3 of 8 tasks done')
    openLesson()
    // The solution stays open on return.
    expect(screen.getByRole('button', { name: 'Hide solution' })).toBeTruthy()
  })

  it('makes no network requests', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    render(<DishaDemo reduced />)
    openLesson()
    fireEvent.click(screen.getByRole('button', { name: 'Run' }))
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })
})
