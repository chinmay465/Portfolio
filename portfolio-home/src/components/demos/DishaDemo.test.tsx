// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { stubBrowser } from '../../test/dom'
import DishaDemo from './DishaDemo'
import { HOLD_MS, WORD_MS } from './dishaData'

stubBrowser()

const demo = () => screen.getByRole('region', { name: /Disha, interactive demo/ })
const play = () => fireEvent.click(screen.getByRole('button', { name: 'Play' }))
const startLesson = () => fireEvent.click(within(demo()).getAllByRole('button', { name: /^Play/ })[0])
const nowWord = () => demo().querySelector('.dd-cap .now')?.textContent?.trim()
const spoken = () => demo().querySelector('[aria-live="polite"]')?.textContent
const diagram = () => screen.getByRole('img', { name: /^Diagram/ }).getAttribute('aria-label')
const xp = () => Number(/(\d+) XP/.exec(demo().querySelector('.dd-xp')?.textContent ?? '')?.[1])
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Next scene' }))
const option = (name: RegExp) => {
  const group = screen.queryByRole('group', { name: 'Who actually runs get_order?' }) ?? screen.getByRole('group', { name: 'Your guess' })
  fireEvent.click(within(group).getByRole('button', { name }))
}
const stats = () => screen.getByRole('list', { name: 'Your progress' }).textContent
/** Moves the clock in small steps, letting React schedule each next timer as it goes. */
const wait = (ms: number) => {
  for (let t = 0; t < ms; t += 20) act(() => vi.advanceTimersByTime(Math.min(20, ms - t)))
}

describe('Disha demo', () => {
  afterEach(() => vi.useRealTimers())

  it('starts on Today with the next lesson, streak, XP and level', () => {
    render(<DishaDemo reduced />)
    expect(within(demo()).getByRole('heading', { name: 'Welcome back' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'How an agent uses a tool' })).toBeTruthy()
    expect(screen.getByText("30 XP to today's goal")).toBeTruthy()
    expect(stats()).toContain('4 day streak')
    expect(stats()).toContain('0/30 XP today')
    expect(stats()).toContain('Level 3')
    expect(stats()).toContain('41/96 lessons done')
    expect(screen.getByRole('progressbar', { name: 'Level 3 progress' }).getAttribute('aria-valuenow')).toBe('75')
  })

  it('opens the player from Play, focuses the lesson and starts playing', () => {
    render(<DishaDemo reduced />)
    startLesson()
    const heading = screen.getByRole('heading', { name: 'How an agent uses a tool' })
    expect(document.activeElement).toBe(heading)
    expect(screen.getByRole('region', { name: 'Lesson player' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy()
    expect(nowWord()).toBe('A')
    expect(spoken()).toBe('A customer asks where order 1042 is.')
    expect(diagram()).toBe('Diagram: Customer sends "Where is 1042?" to Model')
    expect(screen.getByText('Captions only in this demo')).toBeTruthy()
  })

  it('advances the caption word by word and moves the diagram on each line', () => {
    vi.useFakeTimers()
    render(<DishaDemo reduced={false} />)
    startLesson()
    wait(WORD_MS)
    expect(nowWord()).toBe('customer')
    wait(WORD_MS * 5)
    expect(nowWord()).toBe('is.')
    expect(spoken()).toBe('A customer asks where order 1042 is.')
    wait(WORD_MS + HOLD_MS)
    expect(nowWord()).toBe('The')
    expect(spoken()).toBe('The model cannot see your orders database.')
    expect(diagram()).toBe('Diagram: Model highlighted')
    // The rest of scene 1, then on into scene 2 with 2 XP for the scene.
    wait(10_000)
    expect(screen.getByRole('button', { name: /Scene 2 of 5/ }).getAttribute('aria-current')).toBe('step')
    expect(xp()).toBe(2)
  })

  it('goes faster at a higher speed', () => {
    vi.useFakeTimers()
    render(<DishaDemo reduced={false} />)
    startLesson()
    fireEvent.click(screen.getByRole('button', { name: 'Speed 1x' }))
    expect(screen.getByRole('button', { name: 'Speed 1.5x' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Speed 1.5x' }))
    wait(WORD_MS / 2)
    expect(nowWord()).toBe('customer')
  })

  it('stops on pause and goes on from the same word on play', () => {
    vi.useFakeTimers()
    render(<DishaDemo reduced={false} />)
    startLesson()
    wait(WORD_MS * 2)
    expect(nowWord()).toBe('asks')
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }))
    wait(10_000)
    expect(nowWord()).toBe('asks')
    play()
    wait(WORD_MS)
    expect(nowWord()).toBe('where')
  })

  it('pauses the video at a Your turn scene and moves focus to its question', () => {
    vi.useFakeTimers()
    render(<DishaDemo reduced={false} />)
    startLesson()
    wait(30_000)
    const question = screen.getByRole('heading', { name: 'Who actually runs get_order?' })
    expect(document.activeElement).toBe(question)
    expect(screen.getByText('Your turn')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Play' }) as HTMLButtonElement).disabled).toBe(true)
    expect(xp()).toBe(4)
    wait(30_000)
    expect(screen.getByRole('heading', { name: 'Who actually runs get_order?' })).toBeTruthy()
  })

  it('scores the check: a wrong pick, then the right one without the first-try bonus', () => {
    render(<DishaDemo reduced />)
    startLesson()
    next()
    next()
    expect(xp()).toBe(4)
    const cont = screen.getByRole('button', { name: 'Continue' }) as HTMLButtonElement
    expect(cont.disabled).toBe(true)
    option(/The model/)
    expect(screen.getByText('Not quite. Try again.')).toBeTruthy()
    expect(cont.disabled).toBe(true)
    option(/Your code/)
    expect(screen.getByText('Right.')).toBeTruthy()
    expect(cont.disabled).toBe(false)
    expect(xp()).toBe(4)
    fireEvent.click(cont)
    expect(xp()).toBe(6)
    expect(screen.getByRole('button', { name: /Scene 4 of 5/ }).getAttribute('aria-current')).toBe('step')
    // The video picks up again after Continue.
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy()
  })

  it('gives 5 XP for a check that is right first time', () => {
    render(<DishaDemo reduced />)
    startLesson()
    fireEvent.click(screen.getByRole('button', { name: /Scene 3 of 5/ }))
    option(/Your code/)
    expect(screen.getByText('Right first time. +5 XP')).toBeTruthy()
    expect(xp()).toBe(5)
  })

  it('asks for a guess before Run, then shows the worked-out output', () => {
    vi.useFakeTimers()
    render(<DishaDemo reduced={false} />)
    startLesson()
    fireEvent.click(screen.getByRole('button', { name: /Scene 5 of 5/ }))
    const run = screen.getByRole('button', { name: 'Run' }) as HTMLButtonElement
    expect(run.disabled).toBe(true)
    expect(screen.getByText('Pick a guess, then press Run.')).toBeTruthy()
    option(/run get_order 1042/)
    expect(run.disabled).toBe(false)
    fireEvent.click(run)
    expect(screen.getByRole('region', { name: 'Output' }).textContent).toBe('Running…')
    wait(700)
    expect(screen.getByRole('region', { name: 'Output' }).textContent).toBe('run get_order 1042')
    expect(screen.getByText('Right first time. +5 XP')).toBeTruthy()
    const guesses = screen.getByRole('group', { name: 'Your guess' })
    expect((within(guesses).getByRole('button', { name: /tool_use/ }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('says so when the guess was wrong', () => {
    render(<DishaDemo reduced />)
    startLesson()
    fireEvent.click(screen.getByRole('button', { name: /Scene 5 of 5/ }))
    option(/tool_use/)
    fireEvent.click(screen.getByRole('button', { name: 'Run' }))
    expect(screen.getByText('Not this time.')).toBeTruthy()
    expect(xp()).toBe(0)
  })

  it('finishes the lesson with 30 XP and adds it to Today', () => {
    render(<DishaDemo reduced />)
    startLesson()
    next()
    next()
    option(/Your code/)
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    next()
    option(/run get_order 1042/)
    fireEvent.click(screen.getByRole('button', { name: 'Run' }))
    fireEvent.click(screen.getByRole('button', { name: 'Finish lesson' }))

    const done = screen.getByRole('heading', { name: 'Lesson done' })
    expect(document.activeElement).toBe(done)
    expect(screen.getByText('+30 XP')).toBeTruthy()
    expect(screen.getByText('Level 4 reached')).toBeTruthy()
    expect(spoken()).toBe('Lesson done. 30 XP earned.')

    fireEvent.click(screen.getByRole('button', { name: 'Back to Today' }))
    expect(screen.getByRole('heading', { name: 'Nice work today' })).toBeTruthy()
    expect(screen.getByText("Today's goal is done.")).toBeTruthy()
    expect(stats()).toContain('5 day streak')
    expect(stats()).toContain('30/30 XP today')
    expect(stats()).toContain('Level 4')
    expect(stats()).toContain('42/96 lessons done')
    expect(screen.getByRole('button', { name: /Watch again/ })).toBeTruthy()
  })

  it('keeps the written notes one tab away and pauses the video there', () => {
    render(<DishaDemo reduced />)
    startLesson()
    fireEvent.click(screen.getByRole('button', { name: 'Notes' }))
    expect(screen.getByRole('article', { name: 'Written notes' }).textContent).toContain('one turn of the agent loop')
    fireEvent.click(screen.getByRole('button', { name: 'Watch' }))
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy()
  })

  it('makes no network requests', () => {
    vi.useFakeTimers()
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    render(<DishaDemo reduced={false} />)
    startLesson()
    wait(30_000)
    option(/Your code/)
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    wait(30_000)
    option(/run get_order 1042/)
    fireEvent.click(screen.getByRole('button', { name: 'Run' }))
    wait(1000)
    fireEvent.click(screen.getByRole('button', { name: 'Finish lesson' }))
    expect(screen.getByRole('heading', { name: 'Lesson done' })).toBeTruthy()
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })
})
