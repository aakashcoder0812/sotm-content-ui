import { SectionNumber } from './SectionNumber'
import { Explainer, SplitBar, StatStrip, Takeaway } from './SmartMoneyParts'
import {
  chamberOfTrade,
  chamberPrefix,
  cleanMemberName,
  congressAsOf,
  congressChamberLabel,
  congressStats,
  congressTakeaway,
  fmtAmountRange,
  fmtDate,
  isDisplayable,
  isLate,
  ownerLabel,
  parseCongressionalSnapshot,
  tradeLabel,
  type CongressionalTrade,
} from './smartMoney'

/**
 * Members of Congress card — the site's version of the report's "Big Moves by
 * Members of Congress" page. Wording (member cleaning, owner labels, amount
 * bands, "filed late") is copied from `build-sections.ts`, `congressional_trades`.
 *
 * Takes the raw gold snapshot (`unknown`), validates it, and renders nothing for
 * a status the report hides. No fetching, no Next.js imports.
 */
export function CongressCard({
  snapshot,
  number,
  id,
}: {
  snapshot: unknown
  /** Section number shown before the title ("10"), matching ThesisSection. */
  number?: number
  /** Anchor id for a table-of-contents link. */
  id?: string
}) {
  const data = parseCongressionalSnapshot(snapshot)
  if (!isDisplayable(data) || !data) return null

  const rows = pickRows(data.sections).slice(0, 8)
  const stats = congressStats(data)
  const chamberLabel = congressChamberLabel(data)
  const asOf = congressAsOf(data)
  const coverage =
    chamberLabel === 'House periodic transaction reports'
      ? 'House disclosures only'
      : chamberLabel === 'Senate periodic transaction reports'
        ? 'Senate disclosures'
        : 'House and Senate disclosures'

  return (
    <section
      id={id}
      aria-labelledby="congress-card-title"
      data-testid="congress-card"
      className="scroll-mt-24 rounded-xl border border-border bg-card p-5 shadow-sm"
    >
      <header className="mb-3 border-b border-border pb-3">
        <h3 id="congress-card-title" className="flex items-center gap-2.5 font-heading text-base font-bold text-foreground">
          <SectionNumber number={number} />
          <span>Members of Congress</span>
        </h3>
        <p className="mt-1 text-[11px] uppercase tracking-[0.05em] text-muted-foreground">
          {chamberLabel}
        </p>
      </header>

      {data.status === 'no_recent_activity' ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          No disclosed trades in the last 12 months.
        </p>
      ) : (
        <>
          <Explainer>
            Members of Congress must report their stock trades within 45 days (the STOCK Act), including a
            spouse&apos;s or child&apos;s. Filings give a dollar range, never an exact amount.
          </Explainer>

          <StatStrip stats={stats.tiles} />
          <SplitBar
            positive={stats.buys}
            negative={stats.sells}
            positiveLabel={stats.buys === 1 ? 'purchase' : 'purchases'}
            negativeLabel={stats.sells === 1 ? 'sale' : 'sales'}
          />

          <Takeaway>{congressTakeaway(stats)}</Takeaway>

          <p className="mb-1 mt-4 text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
            Most recent disclosures
          </p>

          <ul className="flex flex-col divide-y divide-border">
            {rows.map((trade, index) => (
              <li key={`${trade.member_name}-${trade.transaction_date}-${index}`} className="py-2.5">
                <div className="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                  <div className="min-w-0">
                    {/* Never truncate a member or their party/state: at 390px
                        "Nancy Pelosi..." was dropping "· Democrat, CA11". */}
                    <p className="whitespace-normal break-words text-sm font-medium text-foreground">
                      {chamberPrefix(trade)} {cleanMemberName(trade.member_name)}
                      {memberAffiliation(trade) && (
                        <span className="font-normal text-muted-foreground"> · {memberAffiliation(trade)}</span>
                      )}
                      <ChamberBadge chamber={chamberOfTrade(trade)} />
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {tradeLabel(trade.transaction_type)}
                      {ownerLabel(trade.owner) ? ` · ${ownerLabel(trade.owner)}'s account` : ''}
                      {isLate(trade) ? ' · filed late' : ''}
                    </p>
                  </div>
                  <span className="shrink-0 sm:text-right">
                    <span className="block font-mono text-xs font-semibold text-foreground">
                      {fmtAmountRange(trade.amount_min, trade.amount_max, trade.amount_range)}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {fmtDate(trade.transaction_date)}
                      {trade.filing_date ? ` · filed ${fmtDate(trade.filing_date)}` : ''}
                    </span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <footer className="mt-4 border-t border-border pt-3 text-[11px] leading-relaxed text-muted-foreground">
        <p>
          {coverage}, filed up to 45 days after the trade
          {asOf ? `; as of ${fmtDate(asOf)}` : ''}. Informational context, not a signal.
        </p>
        <SourceLinks sources={data.sources} />
      </footer>
    </section>
  )
}

/**
 * `all_trades` carries the `late` flag the parser computes; `recent_trades` is
 * the short list. Prefer the fuller one, newest first, one row per disclosure.
 */
function pickRows(sections: {
  all_trades?: CongressionalTrade[]
  recent_trades?: CongressionalTrade[]
  purchases?: CongressionalTrade[]
  sales?: CongressionalTrade[]
}): CongressionalTrade[] {
  const source = sections.all_trades?.length ? sections.all_trades : sections.recent_trades ?? []
  const seen = new Set<string>()
  const rows: CongressionalTrade[] = []
  for (const trade of [...source].sort(byTradeDateDesc)) {
    const key = [
      trade.member_name,
      chamberOfTrade(trade),
      trade.transaction_type,
      trade.transaction_date,
      trade.amount_min,
      trade.amount_max,
      trade.asset_description,
    ].join('|')
    if (seen.has(key)) continue
    seen.add(key)
    rows.push(trade)
  }
  return rows
}

function byTradeDateDesc(a: CongressionalTrade, b: CongressionalTrade): number {
  const left = Date.parse(`${(a.transaction_date ?? '').slice(0, 10)}T00:00:00Z`)
  const right = Date.parse(`${(b.transaction_date ?? '').slice(0, 10)}T00:00:00Z`)
  return (Number.isFinite(right) ? right : 0) - (Number.isFinite(left) ? left : 0)
}

/** "Democrat · CA11" -> "Democrat, CA11"; falls back to the district alone. */
function ChamberBadge({ chamber }: { chamber: 'House' | 'Senate' }) {
  return (
    <span
      data-testid="chamber-badge"
      className="ml-1.5 inline-flex items-center rounded border border-border bg-secondary px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase leading-none tracking-[0.05em] text-muted-foreground"
    >
      {chamber}
    </span>
  )
}

function memberAffiliation(trade: CongressionalTrade): string {
  const parts = [trade.party, trade.state_district].filter((part): part is string => !!part && part !== 'null')
  return parts.join(', ')
}

function SourceLinks({ sources }: { sources?: { label?: string; url?: string }[] }) {
  const links = (sources ?? []).filter((source) => source?.url).slice(0, 3)
  if (!links.length) return null
  return (
    <p className="mt-1">
      Source:{' '}
      {links.map((source, index) => (
        <span key={source.url}>
          {index > 0 && ', '}
          <a
            href={source.url}
            target="_blank"
            rel="noreferrer noopener"
            className="underline decoration-dotted underline-offset-2 hover:text-primary"
          >
            {source.label || 'Official House disclosure'}
          </a>
        </span>
      ))}
    </p>
  )
}
