import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { CongressCard } from '../src/CongressCard'
import {
  congressionalSnapshot,
  congressionalTrade,
  mixedCongressionalSnapshot,
  senateCongressionalTrade,
} from './fixtures/smart-money'

afterEach(cleanup)

describe('CongressCard', () => {
  it('renders the explainer, stats, takeaway and one row per disclosed trade, newest first', () => {
    render(<CongressCard snapshot={congressionalSnapshot()} />)

    expect(screen.getByTestId('congress-card')).toBeTruthy()
    expect(screen.getByTestId('smart-money-takeaway').textContent).toContain(
      '3 representatives filed 3 trades in this stock, mostly sales (1 in a spouse',
    )
    expect(screen.getByTestId('smart-money-stats').textContent).toContain('1 of 3')
    expect(screen.getByTestId('smart-money-split').textContent).toContain('1 purchase')
    expect(screen.getByTestId('smart-money-split').textContent).toContain('2 sales')

    const rows = screen.getAllByRole('listitem')
    expect(rows).toHaveLength(3)
    expect(rows[0].textContent).toContain('Nancy Pelosi')
    expect(rows[0].textContent).toContain('Democrat, CA11')
  })

  it('shows the member, affiliation, transaction type, amount band and both dates', () => {
    render(<CongressCard snapshot={congressionalSnapshot()} />)

    const first = screen.getAllByRole('listitem')[0]
    expect(first.textContent).toContain('Purchase')
    // The disclosed band string wins over the numeric range (same as the report).
    expect(first.textContent).toContain('$1,001 - $15,000')
    expect(first.textContent).toContain('Oct 14, 2026')
    expect(first.textContent).toContain('filed Oct 24, 2026')
  })

  it('marks a spouse account, a late filing and a partial sale the way the report does', () => {
    render(<CongressCard snapshot={congressionalSnapshot()} />)

    const text = screen.getByTestId('congress-card').textContent ?? ''
    expect(text).toContain('Michael McCaul')
    expect(text).toContain("spouse's account")
    expect(text).toContain('filed late')
    expect(text).toContain('Partial sale')
    // House honorifics and repeated given names are cleaned, not echoed.
    expect(text).toContain('Scott Franklin')
    expect(text).not.toContain('Hon.')
  })

  it('computes lateness from the dates when the snapshot does not flag it', () => {
    const trade = congressionalTrade({
      transaction_date: '2026-01-01',
      filing_date: '2026-04-01',
      late: undefined,
    })
    render(
      <CongressCard
        snapshot={congressionalSnapshot({
          sections: { all_trades: [trade], recent_trades: [trade], purchases: [trade], sales: [] },
        })}
      />,
    )

    expect(screen.getByTestId('congress-card').textContent).toContain('filed late')
  })

  it('caps the list at eight rows', () => {
    const trades = Array.from({ length: 12 }, (_, index) =>
      congressionalTrade({
        member_name: `Hon. Member ${index}`,
        transaction_date: `2026-10-${String(index + 1).padStart(2, '0')}`,
        late: false,
      }),
    )
    render(
      <CongressCard
        snapshot={congressionalSnapshot({
          sections: { all_trades: trades, recent_trades: trades, purchases: trades, sales: [] },
        })}
      />,
    )

    expect(screen.getAllByRole('listitem')).toHaveLength(8)
  })

  it('renders one honest line for no_recent_activity and no rows', () => {
    render(<CongressCard snapshot={congressionalSnapshot({ status: 'no_recent_activity' })} />)

    expect(screen.getByText('No disclosed trades in the last 12 months.')).toBeTruthy()
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
  })

  it('renders nothing for the statuses the report hides, a passed stale_after, or a bad shape', () => {
    for (const snapshot of [
      congressionalSnapshot({ status: 'unavailable' }),
      congressionalSnapshot({ status: 'stale' }),
      congressionalSnapshot({ status: 'error' }),
      congressionalSnapshot({ stale_after: '2020-01-01T00:00:00Z' }),
      null,
      { status: 'activity_found' },
      { status: 'activity_found', summary: {}, sections: [] },
    ]) {
      const { container } = render(<CongressCard snapshot={snapshot} />)
      expect(container.textContent).toBe('')
    }
  })

  it('never truncates a member or their party and state, and stacks the amount on mobile', () => {
    render(<CongressCard snapshot={congressionalSnapshot()} />)

    const member = screen.getByText(/Nancy Pelosi/)
    expect(member.className).not.toContain('truncate')
    expect(member.className).toContain('break-words')

    const row = member.closest('li')?.firstElementChild
    expect(row?.className).toContain('flex-col')
    expect(row?.className).toContain('sm:flex-row')
    // Party and district stay with the name at any width.
    expect(member.textContent).toContain('Democrat, CA11')
  })

  it('states House-only coverage, the filing lag, the as-of date and the source', () => {
    render(<CongressCard snapshot={congressionalSnapshot()} />)

    expect(
      screen.getByText(/House disclosures only, filed up to 45 days after the trade; as of Nov 20, 2026/),
    ).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Official House disclosure' })).toBeTruthy()
  })

  it('shows the chamber subtitle, Sen./Rep. prefix and a House badge for House-only snapshots', () => {
    render(<CongressCard snapshot={congressionalSnapshot()} />)

    expect(screen.getByText('House periodic transaction reports')).toBeTruthy()
    const badges = screen.getAllByTestId('chamber-badge')
    expect(badges).toHaveLength(3)
    expect(badges.every((badge) => badge.textContent === 'House')).toBe(true)
    expect(screen.getAllByRole('listitem')[0].textContent).toContain('Rep. Nancy Pelosi')
  })

  it('renders mixed House and Senate snapshots with badges, counts and both-chamber wording', () => {
    render(<CongressCard snapshot={mixedCongressionalSnapshot()} />)

    expect(screen.getByText('House and Senate periodic transaction reports')).toBeTruthy()
    const stats = screen.getByTestId('smart-money-stats').textContent ?? ''
    expect(stats).toContain('Senators')
    expect(stats).toContain('Representatives')
    expect(stats).toContain('2')
    expect(screen.getByTestId('smart-money-takeaway').textContent).toContain(
      '2 senators and 2 representatives filed 4 trades in this stock',
    )
    const badges = screen.getAllByTestId('chamber-badge').map((badge) => badge.textContent)
    expect(badges.filter((b) => b === 'Senate')).toHaveLength(2)
    expect(badges.filter((b) => b === 'House')).toHaveLength(2)
    const rows = screen.getAllByRole('listitem')
    const senateRow = rows.find((row) => row.textContent?.includes('Rand Paul'))
    expect(senateRow?.textContent).toContain('Sen. Rand Paul')
    expect(senateRow?.textContent).toContain('Republican, KY')
    expect(senateRow?.textContent).toContain('Senate')
    expect(screen.getByText(/House and Senate disclosures, filed up to 45 days after the trade/)).toBeTruthy()
  })

  it('renders a Senate-only snapshot with Senate-only wording', () => {
    const trade = { ...senateCongressionalTrade(), late: false }
    render(
      <CongressCard
        snapshot={congressionalSnapshot({
          sections: { all_trades: [trade], recent_trades: [trade], purchases: [trade], sales: [] },
          summary: {
            headline: '1 senator filed 1 transaction in this stock.',
            trade_count: 1,
            member_count: 1,
            by_type: { purchase: 1 },
            spouse_or_child_count: 0,
            late_filing_count: 0,
          },
          sources: [{ label: 'Official Senate disclosure (eFD)', url: trade.source_url }],
          quality: { warnings: [] },
        })}
      />,
    )

    expect(screen.getByText('Senate periodic transaction reports')).toBeTruthy()
    expect(screen.getByTestId('smart-money-takeaway').textContent).toContain(
      '1 senator filed 1 trade in this stock',
    )
    expect(screen.getAllByTestId('chamber-badge')[0].textContent).toBe('Senate')
    expect(screen.getAllByRole('listitem')[0].textContent).toContain('Sen. Rand Paul')
    expect(screen.getByText(/Senate disclosures, filed up to 45 days after the trade/)).toBeTruthy()
  })

  it('treats snapshots without source_chamber as House rows', () => {
    const trades = [congressionalTrade({ source_chamber: undefined })]
    render(
      <CongressCard
        snapshot={congressionalSnapshot({
          sections: { all_trades: trades, recent_trades: trades, purchases: trades, sales: [] },
        })}
      />,
    )

    expect(screen.getAllByTestId('chamber-badge')[0].textContent).toBe('House')
    expect(screen.getAllByRole('listitem')[0].textContent).toContain('Rep. Nancy Pelosi')
    expect(screen.getByText('House periodic transaction reports')).toBeTruthy()
  })

  it('uses the newest filing date in the rows for as-of, even if snapshot.as_of_date is stale', () => {
    render(<CongressCard snapshot={mixedCongressionalSnapshot({ as_of_date: '2026-10-14' })} />)
    expect(screen.getByText(/House and Senate disclosures, filed up to 45 days after the trade; as of Nov 25, 2026/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Official House disclosure' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Official Senate disclosure (eFD)' })).toBeTruthy()
  })

  it('shows a section number and anchor id when given, and none by default', () => {
    const { rerender } = render(<CongressCard snapshot={congressionalSnapshot()} number={10} id="section-10" />)
    const card = screen.getByTestId('congress-card')
    expect(card.id).toBe('section-10')
    expect(card.querySelector('h3')?.textContent).toBe('10Members of Congress')

    rerender(<CongressCard snapshot={congressionalSnapshot()} />)
    const plain = screen.getByTestId('congress-card')
    expect(plain.id).toBe('')
    expect(plain.querySelector('h3')?.textContent).toBe('Members of Congress')
  })
})
