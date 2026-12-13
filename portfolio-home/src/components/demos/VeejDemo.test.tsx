// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { stubBrowser } from '../../test/dom'
import VeejDemo from './VeejDemo'
import { CUTS, clock, reminderAt, searchAreas, stateOf } from './veejData'

stubBrowser()

const demo = () => screen.getByRole('region', { name: /Veej, interactive demo/ })
const cards = () => [...demo().querySelectorAll('.vd-card')].map((c) => c.getAttribute('aria-label'))
const tab = (name: string) => fireEvent.click(within(screen.getByRole('navigation', { name: 'Veej' })).getByRole('button', { name }))
const cut = (id: string) => CUTS.find((c) => c.id === id)!

describe('Veej demo data', () => {
  it('works out each cut against the 8:15 AM clock', () => {
    expect(stateOf(cut('hadapsar-substation'))).toBe('on')
    expect(stateOf(cut('kothrud-line'))).toBe('upcoming')
    expect(stateOf(cut('wakad-morning'))).toBe('upcoming')
    expect(reminderAt(cut('kothrud-line'), 60)).toBe(9 * 60)
    expect(reminderAt(cut('aundh-feeder'), 60)).toBeNull()
    expect(reminderAt(cut('aundh-feeder'), 30)).toBe(8 * 60 + 30)
    expect(clock(14 * 60 + 30)).toBe('2:30 PM')
  })

  it('finds areas by English name, Marathi name or alias', () => {
    expect(searchAreas('वाकड').map((a) => a.id)).toEqual(['wakad'])
    expect(searchAreas('vimannagar').map((a) => a.id)).toEqual(['viman-nagar'])
    expect(searchAreas('pimp').map((a) => a.id)).toEqual(['pimple-saudagar', 'pimpri'])
  })

  it('carries no links', () => {
    expect(JSON.stringify(CUTS)).not.toMatch(/https?:|www\./)
  })
})

describe('Veej demo', () => {
  it('opens on today with the cuts in the saved areas', () => {
    render(<VeejDemo reduced />)
    expect(cards()).toEqual(['10 AM to 3 PM, Kothrud, Karve Nagar, Erandwane'])
    expect(within(demo()).getByRole('button', { name: /^Today 1/ }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Tomorrow 1' }))
    expect(cards()).toEqual(['9 AM to 1 PM, Wakad, Hinjewadi'])
  })

  it('sets a reminder an hour before, and explains when it is too late', () => {
    render(<VeejDemo reduced />)
    fireEvent.click(screen.getByRole('button', { name: 'Remind me' }))
    expect(screen.getByRole('status').textContent).toBe("I'll remind you at 9 AM")
    expect(screen.getByRole('button', { name: 'Reminder on' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: /^Elsewhere in Pune/ }))
    const aundh = screen.getByRole('listitem', { name: /^9 AM to 12 PM, Aundh/ })
    fireEvent.click(within(aundh).getByRole('button', { name: 'Remind me' }))
    expect(screen.getByRole('status').textContent).toBe('It starts in less than 60 minutes.')
    // A cut that has started has no reminder button.
    expect(within(screen.getByRole('listitem', { name: /^7 AM to 9:30 AM, Hadapsar/ })).queryByRole('button')).toBeNull()
  })

  it('a shorter lead time makes the reminder possible', () => {
    render(<VeejDemo reduced />)
    tab('Settings')
    fireEvent.click(screen.getByRole('button', { name: '30 min' }))
    tab('Cuts')
    fireEvent.click(screen.getByRole('button', { name: /^Elsewhere in Pune/ }))
    const aundh = screen.getByRole('listitem', { name: /^9 AM to 12 PM, Aundh/ })
    fireEvent.click(within(aundh).getByRole('button', { name: 'Remind me' }))
    expect(screen.getByRole('status').textContent).toBe("I'll remind you at 8:30 AM")
  })

  it('adds an area found by its Marathi name, and its cuts show up', () => {
    render(<VeejDemo reduced />)
    tab('My areas')
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search areas' }), { target: { value: 'बाणेर' } })
    fireEvent.click(screen.getByRole('checkbox', { name: /^Baner/ }))
    expect(within(screen.getByRole('list', { name: 'Saved areas' })).getByRole('button', { name: 'Remove Baner' })).toBeTruthy()
    tab('Cuts')
    fireEvent.click(screen.getByRole('button', { name: 'Tomorrow 2' }))
    expect(cards()).toEqual(['9 AM to 1 PM, Wakad, Hinjewadi', '2 PM to 5 PM, Baner, Balewadi'])
  })

  it('asks for areas once every saved area is removed', () => {
    render(<VeejDemo reduced />)
    tab('My areas')
    fireEvent.click(screen.getByRole('button', { name: 'Remove Kothrud' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove Wakad' }))
    tab('Cuts')
    expect(screen.getByText('Pick your areas to see the cuts that reach you.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Pick areas' }))
    expect(screen.getByRole('searchbox', { name: 'Search areas' })).toBeTruthy()
  })

  it('automatic reminders cover every upcoming cut in the saved areas', () => {
    render(<VeejDemo reduced />)
    tab('Settings')
    fireEvent.click(screen.getByRole('switch', { name: /Remind me before every cut/ }))
    tab('Cuts')
    expect(screen.getByRole('button', { name: 'Reminder on' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Reminder on' }))
    expect(screen.getByRole('status').textContent).toBe('Automatic reminders are on. You can turn them off in Settings.')
  })
})
