import { SectionNumber } from './SectionNumber'
import { Explainer, SplitBar, StatStrip, Takeaway, type Stat } from './SmartMoneyParts'
import {
  fmtDate,
  fmtShares,
  institutionalSummaryText,
  institutionalTakeaway,
  quarterLabel,
  isDisplayable,
  managerLabel,
  institutionalCounts,
  parseInstitutionalSnapshot,
  signedShares,
  type InstitutionalSnapshot,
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
  number,
  id,
}: {
  snapshot: unknown
  principals?: Record<string, string>
  /** Section number shown before the title ("09"), matching ThesisSection. */
  number?: number
  /** Anchor id for a table-of-contents link. */
  id?: string
}) {
  const data = parseInstitutionalSnapshot(snapshot)
  if (!isDisplayable(data) || !data) return null

  const counts = institutionalCounts(data)
  const adds = (data.sections.top_adds ?? []).slice(0, 5).filter(isAdd)
  const cuts = (data.sections.top_cuts ?? []).slice(0, 5).filter(isCut)
  // "Notable managers" is a third view of the same rows the two lists above
  // already show, so only managers not listed yet survive here; the block
  // disappears when nothing is left.
  const listed = new Set([...adds, ...cuts].map(moveKey))
  const seen = new Set<string>()
  const notable = (data.sections.notable_moves ?? [])
    .filter((move) => move.is_notable_manager)
    .filter((move) => {
      const key = moveKey(move)
      if (listed.has(key) || seen.has(key)) return false
      seen.add(key)
      return true
    })
    .slice(0, 5)

  return (
    <section
      id={id}
      aria-labelledby="hedge-funds-card-title"
      data-testid="hedge-funds-card"
      className="scroll-mt-24 rounded-xl border border-border bg-card p-5 shadow-sm"
    >
      <header className="mb-3 border-b border-border pb-3">
        <h3 id="hedge-funds-card-title" className="flex items-center gap-2.5 font-heading text-base font-bold text-foreground">
          <SectionNumber number={number} />
          <span>Hedge Funds &amp; Billionaires</span>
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
          <Explainer>
            Big investors managing over $100M must disclose what they own 45 days after each quarter ends (SEC Form
            13F). Here is who bought or sold this stock, and how many funds hold it.
          </Explainer>

          <p className="mt-3 text-pretty text-sm font-medium leading-relaxed text-foreground">
            {institutionalSummaryText(data)}
          </p>

          <StatStrip stats={hedgeStats(data)} />
          <SplitBar
            positive={counts.added}
            negative={counts.sold}
            positiveLabel="added or opened"
            negativeLabel="cut or exited"
          />

          <Takeaway>{institutionalTakeaway(data)}</Takeaway>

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
          {data.as_of_date ? `; as of ${fmtDate(data.as_of_date)}` : ''}. Context, not a recommendation.
        </p>
        <SourceLinks sources={data.sources} />
      </footer>
    </section>
  )
}

function hedgeStats(data: InstitutionalSnapshot): Stat[] {
  const { added, sold } = institutionalCounts(data)
  const stats: Stat[] = []
  const quarter = quarterLabel(data.period?.end_date ?? data.as_of_date)
  if (quarter) stats.push({ value: quarter, label: 'Filing quarter' })
  if (typeof data.summary.holder_count === 'number') {
    stats.push({ value: data.summary.holder_count.toLocaleString('en-US'), label: 'Managers holding it' })
  }
  if (added + sold > 0) {
    stats.push({ value: String(added), label: 'Added or opened' })
    stats.push({ value: String(sold), label: 'Cut or exited' })
  }
  return stats
}

function isAdd(move: InstitutionalMove): boolean {
  return move.movement_type === 'add' || move.movement_type === 'new_position'
}

function isCut(move: InstitutionalMove): boolean {
  return move.movement_type === 'cut' || move.movement_type === 'exited'
}

/** Identity used to spot a manager already listed above (same manager, same move). */
function moveKey(move: InstitutionalMove): string {
  return `${move.manager_cik || move.manager_name}|${move.movement_type}`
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
          <li
            key={`${move.manager_cik ?? move.manager_name}-${index}`}
            className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3"
          >
            <div className="min-w-0">
              {/* Never truncate a manager: at 390px the person is the point. */}
              <p className="whitespace-normal break-words text-sm font-medium text-foreground">
                {managerLabel(move.manager_name, principals)}
              </p>
              <p className="text-xs text-muted-foreground">{describeMove(move)}</p>
            </div>
            <span
              className={`shrink-0 font-mono text-xs font-semibold sm:text-right ${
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
