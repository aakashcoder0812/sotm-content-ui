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
  status: 'activity_found' | 'no_recent_activity' | 'unavailable' | 'stale' | 'error'
  as_of_date?: string
  period?: { label?: string; start_date?: string; end_date?: string }
  stale_after?: string
  summary: {
    headline?: string
    one_liner?: string
    bullets?: string[]
    movement_count?: number
    holder_count?: number
    holder_count_note?: string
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
  status: 'activity_found' | 'no_recent_activity' | 'unavailable' | 'stale' | 'error'
  as_of_date?: string
  period?: { label?: string; start_date?: string; end_date?: string }
  stale_after?: string
  summary: {
    headline?: string
    one_liner?: string
    bullets?: string[]
    trade_count?: number
    member_count?: number
    late_filing_count?: number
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
  return principal ? `${name} (${principal})` : name
}
