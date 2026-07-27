import { cn } from './cn'

export interface PriceTarget {
  current: number
  target: number
  upside: number | null
  asOf: string
}

function fmt(n: number) {
  return `$${n.toFixed(2)}`
}

// Renders research.priceTarget -- the structured replacement for the old
// writer-generated markdown price-target table, which the public site's
// article renderer couldn't render (no GFM table support). Structured field
// in, one component renders it everywhere. See
// docs/content-rendering-parity-design.md.
export function PriceTargetTable({ priceTarget }: { priceTarget: PriceTarget | null | undefined }) {
  if (!priceTarget) return null
  const { current, target, upside, asOf } = priceTarget
  const positive = upside !== null && upside >= 0

  return (
    <div className="rounded-lg border border-border bg-card overflow-x-auto">
      <table className="w-full caption-bottom text-sm">
        <thead>
          <tr className="border-b border-border">
            <th className="h-10 px-3 text-left align-middle font-medium text-muted-foreground">Current price</th>
            <th className="h-10 px-3 text-left align-middle font-medium text-muted-foreground">My price target</th>
            <th className="h-10 px-3 text-left align-middle font-medium text-muted-foreground">Upside</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="p-3 align-middle font-medium text-foreground">{fmt(current)}</td>
            <td className="p-3 align-middle font-medium text-foreground">{fmt(target)}</td>
            <td
              className={cn(
                'p-3 align-middle font-semibold',
                upside === null ? 'text-muted-foreground' : positive ? 'text-primary' : 'text-destructive',
              )}
            >
              {upside === null ? '—' : `${positive ? '+' : ''}${upside.toFixed(1)}%`}
            </td>
          </tr>
        </tbody>
      </table>
      <p className="px-3 pb-3 text-xs italic text-muted-foreground">
        My own estimate, not a guarantee — as of {asOf}.
      </p>
    </div>
  )
}
