import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { HedgeFundsCard } from '../src/HedgeFundsCard'
import { institutionalMove, institutionalSnapshot } from './fixtures/smart-money'

afterEach(cleanup)

describe('HedgeFundsCard', () => {
  it('renders the summary, the moves, and the principals behind the managers', () => {
    render(<HedgeFundsCard snapshot={institutionalSnapshot()} />)

    expect(screen.getByTestId('hedge-funds-card')).toBeTruthy()
    expect(screen.getByText(/institutional 13F movement/)).toBeTruthy()
    // A manager can appear in both "Top adds" and "Notable managers".
    expect(screen.getAllByText('Pershing Square (Bill Ackman)').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Bridgewater Associates (Ray Dalio)').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Greenlight Capital (DME) (David Einhorn)').length).toBeGreaterThan(0)
    expect(screen.getByText('Top adds')).toBeTruthy()
    expect(screen.getByText('Top cuts & exits')).toBeTruthy()
    expect(screen.getByText('Notable managers')).toBeTruthy()
  })

  it('shows the movement shape and the signed share change', () => {
    render(<HedgeFundsCard snapshot={institutionalSnapshot()} />)

    const text = screen.getByTestId('hedge-funds-card').textContent ?? ''
    expect(text).toContain('Opened a position of 2,500,000 shares')
    expect(text).toContain('Sold its entire position of 120,000 shares')
    expect(text).toContain('Down 47% to 400,000 shares')
    expect(text).toContain('+2,500,000')
    expect(text).toContain('-350,000')
  })

  it('caps every block at five rows, and an unknown manager renders without a principal', () => {
    const many = Array.from({ length: 7 }, (_, index) =>
      institutionalMove({ manager_name: `Fund ${index}`, manager_cik: `000000000${index}`, rank_score: 1000 - index }),
    )
    const snapshot = institutionalSnapshot({
      sections: { top_adds: many, top_cuts: [], notable_moves: [], methodology_note: 'x' },
    })

    render(<HedgeFundsCard snapshot={snapshot} />)

    expect(screen.getByText('Fund 0')).toBeTruthy()
    expect(screen.getAllByText(/^Fund \d$/).length).toBe(5)
    expect(screen.queryByText('Fund 5')).toBeNull()
  })

  it('renders one honest line for no_recent_activity and no rows', () => {
    render(<HedgeFundsCard snapshot={institutionalSnapshot({ status: 'no_recent_activity' })} />)

    expect(screen.getByText('No new 13F moves by tracked managers this quarter.')).toBeTruthy()
    expect(screen.queryByText('Top adds')).toBeNull()
  })

  it('renders nothing for the statuses the report hides', () => {
    for (const status of ['unavailable', 'stale', 'error']) {
      const { container } = render(<HedgeFundsCard snapshot={institutionalSnapshot({ status })} />)
      expect(container.textContent).toBe('')
    }
  })

  it('renders nothing when stale_after has passed', () => {
    const { container } = render(
      <HedgeFundsCard snapshot={institutionalSnapshot({ stale_after: '2020-01-01T00:00:00Z' })} />,
    )

    expect(container.textContent).toBe('')
  })

  it('renders nothing for an invalid or unrecognised shape', () => {
    for (const snapshot of [
      null,
      'not a snapshot',
      { status: 'activity_found' },
      { status: 'activity_found', summary: {}, sections: [] },
      { status: 'something_else', summary: {}, sections: {} },
      { ...institutionalSnapshot(), sections: 'nope' },
    ]) {
      const { container } = render(<HedgeFundsCard snapshot={snapshot} />)
      expect(container.textContent).toBe('')
    }
  })

  it('states the as-of date, the filing lag and the source link', () => {
    render(<HedgeFundsCard snapshot={institutionalSnapshot()} />)

    expect(screen.getByText(/Filed up to 45 days after quarter end; as of 2026-09-30/)).toBeTruthy()
    const link = screen.getByRole('link', { name: 'SEC EDGAR Form 13F filing' })
    expect(link.getAttribute('href')).toContain('sec.gov')
  })
})
