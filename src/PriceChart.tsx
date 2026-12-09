'use client'

import { useMemo, useState } from 'react'
import {
  Line,
  LineChart,
  CartesianGrid,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'
import { cn } from './cn'

const RANGES = ['1M', '6M', '1Y', '5Y'] as const
type Range = (typeof RANGES)[number]
export type PriceHistory = Record<string, number[][]> | null | undefined

// The live `C#<ticker>/PRICE` items carry OHLCV bars: [timestampMs, open, high, low, close,
// volume]. The chart plots the close (index 4) — index 1 was the open, which drew a series
// that did not match the price the page shows next to it. Older/simpler payloads still
// arrive as [timestampMs, price] pairs, and those are still accepted.
const CLOSE_INDEX = 4
const TRADING_DAYS = { '1M': 21, '6M': 126 } as const

export function closeOf(bar: number[]): number {
  const value = bar.length > CLOSE_INDEX ? bar[CLOSE_INDEX] : bar[1]
  return Number(value)
}

// Today's items have 1D/1W/3M/1Y/5Y and no 1M/6M, so the two short tabs asked for a key
// that was never written and rendered "Price chart temporarily unavailable". Until every
// published item carries 1M/6M, take them from the newest 21 / 126 points of 1Y.
function pointsFor(history: PriceHistory, range: Range): number[][] {
  const direct = history?.[range]
  if (direct && direct.length > 0) return direct
  if (range !== '1M' && range !== '6M') return []
  const source = history?.['1Y']
  if (!source || source.length === 0) return []
  return source.slice(-TRADING_DAYS[range])
}

export function seriesForRange(history: PriceHistory, range: Range) {
  const points = pointsFor(history, range)
  if (!points || points.length === 0) return []
  const shortRange = range === '1M' || range === '6M'
  return points
    .map((bar) => {
      const price = closeOf(bar)
      if (!Number.isFinite(price)) return null
      const d = new Date(bar[0])
      const label = shortRange
        ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
        : d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
      return { label, price: Number(price.toFixed(2)) }
    })
    .filter((point): point is { label: string; price: number } => point !== null)
}

export function PriceChart({
  ticker,
  history,
}: {
  ticker: string
  history: PriceHistory
}) {
  const [range, setRange] = useState<Range>('1Y')
  const data = useMemo(() => seriesForRange(history, range), [history, range])

  const hasData = data.length > 0

  return (
    <div>
      <div
        className="h-[200px] w-full rounded-lg border border-border bg-card p-2 sm:h-[260px]"
        role="img"
        aria-label={`${range} price performance for ${ticker}`}
      >
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: 4 }}>
              <CartesianGrid
                stroke="var(--border)"
                strokeDasharray="4 4"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={{ stroke: 'var(--border)' }}
                tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                minTickGap={24}
              />
              <YAxis
                domain={['auto', 'auto']}
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
                width={48}
                tickFormatter={(v) => `$${Math.round(v)}`}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  backgroundColor: 'var(--card)',
                  fontSize: 12,
                }}
                labelStyle={{ color: 'var(--muted-foreground)' }}
                formatter={(v: number) => [`$${v.toFixed(2)}`, 'Price']}
              />
              <Line
                type="monotone"
                dataKey="price"
                stroke="var(--primary)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: 'var(--primary)' }}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            Price chart temporarily unavailable
          </div>
        )}
      </div>

      <div className="mt-4 flex gap-2" role="group" aria-label="Chart time range">
        {RANGES.map((r) => {
          const selected = r === range
          return (
            <button
              key={r}
              type="button"
              aria-pressed={selected}
              onClick={() => setRange(r)}
              className={cn(
                'h-8 min-w-[44px] rounded-full px-3 text-[13px] font-semibold transition-colors',
                selected
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-secondary text-muted-foreground hover:text-foreground hover:shadow-sm',
              )}
            >
              {r}
            </button>
          )
        })}
      </div>

      <p className="mt-3 text-xs italic text-muted-foreground">
        Historical price charts are provided for informational purposes only.
      </p>
    </div>
  )
}
