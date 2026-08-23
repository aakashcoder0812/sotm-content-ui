import { cn } from './cn'
import { BullBearSplit } from './BullBearSplit'
import { FinancialsTable, type FinancialsRow } from './FinancialsTable'

export type ThesisBlock =
  | { kind: 'paragraph'; text: string }
  | { kind: 'bullBear'; bull: string[]; bear: string[] }
  | { kind: 'financials'; rows: FinancialsRow[] }
  | { kind: 'quote'; text: string; attribution: string }
  | { kind: 'note'; text: string }

// Renders **bold** spans inside plain text. Deliberately duplicated here
// rather than imported from the frontend's profile-ui.tsx -- this package
// doesn't depend on either consuming app's local files, same reason
// BullBearSplit/FinancialsTable are self-contained (see their own comments).
function renderBold(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return <span key={i}>{part}</span>
  })
}

function Block({ block }: { block: ThesisBlock }) {
  switch (block.kind) {
    case 'paragraph':
      return (
        <p className="text-pretty text-sm leading-relaxed text-foreground">
          {renderBold(block.text)}
        </p>
      )
    case 'bullBear':
      return <BullBearSplit bull={block.bull} bear={block.bear} />
    case 'financials':
      return <FinancialsTable rows={block.rows} />
    case 'quote':
      return (
        <blockquote className="rounded-r-lg border-l-4 border-primary bg-secondary p-4">
          <p className="text-pretty text-[15px] font-medium italic leading-[1.7] text-foreground">
            &ldquo;{block.text}&rdquo;
          </p>
          {block.attribution && (
            <footer className="mt-2 text-xs text-muted-foreground">&mdash; {block.attribution}</footer>
          )}
        </blockquote>
      )
    case 'note':
      return (
        <p className="rounded-lg border border-dashed border-border bg-muted/40 px-4 py-3 text-sm italic text-muted-foreground">
          {block.text}
        </p>
      )
  }
}

// Renders research.sections -- the numbered, anchored thesis cards replacing
// what used to be a single markdown blob (research.body). One shared
// component so the public site and Studio's review preview render every
// block kind identically ("what you approve is what ships"). See the
// round-2 parity plan's design decisions.
export function ThesisSection({
  number,
  heading,
  blocks,
  id,
  className,
}: {
  number: number
  heading: string
  blocks: ThesisBlock[]
  id?: string
  className?: string
}) {
  return (
    <div className={cn('rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6', className)}>
      <h2
        id={id}
        className="mb-3 flex scroll-mt-24 items-center gap-2.5 border-b border-border pb-2 font-heading text-base font-bold text-foreground"
      >
        <span className="font-mono text-[13px] font-bold text-primary">
          {String(number).padStart(2, '0')}
        </span>
        <span>{heading}</span>
      </h2>
      <div className="flex flex-col gap-4">
        {blocks.map((block, i) => (
          <Block key={i} block={block} />
        ))}
      </div>
    </div>
  )
}
