import { describe, expect, it } from 'vitest'
import liveHistory from './fixtures/aapl_history_live.json'
import { closeOf, seriesForRange } from '../src/PriceChart'

// `tests/fixtures/aapl_history_live.json` is the `history` map of the live C#AAPL/PRICE item,
// read with `aws dynamodb get-item` on 2026-12-09. It is what the site serves today, so the
// chart has to work on exactly this shape: OHLCV bars, keys 1D/1W/3M/1Y/5Y, no 1M and no 6M.
const history = liveHistory.history as Record<string, number[][]>

describe('seriesForRange — which number is plotted', () => {
  it('plots the close (index 4) of an OHLCV bar, not the open (index 1)', () => {
    const bars = [
      [1_765_256_400_000, 100, 112, 99, 110, 1_000], // open 100, close 110
      [1_765_342_800_000, 110, 118, 108, 111, 2_000], // open 110, close 111
    ]
    const points = seriesForRange({ '1Y': bars }, '1Y')
    expect(points.map((p) => p.price)).toEqual([110, 111])
    expect(closeOf(bars[0])).toBe(110)
  })

  it('still accepts the old [ts, price] pairs', () => {
    const points = seriesForRange({ '1Y': [[1_765_256_400_000, 42.5]] }, '1Y')
    expect(points.map((p) => p.price)).toEqual([42.5])
  })

  it('drops a bar whose close is not a number instead of drawing NaN', () => {
    const points = seriesForRange(
      { '1Y': [[1_765_256_400_000, 100, 101, 99, Number.NaN, 5], [1_765_342_800_000, 100, 101, 99, 102, 5]] },
      '1Y',
    )
    expect(points.map((p) => p.price)).toEqual([102])
  })

  it('uses a 1M window that the item already carries, as-is', () => {
    const own = [[1_765_342_800_000, 1, 2, 0, 7, 1]]
    const points = seriesForRange({ '1M': own, '1Y': history['1Y'] }, '1M')
    expect(points).toHaveLength(1)
    expect(points[0].price).toBe(7)
  })
})

describe('seriesForRange — the live item', () => {
  it('has no 1M or 6M of its own, so both are derived from 1Y', () => {
    expect(history['1M']).toBeUndefined()
    expect(history['6M']).toBeUndefined()

    const oneMonth = seriesForRange(history, '1M')
    const sixMonths = seriesForRange(history, '6M')
    expect(oneMonth.length).toBe(21)
    expect(sixMonths.length).toBe(126)

    // Derived from the newest points of 1Y, and plotting closes.
    const year = history['1Y']
    expect(oneMonth[oneMonth.length - 1].price).toBeCloseTo(year[year.length - 1][4], 2)
    expect(oneMonth[0].price).toBeCloseTo(year[year.length - 21][4], 2)
    expect(sixMonths[0].price).toBeCloseTo(year[year.length - 126][4], 2)
  })

  it('draws every tab from the live history, with prices in a plausible range', () => {
    for (const range of ['1M', '6M', '1Y', '5Y'] as const) {
      const points = seriesForRange(history, range)
      expect(points.length).toBeGreaterThan(0)
      for (const point of points) {
        expect(Number.isFinite(point.price)).toBe(true)
        expect(point.price).toBeGreaterThan(1)
        expect(point.price).toBeLessThan(10_000)
      }
    }
    // 5Y is weekly: far fewer points than a daily 5 years would give.
    expect(seriesForRange(history, '5Y').length).toBeLessThan(400)
  })

  it('labels short ranges with a day and long ranges with a month, and the labels are dates', () => {
    const oneMonth = seriesForRange(history, '1M')
    const fiveYears = seriesForRange(history, '5Y')
    expect(oneMonth[0].label).toMatch(/^[A-Z][a-z]{2} \d{1,2}$/)
    expect(fiveYears[0].label).toMatch(/^[A-Z][a-z]{2} \d{2}$/)
  })
})

describe('seriesForRange — nothing to draw', () => {
  it('returns an empty series for a missing history, a missing key or an empty key', () => {
    expect(seriesForRange(null, '1Y')).toEqual([])
    expect(seriesForRange(undefined, '1M')).toEqual([])
    expect(seriesForRange({}, '6M')).toEqual([])
    expect(seriesForRange({ '1Y': [] }, '1M')).toEqual([])
    expect(seriesForRange({ '3M': history['3M'] }, '1M')).toEqual([])
  })
})
