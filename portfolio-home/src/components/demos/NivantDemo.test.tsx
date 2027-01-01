// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import NivantDemo from './NivantDemo'

const wave = () => document.querySelector('.nv-wave')?.getAttribute('d')

describe('Nivant illustration', () => {
  afterEach(cleanup)

  it('shrinks the noise with the slider and brings it all back on Original', () => {
    render(<NivantDemo />)
    const slider = screen.getByRole('slider', { name: /Noise removal/ })
    const clean = wave()

    fireEvent.change(slider, { target: { value: '40' } })
    expect(screen.getByRole('img', { name: 'Waveform with 60% of the noise left' })).toBeTruthy()
    expect(wave()).not.toBe(clean)

    fireEvent.click(screen.getByRole('button', { name: 'Original' }))
    expect(screen.getByRole('button', { name: 'Original' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('img', { name: 'Waveform with 100% of the noise left' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Cleaned' }))
    fireEvent.change(slider, { target: { value: '100' } })
    expect(wave()).toBe(clean)
  })
})
