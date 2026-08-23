import { cn } from './cn'

// Renders research.bullCase/bearCase -- the structured replacement for the
// bull/bear case, which the writer used to embed as prose inside `body`
// (no two-column layout possible there, ProseBody only allows plain
// headings/bold/italic/lists). Structured field in, one component renders
// it everywhere, same pattern as PriceTargetTable. See
// docs/content-rendering-parity-design.md.
export function BullBearSplit({ bull, bear }: { bull: string[]; bear: string[] }) {
  if (bull.length === 0 && bear.length === 0) return null

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <BullBearColumn label="Bull case" items={bull} tone="bull" />
      <BullBearColumn label="Bear case" items={bear} tone="bear" />
    </div>
  )
}

function BullBearColumn({
  label,
  items,
  tone,
}: {
  label: string
  items: string[]
  tone: 'bull' | 'bear'
}) {
  const positive = tone === 'bull'
  return (
    <div
      className={cn(
        'rounded-lg border p-3',
        positive ? 'border-primary/30 bg-primary/5' : 'border-destructive/30 bg-destructive/5',
      )}
    >
      <p
        className={cn(
          'mb-2 text-xs font-semibold uppercase tracking-wide',
          positive ? 'text-primary' : 'text-destructive',
        )}
      >
        {label}
      </p>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Not provided.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item, i) => (
            <li key={i} className="flex gap-2 text-sm leading-relaxed text-foreground">
              <span
                className={cn(
                  'mt-1.5 size-1.5 shrink-0 rounded-full',
                  positive ? 'bg-primary' : 'bg-destructive',
                )}
                aria-hidden="true"
              />
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
