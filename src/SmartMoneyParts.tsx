import type { ReactNode } from 'react'

/**
 * Small presentational pieces shared by the Hedge Funds and Congress cards:
 * the report's big-number strip, a two-sided split bar and the takeaway line.
 * Pure markup, no data handling.
 */

export type Stat = { value: string; label: string }

/** The report's "big-number strip": 3-4 headline figures with a caption each. */
export function StatStrip({ stats }: { stats: Stat[] }) {
  if (!stats.length) return null
  return (
    <dl
      data-testid="smart-money-stats"
      className={`mt-4 grid gap-2 sm:gap-3 ${stats.length >= 5 ? 'grid-cols-2 sm:grid-cols-5' : stats.length >= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}
    >
      {stats.map((stat) => (
        <div key={stat.label} className="rounded-lg border border-border bg-secondary/60 px-2 py-3 text-center">
          <dd className="font-heading text-xl font-extrabold leading-none text-primary sm:text-2xl">{stat.value}</dd>
          <dt className="mt-1.5 text-[10px] uppercase leading-tight tracking-[0.05em] text-muted-foreground sm:text-[11px]">
            {stat.label}
          </dt>
        </div>
      ))}
    </dl>
  )
}

/** Green/red proportional bar, e.g. adds vs cuts or purchases vs sales. */
export function SplitBar({
  positive,
  negative,
  positiveLabel,
  negativeLabel,
}: {
  positive: number
  negative: number
  positiveLabel: string
  negativeLabel: string
}) {
  const total = positive + negative
  if (total <= 0) return null
  const pct = Math.round((positive / total) * 100)
  return (
    <div className="mt-4" data-testid="smart-money-split">
      <div
        className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
        role="img"
        aria-label={`${positive} ${positiveLabel}, ${negative} ${negativeLabel}`}
      >
        {positive > 0 && <div className="h-full bg-primary" style={{ width: `${pct}%` }} />}
        {negative > 0 && <div className="h-full bg-destructive" style={{ width: `${100 - pct}%` }} />}
      </div>
      <div className="mt-1.5 flex justify-between text-xs font-medium">
        <span className="text-primary">
          {positive} {positiveLabel}
        </span>
        <span className="text-destructive">
          {negative} {negativeLabel}
        </span>
      </div>
    </div>
  )
}

/** "What this means" line, styled like the thesis hero card's accent. */
export function Takeaway({ children }: { children: ReactNode }) {
  return (
    <div
      data-testid="smart-money-takeaway"
      className="mt-4 rounded-lg border-l-4 border-primary bg-primary/5 px-4 py-3 text-sm leading-relaxed text-foreground"
    >
      <span className="font-semibold">What it tells us: </span>
      {children}
    </div>
  )
}

/** One-sentence "what is this?" line shown under the card title. */
export function Explainer({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-pretty text-[13px] italic leading-relaxed text-muted-foreground">{children}</p>
}
