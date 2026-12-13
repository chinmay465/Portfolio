// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { stubBrowser } from '../../test/dom'
import GaadiDemo from './GaadiDemo'
import { CHECK_NEW, DEFAULT_SEARCH, LISTINGS, fairPrice, formatKm, formatPrice, initialAlerts, rowsFor, sameVehicle } from './gaadiData'

stubBrowser()

const demo = () => screen.getByRole('region', { name: /Gaadi Radar, interactive demo/ })
const cards = () => [...demo().querySelectorAll('.gd-card')].map((c) => c.getAttribute('aria-label'))
const tab = (name: RegExp | string) => fireEvent.click(within(screen.getByRole('navigation', { name: 'Gaadi Radar' })).getByRole('button', { name }))
const listing = (id: string) => LISTINGS.find((l) => l.id === id)!

describe('Gaadi Radar demo data', () => {
  it('shows the same car on two sites once, the cheaper listing first', () => {
    expect(sameVehicle(listing('sp-2018-zxi'), listing('cd-2018-zxi'))).toBe(true)
    expect(sameVehicle(listing('sp-2018-zxi'), listing('c24-2018-amt'))).toBe(false)
    const rows = rowsFor(LISTINGS, DEFAULT_SEARCH)
    expect(rows).toHaveLength(11)
    const pair = rows.find((r) => r.also.length)!
    expect(pair.main.id).toBe('sp-2018-zxi')
    expect(pair.also.map((a) => a.id)).toEqual(['cd-2018-zxi'])
  })

  it('keeps only listings that fit the budget, km and year', () => {
    const ids = (s: typeof DEFAULT_SEARCH) => rowsFor(LISTINGS, s).map((r) => r.main.id)
    expect(ids(DEFAULT_SEARCH)).not.toContain('c24-2021-zxi')
    expect(ids(DEFAULT_SEARCH)).not.toContain('olx-2014-vdi')
    expect(ids({ ...DEFAULT_SEARCH, maxPrice: 700_000 })).toContain('c24-2021-zxi')
    expect(ids({ ...DEFAULT_SEARCH, maxKm: undefined, minYear: 2014 })).toContain('olx-2014-vdi')
  })

  it('gives a fair-price hint only with enough similar listings', () => {
    const mains = rowsFor(LISTINGS, DEFAULT_SEARCH).map((r) => r.main)
    expect(fairPrice(listing('olx-2019-cng'), mains)).toEqual({ diffPct: -12, verdict: 'good' })
    expect(fairPrice(listing('c24-2018-amt'), mains)?.verdict).toBe('high')
    expect(fairPrice(listing('cw-2020-amt'), mains)).toBeUndefined()
  })

  it('formats prices and km the Indian way', () => {
    expect(formatPrice(515_000)).toBe('₹5.15 L')
    expect(formatPrice(380_000)).toBe('₹3.8 L')
    expect(formatPrice(27_000)).toBe('₹27k')
    expect(formatKm(112_000)).toBe('1,12,000 km')
  })

  it('opens with alerts for recent new listings and every drop, newest first', () => {
    expect(initialAlerts(LISTINGS).map((a) => a.id)).toEqual([
      'new:olx-2019-cng',
      'new:c24-2019-vxi',
      'new:olx-2017-vdi',
      'drop:sp-2018-zxi',
      'drop:dr-2017-lxi',
      'drop:sp-2019-zxip',
    ])
  })

  it('carries no links', () => {
    expect(JSON.stringify([LISTINGS, CHECK_NEW])).not.toMatch(/https?:|www\./)
  })
})

describe('Gaadi Radar demo', () => {
  it('opens on the listings, newest first, with the duplicate folded in', () => {
    render(<GaadiDemo reduced />)
    expect(cards()).toHaveLength(11)
    expect(cards()[0]).toBe('Maruti Swift 2019 VXI CNG, ₹4.55 L')
    expect(screen.getByText(/Checked 12 min ago · 11 vehicles · 6 sites/)).toBeTruthy()
    const spinny = screen.getByRole('listitem', { name: '2018 Maruti Swift ZXi, ₹4.68 L' })
    expect(within(spinny).getByText('Also on CarDekho at ₹4.82 L')).toBeTruthy()
    expect(within(spinny).getByText('Down ₹27k')).toBeTruthy()
  })

  it('sorts by best deal', () => {
    render(<GaadiDemo reduced />)
    fireEvent.click(screen.getByRole('button', { name: 'Best deal' }))
    expect(cards().slice(0, 2)).toEqual(['Maruti Swift 2019 VXI CNG, ₹4.55 L', '2017 Maruti Suzuki Swift LXi, ₹3.6 L'])
    expect(screen.getByText('Good price · 12% under similar')).toBeTruthy()
  })

  it('Check now finds one new listing and one drop, and they land in Alerts', () => {
    render(<GaadiDemo reduced />)
    fireEvent.click(screen.getByRole('button', { name: 'Check now' }))
    expect(screen.getByRole('status').textContent).toBe('1 new listing and 1 price drop, sent to Alerts')
    expect(screen.getByText(/Checked just now · 12 vehicles/)).toBeTruthy()
    expect(cards()[0]).toBe('2019 Maruti Swift VXI, ₹5.25 L')
    tab(/^Alerts/)
    const first = screen.getAllByRole('listitem')[0]
    expect(first.getAttribute('aria-label')).toBe('New listing: 2019 Maruti Swift VXI')
    expect(screen.getByRole('listitem', { name: 'Price drop: 2018 Maruti Swift VXI AMT' }).textContent).toContain('₹4.98 L to ₹4.79 L')
    tab('Listings')
    fireEvent.click(screen.getByRole('button', { name: 'Check now' }))
    expect(screen.getByRole('status').textContent).toBe('Nothing new since the last check.')
  })

  it('shows the unread count on Alerts until it is opened', () => {
    render(<GaadiDemo reduced />)
    fireEvent.click(screen.getByRole('button', { name: 'Check now' }))
    expect(screen.getByRole('button', { name: 'Alerts, 2 new' })).toBeTruthy()
    tab(/^Alerts/)
    expect(screen.getByRole('button', { name: 'Alerts' })).toBeTruthy()
  })

  it('a bigger budget brings in a dearer car, and a site switched off drops its listings', () => {
    render(<GaadiDemo reduced />)
    tab('Search')
    fireEvent.click(screen.getByRole('button', { name: 'Up to ₹7 L' }))
    expect(screen.getByText('12 vehicles fit, from 13 listings.')).toBeTruthy()
    fireEvent.click(screen.getByRole('checkbox', { name: 'OLX' }))
    expect(screen.getByText('9 vehicles fit, from 10 listings.')).toBeTruthy()
    tab('Listings')
    expect(cards()).toContain('2021 Maruti Swift ZXi, ₹6.55 L')
    expect(cards().some((c) => c?.startsWith('Maruti Swift 2019 VXI CNG'))).toBe(false)
  })

  it('keeps at least one site on', () => {
    render(<GaadiDemo reduced />)
    tab('Search')
    for (const name of ['OLX', 'Cars24', 'Spinny', 'CarDekho', 'CarWale']) fireEvent.click(screen.getByRole('checkbox', { name }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Droom' }))
    expect(screen.getByRole('status').textContent).toBe('Keep at least one site on.')
    expect((screen.getByRole('checkbox', { name: 'Droom' }) as HTMLInputElement).checked).toBe(true)
  })

  it('a search with no fit offers to change it', () => {
    render(<GaadiDemo reduced />)
    tab('Search')
    fireEvent.click(screen.getByRole('button', { name: '2018' }))
    fireEvent.click(screen.getByRole('button', { name: 'Up to ₹5 L' }))
    fireEvent.click(screen.getByRole('button', { name: '60k' }))
    for (const name of ['Cars24', 'Spinny', 'CarDekho', 'CarWale', 'Droom']) fireEvent.click(screen.getByRole('checkbox', { name }))
    tab('Listings')
    expect(screen.getByText('No listings fit this search. Try a bigger budget or more km.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Change search' }))
    expect(screen.getByRole('heading', { name: 'Search' })).toBeTruthy()
  })
})
