import { describe, expect, it } from 'vitest'

import {
  MANAGER_PRINCIPALS,
  chamberOfTrade,
  chamberPrefix,
  cleanMemberName,
  congressAsOf,
  congressChamberLabel,
  congressStats,
  congressTakeaway,
  fmtAmountRange,
  fmtShares,
  isLate,
  managerLabel,
  parseCongressionalSnapshot,
  parseInstitutionalSnapshot,
  signedShares,
  tradeLabel,
  ownerLabel,
} from '../src/smartMoney'
import {
  congressionalSnapshot,
  congressionalTrade,
  institutionalSnapshot,
  mixedCongressionalSnapshot,
  senateCongressionalTrade,
} from './fixtures/smart-money'

describe('snapshot validation', () => {
  it('accepts the real shapes', () => {
    expect(parseInstitutionalSnapshot(institutionalSnapshot())).not.toBeNull()
    expect(parseCongressionalSnapshot(congressionalSnapshot())).not.toBeNull()
  })

  it('rejects arrays, strings, missing blocks and unknown statuses', () => {
    for (const raw of [[], 'x', 42, {}, { status: 'activity_found' }, { status: 'weird', summary: {}, sections: {} }]) {
      expect(parseInstitutionalSnapshot(raw)).toBeNull()
      expect(parseCongressionalSnapshot(raw)).toBeNull()
    }
  })

  it('rejects a snapshot whose stale_after has passed', () => {
    expect(parseInstitutionalSnapshot(institutionalSnapshot({ stale_after: '2020-01-01T00:00:00Z' }))).toBeNull()
    expect(parseCongressionalSnapshot(congressionalSnapshot({ stale_after: '2020-01-01T00:00:00Z' }))).toBeNull()
  })
})

describe('display rules copied from the report', () => {
  it('labels principals when the roster knows them', () => {
    expect(managerLabel('Pershing Square')).toBe('Pershing Square (Bill Ackman)')
    expect(managerLabel('Greenlight Capital')).toBe('Greenlight Capital (David Einhorn)')
    expect(managerLabel('Unknown Capital')).toBe('Unknown Capital')
    expect(managerLabel('Pershing Square', {})).toBe('Pershing Square')
  })

  it('never renders doubled brackets (a name that already has a parenthetical)', () => {
    expect(managerLabel('Capital Group (Global Investors)', { 'Capital Group (Global Investors)': 'Someone' })).toBe(
      'Capital Group (Global Investors) · Someone',
    )
    for (const name of Object.keys(MANAGER_PRINCIPALS)) {
      expect(managerLabel(name)).not.toContain(') (')
    }
    // A snapshot minted before the roster rename still keeps its principal.
    expect(managerLabel('Greenlight Capital (DME)')).toBe('Greenlight Capital (DME) · David Einhorn')
  })

  it('uses the report wording for transaction types', () => {
    expect(tradeLabel('purchase')).toBe('Purchase')
    expect(tradeLabel('sale')).toBe('Sale')
    expect(tradeLabel('sale_partial')).toBe('Partial sale')
    expect(tradeLabel('exchange')).toBe('Exchange')
  })

  it('names a spouse or dependent-child account, and says nothing for a member’s own', () => {
    expect(ownerLabel('spouse')).toBe('spouse')
    expect(ownerLabel('dependent_child')).toBe('dependent child')
    expect(ownerLabel('joint')).toBe('joint account')
    expect(ownerLabel(null)).toBeNull()
  })

  it('cleans House honorifics and repeated given names, keeping Senate middle initials', () => {
    expect(cleanMemberName('Hon. Nancy Pelosi')).toBe('Nancy Pelosi')
    expect(cleanMemberName('Hon. Scott Scott Franklin')).toBe('Scott Franklin')
    expect(cleanMemberName('Mr. Michael McCaul')).toBe('Michael McCaul')
    expect(cleanMemberName('Thomas H Tuberville')).toBe('Thomas H Tuberville')
    expect(cleanMemberName('Rafael E Cruz')).toBe('Rafael E Cruz')
  })

  it('treats missing source_chamber as House and maps chamber helpers', () => {
    const old = congressionalTrade({ source_chamber: undefined })
    expect(chamberOfTrade(old)).toBe('House')
    expect(chamberPrefix(old)).toBe('Rep.')
    expect(chamberOfTrade(senateCongressionalTrade())).toBe('Senate')
    expect(chamberPrefix(senateCongressionalTrade())).toBe('Sen.')
    expect(parseCongressionalSnapshot({ ...congressionalSnapshot({ sections: { all_trades: [old] } }) })).not.toBeNull()
  })

  it('counts senators and representatives and words the takeaway by chamber', () => {
    const mixed = congressStats(mixedCongressionalSnapshot())
    expect((mixed.senators, mixed.representatives, mixed.trades)).toEqual((2, 2, 4))
    expect(mixed.tiles.map((t) => t.label)).toContain('Senators')
    expect(mixed.tiles.map((t) => t.label)).toContain('Representatives')
    expect(congressTakeaway(mixed)).toContain('2 senators and 2 representatives filed 4 trades')

    const houseOnly = congressStats(congressionalSnapshot())
    expect((houseOnly.senators, houseOnly.representatives)).toEqual((0, 3))
    expect(congressTakeaway(houseOnly)).toContain('3 representatives filed 3 trades')
    expect(congressTakeaway(houseOnly)).not.toContain('senator')

    const senateOnly = congressStats(
      congressionalSnapshot({
        sections: { all_trades: [senateCongressionalTrade()], recent_trades: [senateCongressionalTrade()] },
        summary: { trade_count: 1, member_count: 1, by_type: { purchase: 1 } },
      }),
    )
    expect((senateOnly.senators, senateOnly.representatives)).toEqual((1, 0))
    expect(congressTakeaway(senateOnly)).toContain('1 senator filed 1 trade')
    expect(congressTakeaway(senateOnly)).not.toContain('representative')
  })

  it('computes as-of from the newest filing date in the rows', () => {
    expect(congressAsOf(congressionalSnapshot())).toBe('2026-11-20')
    expect(congressAsOf(mixedCongressionalSnapshot())).toBe('2026-11-25')
    expect(congressAsOf(mixedCongressionalSnapshot({ as_of_date: '2026-10-14' }))).toBe('2026-11-25')
    expect(
      congressAsOf(congressionalSnapshot({
        sections: { all_trades: [], recent_trades: [] },
        as_of_date: '2026-10-14',
      })),
    ).toBe('2026-10-14')
  })

  it('labels the chambers present in the snapshot', () => {
    expect(congressChamberLabel(congressionalSnapshot())).toBe('House periodic transaction reports')
    expect(congressChamberLabel(mixedCongressionalSnapshot())).toBe('House and Senate periodic transaction reports')
    expect(
      congressChamberLabel(
        congressionalSnapshot({
          sections: { all_trades: [senateCongressionalTrade()] },
          summary: { trade_count: 1, member_count: 1 },
        }),
      ),
    ).toBe('Senate periodic transaction reports')
  })

  it('formats share counts and signed changes', () => {
    expect(fmtShares(1_234_567.6)).toBe('1,234,568')
    expect(fmtShares(undefined)).toBe('—')
    expect(signedShares(300_000)).toBe('+300,000')
    expect(signedShares(-350_000)).toBe('-350,000')
  })

  it('prefers the disclosed band string and falls back to the numeric range', () => {
    expect(fmtAmountRange(1001, 15000, '$1,001 - $15,000')).toBe('$1,001 - $15,000')
    expect(fmtAmountRange(1001, 15000, null)).toBe('$1,001 – $15,000')
    expect(fmtAmountRange(null, null, null)).toBe('—')
  })

  it('flags a filing more than 45 days after the trade', () => {
    expect(isLate(congressionalTrade({ transaction_date: '2026-01-01', filing_date: '2026-02-14' }))).toBe(false)
    expect(isLate(congressionalTrade({ transaction_date: '2026-01-01', filing_date: '2026-02-16' }))).toBe(true)
    // A snapshot-supplied flag wins over the date arithmetic.
    expect(
      isLate(congressionalTrade({ transaction_date: '2026-01-01', filing_date: '2026-01-02', late: true })),
    ).toBe(true)
  })
})
