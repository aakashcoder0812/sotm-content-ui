import {
  fmtShares,
  isDisplayable,
  managerLabel,
  parseInstitutionalSnapshot,
  signedShares,
  type InstitutionalMove,
} from './smartMoney'

/**
 * Hedge Funds & Billionaires card — the site's version of the report's
 * "Big Moves by Hedge Funds & Billionaires" page (wording copied from
 * `build-sections.ts`, `institutional_moves`).
 *
 * Takes the raw gold snapshot (`unknown`) and validates it here: a card is
 * either fully rendered or `null`. No data fetching, no Next.js imports — Studio
 * renders the same component.
 */
export function HedgeFundsCard({
  snapshot,
  principals,
}: {
  snapshot: unknown
  principals?: Record<string, string>
}) {
  const data = parseInstitutionalSnapshot(snapshot)
  if (!isDisplayable(data) || !data) return null

  const adds = (data.sections.top_adds ?? []).slice(0, 5).filter(isAdd)
  const cuts = (data.sections.top_cuts ?? []).slice(0, 5).filter(isCut)
  const notable = (data.sections.notable_moves ?? [])
    .filter((move) => move.is_notable_manager)
    .slice(0, 5)

  return (
    <section
      aria-labelledby="hedge-funds-card-title"
      data-testid="hedge-funds-card"
      className="rounded-xl border border-border bg-card p-5 shadow-sm"
    >
      <header className="mb-3 border-b border-border pb-3">
        <h3 id="hedge-funds-card-title" className="font-heading text-base font-bold text-foreground">
          Hedge Funds &amp; Billionaires
        </h3>
        <p className="mt-1 text-[11px] uppercase tracking-[0.05em] text-muted-foreground">
          Latest 13F filings
        </p>
      </header>

      {data.status === 'no_recent_activity' ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          No new 13F moves by tracked managers this quarter.
        </p>
      ) : (
        <>
          <p className="text-pretty text-sm leading-relaxed text-foreground">
            {data.summary.headline || 'Tracked managers changed their position this quarter.'}
          </p>

          {adds.length > 0 && (
            <MoveList
              title="Top adds"
              moves={adds}
              principals={principals}
            />
          )}
          {cuts.length > 0 && (
            <MoveList
              title="Top cuts & exits"
              moves={cuts}
              principals={principals}
            />
          )}
          {notable.length > 0 && (
            <MoveList
              title="Notable managers"
              moves={notable}
              principals={principals}
            />
          )}
        </>
      )}

      <footer className="mt-4 border-t border-border pt-3 text-[11px] leading-relaxed text-muted-foreground">
        <p>
          Filed up to 45 days after quarter end
          {data.as_of_date ? `; as of ${data.as_of_date}` : ''}. Context, not a recommendation.
        </p>
        <SourceLinks sources={data.sources} />
      </footer>
    </section>
  )
}

function isAdd(move: InstitutionalMove): boolean {
  return move.movement_type === 'add' || move.movement_type === 'new_position'
}

function isCut(move: InstitutionalMove): boolean {
  return move.movement_type === 'cut' || move.movement_type === 'exited'
}

function MoveList({
  title,
  moves,
  principals,
}: {
  title: string
  moves: InstitutionalMove[]
  principals?: Record<string, string>
}) {
  return (
    <div className="mt-4">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">{title}</p>
      <ul className="flex flex-col divide-y divide-border">
        {moves.map((move, index) => (
          <li key={`${move.manager_cik ?? move.manager_name}-${index}`} className="flex items-start justify-between gap-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">
                {managerLabel(move.manager_name, principals)}
              </p>
              <p className="text-xs text-muted-foreground">{describeMove(move)}</p>
            </div>
            <span
              className={`shrink-0 font-mono text-xs font-semibold ${
                move.share_delta >= 0 ? 'text-primary' : 'text-destructive'
              }`}
            >
              {signedShares(move.share_delta)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Same phrasing as the report's `story()` for the three movement shapes. */
function describeMove(move: InstitutionalMove): string {
  if (move.movement_type === 'new_position') {
    return `Opened a position of ${fmtShares(move.current_shares)} shares`
  }
  if (move.movement_type === 'exited') {
    return `Sold its entire position of ${fmtShares(Math.abs(move.share_delta))} shares`
  }
  const pct =
    typeof move.percent_delta === 'number' && Number.isFinite(move.percent_delta)
      ? ` ${Math.abs(move.percent_delta * 100).toFixed(0)}%`
      : ''
  return `${move.share_delta >= 0 ? 'Up' : 'Down'}${pct} to ${fmtShares(move.current_shares)} shares`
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
            {source.label || 'SEC filing'}
          </a>
        </span>
      ))}
    </p>
  )
}
