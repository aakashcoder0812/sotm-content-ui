/**
 * Smart Money snapshot parsing + display helpers.
 *
 * The snapshots come from the ODR gold builders
 * (`layer/shared/odr_institutional_gold.py`, `odr_congressional_gold.py` in
 * sotm-report-lambda) via the site's `/api/member/smart-money/:ticker`. The
 * cards take them as `unknown` and validate here, because the same payload also
 * ships to Studio and the PDF: a shape change must degrade to "no card", never
 * to a crash or a half-rendered table.
 *
 * The wording rules are copied from the $1 report, not invented:
 * `lambdas/report-email-sender/src/pdf/build-sections.ts` and `parsers.ts`
 * (`institutional_moves`, `congressional_trades`).
 */

export type InstitutionalMove = {
  manager_cik?: string | null
  manager_name: string
  manager_category?: string
  is_notable_manager?: boolean
  movement_type: string
  current_shares?: number
  previous_shares?: number
  share_delta: number
  percent_delta?: number | null
  current_value_000s?: number
  source_url?: string | null
}

export type InstitutionalSnapshot = {
  schema_version?: string
  source_type?: string
  ticker?: string
  status: 'activity_found' | 'no_recent_activity' | 'unavailable' | 'stale' | 'error'
  as_of_date?: string
  generated_at?: string
  period?: { label?: string; start_date?: string; end_date?: string }
  stale_after?: string
  summary: {
    headline?: string
    one_liner?: string
    bullets?: string[]
    movement_count?: number
    holder_count?: number
    holder_count_note?: string
    by_type?: Record<string, number>
  }
  sections: {
    top_adds?: InstitutionalMove[]
    top_cuts?: InstitutionalMove[]
    notable_moves?: InstitutionalMove[]
    notable_held?: InstitutionalMove[]
    methodology_note?: string
  }
  sources?: { label?: string; url?: string }[]
  quality?: { warnings?: string[]; limits?: string[] }
}

export type CongressionalTrade = {
  party?: string | null
  member_name: string
  /** Absent on older gold snapshots: those are House rows. */
  source_chamber?: string | null
  source_label?: string | null
  state_district?: string | null
  owner?: string | null
  asset_description?: string
  asset_type?: string | null
  transaction_type: string
  transaction_date?: string | null
  filing_date?: string | null
  amount_min?: number | null
  amount_max?: number | null
  amount_range?: string | null
  late?: boolean
}

export type CongressionalSnapshot = {
  schema_version?: string
  source_type?: string
  ticker?: string
  status: 'activity_found' | 'no_recent_activity' | 'unavailable' | 'stale' | 'error'
  as_of_date?: string
  generated_at?: string
  period?: { label?: string; start_date?: string; end_date?: string }
  stale_after?: string
  summary: {
    headline?: string
    one_liner?: string
    bullets?: string[]
    trade_count?: number
    member_count?: number
    late_filing_count?: number
    spouse_or_child_count?: number
    by_chamber?: Record<string, { trade_count?: number; member_count?: number }>
    senator_count?: number
    representative_count?: number
    by_type?: Record<string, number>
  }
  sections: {
    recent_trades?: CongressionalTrade[]
    all_trades?: CongressionalTrade[]
    purchases?: CongressionalTrade[]
    sales?: CongressionalTrade[]
    methodology_note?: string
  }
  sources?: { label?: string; url?: string }[]
  quality?: { warnings?: string[]; limits?: string[] }
}

const VALID_STATUSES = ['activity_found', 'no_recent_activity', 'unavailable', 'stale', 'error'] as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isPast(iso: unknown): boolean {
  if (typeof iso !== 'string' || !iso) return false
  const at = Date.parse(iso)
  return Number.isFinite(at) && at < Date.now()
}

function isMove(value: unknown): value is InstitutionalMove {
  return (
    isRecord(value) &&
    typeof value.manager_name === 'string' &&
    typeof value.movement_type === 'string' &&
    typeof value.share_delta === 'number'
  )
}

function isTrade(value: unknown): value is CongressionalTrade {
  return (
    isRecord(value) &&
    typeof value.member_name === 'string' &&
    typeof value.transaction_type === 'string'
  )
}

function moves(value: unknown): InstitutionalMove[] {
  return Array.isArray(value) ? value.filter(isMove) : []
}

function trades(value: unknown): CongressionalTrade[] {
  return Array.isArray(value) ? value.filter(isTrade) : []
}

/**
 * Shape check for a 13F snapshot. Returns null for anything the card must not
 * render: wrong shape, a status the report hides (unavailable/stale/error), or
 * a `stale_after` that has passed.
 */
export function parseInstitutionalSnapshot(raw: unknown): InstitutionalSnapshot | null {
  if (!isRecord(raw)) return null
  const status = raw.status
  if (typeof status !== 'string' || !VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) return null
  if (!isRecord(raw.summary) || !isRecord(raw.sections)) return null
  if (isPast(raw.stale_after)) return null
  return raw as unknown as InstitutionalSnapshot
}

/** Same contract for the congressional snapshot. */
export function parseCongressionalSnapshot(raw: unknown): CongressionalSnapshot | null {
  if (!isRecord(raw)) return null
  const status = raw.status
  if (typeof status !== 'string' || !VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number])) return null
  if (!isRecord(raw.summary) || !isRecord(raw.sections)) return null
  if (isPast(raw.stale_after)) return null
  return raw as unknown as CongressionalSnapshot
}

export function isDisplayable(snapshot: { status: string } | null): boolean {
  return !!snapshot && (snapshot.status === 'activity_found' || snapshot.status === 'no_recent_activity')
}

/** Older snapshots have no source_chamber: they are House disclosures. */
export function chamberOfTrade(trade: { source_chamber?: string | null }): 'House' | 'Senate' {
  return String(trade?.source_chamber ?? '').toLowerCase() === 'senate' ? 'Senate' : 'House'
}

/** The PDF's member-item prefix: Sen. for senators, Rep. for representatives. */
export function chamberPrefix(trade: { source_chamber?: string | null }): 'Sen.' | 'Rep.' {
  return chamberOfTrade(trade) === 'Senate' ? 'Sen.' : 'Rep.'
}

/** Newest filing date in the rows; falls back to snapshot.as_of_date when no rows are dated. */
export function congressAsOf(snapshot: CongressionalSnapshot): string | undefined {
  const rows = snapshot.sections.all_trades?.length
    ? snapshot.sections.all_trades
    : snapshot.sections.recent_trades ?? []
  const dates = rows
    .map((t) => (t.filing_date ?? '').slice(0, 10))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort()
  return dates.length ? dates[dates.length - 1] : snapshot.as_of_date
}

/** Which chambers the snapshot's rows actually cover -> card subtitle. */
export function congressChamberLabel(snapshot: CongressionalSnapshot): string {
  const rows = snapshot.sections.all_trades?.length
    ? snapshot.sections.all_trades
    : snapshot.sections.recent_trades ?? []
  let hasHouse = rows.some((t) => chamberOfTrade(t) === 'House')
  let hasSenate = rows.some((t) => chamberOfTrade(t) === 'Senate')
  if (!rows.length) {
    const byChamber = snapshot.summary.by_chamber
    if (byChamber) {
      hasHouse = (byChamber.House?.trade_count ?? 0) > 0
      hasSenate = (byChamber.Senate?.trade_count ?? 0) > 0
    }
    if (!hasHouse && !hasSenate) {
      const warnings = (snapshot.quality?.warnings ?? []).join(' ').toLowerCase()
      if (warnings.includes('house of representatives periodic transaction reports only')) return 'House periodic transaction reports'
      return 'House and Senate periodic transaction reports'
    }
  }
  if (hasHouse && hasSenate) return 'House and Senate periodic transaction reports'
  if (hasSenate) return 'Senate periodic transaction reports'
  return 'House periodic transaction reports'
}

/** `new_position` -> `New position`, same title-casing the PDF uses. */
export function movementLabel(value: string): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())
}

/** The PDF's wording for a transaction type. */
export function tradeLabel(value: string): string {
  if (value === 'sale_partial') return 'Partial sale'
  if (value === 'purchase') return 'Purchase'
  if (value === 'sale') return 'Sale'
  if (value === 'exchange') return 'Exchange'
  return movementLabel(value)
}

/** STOCK Act account wording (build-sections.ts `ownerLabel`). */
export function ownerLabel(owner?: string | null): string | null {
  if (owner === 'spouse') return 'spouse'
  if (owner === 'dependent_child') return 'dependent child'
  if (owner === 'joint') return 'joint account'
  return null
}

/** House filings carry honorifics and repeated given names ("Scott Scott Franklin"). */
export function cleanMemberName(name: string): string {
  const words = name
    .replace(/\b(Hon|Mr|Mrs|Ms|Dr)\.?(?=\s)/gi, ' ')
    .split(/\s+/)
    .filter(Boolean)
  const out: string[] = []
  for (const word of words) {
    if (out.length && out[out.length - 1].toLowerCase() === word.toLowerCase()) continue
    out.push(word)
  }
  return out.join(' ')
}

export function fmtShares(value?: number | null): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—'
  return Math.round(value).toLocaleString('en-US')
}

/** `+1,234,567` / `-45,000`, as printed in the report's index-fund table. */
export function signedShares(delta?: number | null): string {
  if (typeof delta !== 'number' || !Number.isFinite(delta)) return '—'
  return `${delta >= 0 ? '+' : '-'}${fmtShares(Math.abs(delta))}`
}

/** `$1,001 - $15,000`; falls back to the disclosed range string. */
export function fmtAmountRange(min?: number | null, max?: number | null, fallback?: string | null): string {
  if (fallback && fallback.trim()) return fallback
  if (typeof min === 'number' && typeof max === 'number' && Number.isFinite(min) && Number.isFinite(max)) {
    return `$${Math.round(min).toLocaleString('en-US')} – $${Math.round(max).toLocaleString('en-US')}`
  }
  return '—'
}

export function fmtDate(iso?: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso.length <= 10 ? `${iso}T00:00:00Z` : iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
}

/** STOCK Act: a trade must be reported within 45 days. */
export function isLate(trade: CongressionalTrade): boolean {
  if (typeof trade.late === 'boolean') return trade.late
  const traded = trade.transaction_date
  const filed = trade.filing_date
  if (!traded || !filed) return false
  const a = Date.parse(`${traded.slice(0, 10)}T00:00:00Z`)
  const b = Date.parse(`${filed.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false
  return b - a > 45 * 24 * 60 * 60 * 1000
}

/**
 * Principals behind the roster's display names, so a card can say
 * "Pershing Square (Bill Ackman)" without the gold snapshot carrying people.
 * Mirrors the `principal` column of `data/manager_roster.csv` in
 * sotm-report-lambda; unknown or new managers simply render without a name.
 */
export const MANAGER_PRINCIPALS: Record<string, string> = {
  'ARK Invest': 'Cathie Wood',
  'Altimeter Capital': 'Brad Gerstner',
  'Appaloosa': 'David Tepper',
  'AQR Capital': 'Cliff Asness',
  'Akre Capital': 'Chuck Akre',
  'Baupost Group': 'Seth Klarman',
  'Baron Funds': 'Ron Baron',
  'Berkshire Hathaway': 'Warren Buffett',
  'Bridgewater Associates': 'Ray Dalio',
  'Coatue': 'Philippe Laffont',
  'D1 Capital': 'Dan Sundheim',
  'Dalal Street': 'Mohnish Pabrai',
  'Duquesne Family Office': 'Stanley Druckenmiller',
  'Elliott Management': 'Paul Singer',
  'Fairfax Financial': 'Prem Watsa',
  'Fairholme Capital': 'Bruce Berkowitz',
  'Fisher Investments': 'Ken Fisher',
  'Fundsmith': 'Terry Smith',
  'Gates Foundation Trust': 'Bill Gates',
  'Greenlight Capital': 'David Einhorn',
  // Legacy display name: gold snapshots published before the 2026-12-04 roster
  // rename still carry it, and they must not lose the principal (the label
  // separator keeps the brackets from doubling).
  'Greenlight Capital (DME)': 'David Einhorn',
  'H&H International': 'Duan Yongping',
  'Himalaya Capital': 'Li Lu',
  'Icahn Capital': 'Carl Icahn',
  'Lone Pine Capital': 'Stephen Mandel',
  'Maverick Capital': 'Lee Ainslie',
  'Millennium Management': 'Israel Englander',
  'Oakmark Funds': 'Bill Nygren',
  'Oaktree Capital': 'Howard Marks',
  'Omega Family Office': 'Leon Cooperman',
  'Paulson & Co': 'John Paulson',
  'Pershing Square': 'Bill Ackman',
  'Point72': 'Steve Cohen',
  'Renaissance Technologies': 'Jim Simons',
  'Soros Fund Management': 'George Soros',
  'Starboard Value': 'Jeff Smith',
  'Situational Awareness': 'Leopold Aschenbrenner',
  'TCI Fund Management': 'Chris Hohn',
  'Third Point': 'Dan Loeb',
  'Tiger Global': 'Chase Coleman',
  'Trian Partners': 'Nelson Peltz',
  'Viking Global': 'Andreas Halvorsen',
}

/** `Pershing Square (Bill Ackman)`, or just the name when the person is unknown. */
export function managerLabel(name: string, principals: Record<string, string> = MANAGER_PRINCIPALS): string {
  const principal = principals[name]
  if (!principal) return name
  // Some display names already carry a parenthetical ("Capital Group (Global
  // Investors)"); wrapping the person too would read "(X) (Y)", so those use a
  // separator instead.
  if (name.includes('(') || name.includes(')')) return `${name} · ${principal}`
  return `${name} (${principal})`
}

/**
 * One plain-English sentence for the 13F card, built from the gold counts
 * rather than repeating the report's machine wording ("NVDA had 3
 * institutional 13F movement(s) in the latest comparable period.").
 *
 * "4 tracked funds changed their NVDA stake last quarter: 2 added (1 new),
 * 2 sold (1 exited)." Falls back to the gold headline only when the snapshot
 * carries no usable counts.
 */
export function institutionalSummaryText(snapshot: InstitutionalSnapshot): string {
  const byType = snapshot.summary.by_type ?? {}
  const count = (key: string) => (typeof byType[key] === 'number' ? (byType[key] as number) : 0)
  const added = count('add') + count('new_position')
  const sold = count('cut') + count('exited')
  const total = added + sold
  if (total <= 0) {
    return snapshot.summary.headline || 'Tracked managers changed their position last quarter.'
  }

  const ticker = snapshot.ticker ? ` ${snapshot.ticker}` : ''
  const subject = total === 1 ? '1 tracked fund changed its' : `${total} tracked funds changed their`
  const parts: string[] = []
  if (added > 0) parts.push(`${added} added${count('new_position') ? ` (${count('new_position')} new)` : ''}`)
  if (sold > 0) parts.push(`${sold} sold${count('exited') ? ` (${count('exited')} exited)` : ''}`)
  return `${subject}${ticker} stake last quarter: ${parts.join(', ')}.`
}

/** Added vs sold counts from the gold `by_type` (new positions count as adds, exits as sells). */
export function institutionalCounts(snapshot: InstitutionalSnapshot): { added: number; sold: number } {
  const byType = snapshot.summary.by_type ?? {}
  const count = (key: string) => (typeof byType[key] === 'number' ? (byType[key] as number) : 0)
  return { added: count('add') + count('new_position'), sold: count('cut') + count('exited') }
}

/** "2026-06-30" -> "Q2 2026"; null when the date does not parse. */
export function quarterLabel(iso?: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso.length <= 10 ? `${iso}T00:00:00Z` : iso)
  if (Number.isNaN(date.getTime())) return null
  return `Q${Math.floor(date.getUTCMonth() / 3) + 1} ${date.getUTCFullYear()}`
}

/**
 * The "so what" for the 13F card. Deliberately hedged, no recommendation: the
 * report's own callout says 13F is delayed context, not a signal.
 */
export function institutionalTakeaway(snapshot: InstitutionalSnapshot): string {
  const { added, sold } = institutionalCounts(snapshot)
  const holders = snapshot.summary.holder_count
  const held =
    typeof holders === 'number' ? ` ${holders.toLocaleString('en-US')} managers reported owning it in total.` : ''
  if (added + sold <= 0) return `No tracked manager changed its stake last quarter.${held}`
  const lean =
    added > sold * 1.25
      ? 'More funds were buying than selling, a modest vote of confidence from big money'
      : sold > added * 1.25
        ? 'More funds were trimming than adding, so big money was a little cooler on it'
        : 'Buyers and sellers roughly cancelled out, so big money was not leaning either way'
  return `${lean}.${held} The filings are about 45 days old, so treat them as context, not a signal.`
}

export type CongressStats = {
  members: number
  senators: number
  representatives: number
  trades: number
  buys: number
  sells: number
  family: number
  late: number
  tiles: { value: string; label: string }[]
}

/** Headline figures for the Congress card: gold summary counts, else counted from the rows. */
export function congressStats(snapshot: CongressionalSnapshot): CongressStats {
  const rows = snapshot.sections.all_trades?.length
    ? snapshot.sections.all_trades
    : snapshot.sections.recent_trades ?? []
  const byType = snapshot.summary.by_type ?? {}
  const typeCount = (...keys: string[]) =>
    keys.reduce((n, k) => n + (typeof byType[k] === 'number' ? (byType[k] as number) : 0), 0)
  const rowBuys = rows.filter((t) => t.transaction_type === 'purchase').length
  const rowSells = rows.filter((t) => t.transaction_type.startsWith('sale')).length
  const buys = Object.keys(byType).length ? typeCount('purchase') : rowBuys
  const sells = Object.keys(byType).length ? typeCount('sale', 'sale_partial', 'sale_full') : rowSells
  const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
  const members = num(snapshot.summary.member_count, new Set(rows.map((t) => cleanMemberName(t.member_name))).size)
  const tradeRows = rows
  const rowSenatorNames = new Set(
    tradeRows.filter((t) => chamberOfTrade(t) === 'Senate').map((t) => cleanMemberName(t.member_name)),
  )
  const rowRepNames = new Set(
    tradeRows.filter((t) => chamberOfTrade(t) === 'House').map((t) => cleanMemberName(t.member_name)),
  )
  const byChamber = snapshot.summary.by_chamber
  const senators = num(
    snapshot.summary.senator_count,
    typeof byChamber?.Senate?.member_count === 'number' ? byChamber.Senate.member_count : rowSenatorNames.size,
  )
  const representatives = num(
    snapshot.summary.representative_count,
    typeof byChamber?.House?.member_count === 'number' ? byChamber.House.member_count : rowRepNames.size,
  )
  const trades = num(snapshot.summary.trade_count, rows.length)
  const family = num(
    snapshot.summary.spouse_or_child_count,
    rows.filter((t) => t.owner === 'spouse' || t.owner === 'dependent_child').length,
  )
  const late = num(snapshot.summary.late_filing_count, rows.filter(isLate).length)
  const tiles = [
    { value: String(senators), label: 'Senators' },
    { value: String(representatives), label: 'Representatives' },
    { value: String(trades), label: 'Trades filed' },
    { value: `${family} of ${trades}`, label: 'In spouse or child accounts' },
    { value: String(late), label: 'Filed past the deadline' },
  ]
  return { members, senators, representatives, trades, buys, sells, family, late, tiles }
}

export function congressSubject(stats: { senators: number; representatives: number }): string {
  const parts: string[] = []
  if (stats.senators) parts.push(`${stats.senators} ${stats.senators === 1 ? 'senator' : 'senators'}`)
  if (stats.representatives) {
    parts.push(`${stats.representatives} ${stats.representatives === 1 ? 'representative' : 'representatives'}`)
  }
  return parts.length ? parts.join(' and ') : 'Members of Congress'
}

export function congressTakeaway(stats: CongressStats): string {
  const { trades, buys, sells, family, late } = stats
  const who = `${congressSubject(stats)} filed ${trades} ${trades === 1 ? 'trade' : 'trades'} in this stock`
  const lean =
    buys > sells * 1.25 ? ', mostly purchases' : sells > buys * 1.25 ? ', mostly sales' : ', a fairly even mix of buying and selling'
  const extras = [
    family > 0 ? `${family} in a spouse's or child's account` : '',
    late > 0 ? `${late} filed late` : '',
  ].filter(Boolean)
  return `${who}${lean}${extras.length ? ` (${extras.join(', ')})` : ''}. Ranges are wide and filings lag, so it is background colour, not a trading signal.`
}
