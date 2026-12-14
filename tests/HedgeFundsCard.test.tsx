import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { HedgeFundsCard } from '../src/HedgeFundsCard'
import { institutionalMove, institutionalSnapshot } from './fixtures/smart-money'

afterEach(cleanup)

describe('HedgeFundsCard', () => {
  it('renders the summary, the moves, and the principals behind the managers', () => {
    render(<HedgeFundsCard snapshot={institutionalSnapshot()} />)

    expect(screen.getByTestId('hedge-funds-card')).toBeTruthy()
    expect(
      screen.getByText('4 tracked funds changed their NVDA stake last quarter: 2 added (1 new), 2 sold (1 exited).'),
    ).toBeTruthy()
    // A manager appears once per movement; repeats across blocks are dropped.
    expect(screen.getAllByText('Pershing Square (Bill Ackman)').length).toBe(1)
    expect(screen.getAllByText('Bridgewater Associates (Ray Dalio)').length).toBe(1)
    expect(screen.getAllByText('Greenlight Capital (David Einhorn)').length).toBe(1)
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

  it('does not repeat a manager already listed above in Notable managers', () => {
    render(<HedgeFundsCard snapshot={institutionalSnapshot()} />)

    const text = screen.getByTestId('hedge-funds-card').textContent ?? ''
    // Viking Global is only in notable_moves, so the block survives with it alone.
    expect(text).toContain('Notable managers')
    expect(text).toContain('Viking Global (Andreas Halvorsen)')
    // The three rows already under Top adds / Top cuts do not appear a second time.
    expect(text.split('Pershing Square (Bill Ackman)')).toHaveLength(2)
    expect(text.split('Bridgewater Associates (Ray Dalio)')).toHaveLength(2)
    expect(text.split('Greenlight Capital (David Einhorn)')).toHaveLength(2)
  })

  it('hides Notable managers when every notable row is already listed', () => {
    const snapshot = institutionalSnapshot()
    const sections = snapshot.sections as Record<string, unknown>
    const duplicateOnly = institutionalSnapshot({
      sections: {
        ...sections,
        notable_moves: [...(sections.top_adds as unknown[]), ...(sections.top_cuts as unknown[])],
      },
    })

    render(<HedgeFundsCard snapshot={duplicateOnly} />)

    expect(screen.queryByText('Notable managers')).toBeNull()
  })

  it('speaks plain English in the summary and handles one fund', () => {
    const snapshot = institutionalSnapshot({
      summary: {
        headline: 'NVDA had 1 institutional 13F movement(s) in the latest comparable period.',
        movement_count: 1,
        by_type: { cut: 1 },
      },
    })

    render(<HedgeFundsCard snapshot={snapshot} />)

    expect(screen.getByText('1 tracked fund changed its NVDA stake last quarter: 1 sold.')).toBeTruthy()
  })

  it('falls back to the gold headline when the snapshot carries no counts', () => {
    const snapshot = institutionalSnapshot({
      summary: { headline: 'No counts here, just words.', movement_count: undefined, by_type: undefined },
    })

    render(<HedgeFundsCard snapshot={snapshot} />)

    expect(screen.getByText('No counts here, just words.')).toBeTruthy()
  })

  it('never truncates a manager name and stacks the share change on mobile', () => {
    render(<HedgeFundsCard snapshot={institutionalSnapshot()} />)

    const name = screen.getAllByText('Bridgewater Associates (Ray Dalio)')[0]
    expect(name.className).not.toContain('truncate')
    expect(name.className).toContain('break-words')

    const row = name.closest('li')
    expect(row?.className).toContain('flex-col')
    expect(row?.className).toContain('sm:flex-row')
  })

  it('states the as-of date, the filing lag and the source link', () => {
    render(<HedgeFundsCard snapshot={institutionalSnapshot()} />)

    expect(screen.getByText(/Filed up to 45 days after quarter end; as of Sep 30, 2026/)).toBeTruthy()
    const link = screen.getByRole('link', { name: 'SEC EDGAR Form 13F filing' })
    expect(link.getAttribute('href')).toContain('sec.gov')
  })

  it('shows a section number and anchor id when given, and none by default', () => {
    const { rerender } = render(<HedgeFundsCard snapshot={institutionalSnapshot()} number={9} id="section-9" />)
    const card = screen.getByTestId('hedge-funds-card')
    expect(card.id).toBe('section-9')
    expect(card.querySelector('h3')?.textContent).toBe('09Hedge Funds & Billionaires')

    rerender(<HedgeFundsCard snapshot={institutionalSnapshot()} />)
    const plain = screen.getByTestId('hedge-funds-card')
    expect(plain.id).toBe('')
    expect(plain.querySelector('h3')?.textContent).toBe('Hedge Funds & Billionaires')
  })
})

describe('HedgeFundsCard stats and takeaway', () => {
  it('shows the stat strip, the split bar and a hedged takeaway', () => {
    render(<HedgeFundsCard snapshot={institutionalSnapshot()} />)
    expect(screen.getByTestId('smart-money-stats').textContent).toMatch(/Added or opened/)
    expect(screen.getByTestId('smart-money-split')).toBeTruthy()
    expect(screen.getByTestId('smart-money-takeaway').textContent).toMatch(/context, not a signal/)
  })
})
