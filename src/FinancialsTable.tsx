export interface FinancialsRow {
  metric: string
  value: string
  reading: string
}

// Renders research.financials -- structured balance-sheet rows the writer
// reports via metric|value|reading lines (see core_stock_content_writer/
// SOUL.md's FINANCIALS marker), replacing what used to be an attempted
// markdown table inside `body` (no GFM table support anywhere in this
// stack -- ProseBody deliberately excludes it, see its own comment). Same
// raw-<table> approach as PriceTargetTable, this stack's other structured
// table.
export function FinancialsTable({ rows }: { rows: FinancialsRow[] }) {
  if (rows.length === 0) return null

  return (
    <div className="rounded-lg border border-border bg-card overflow-x-auto">
      <table className="w-full caption-bottom text-sm">
        <thead>
          <tr className="border-b border-border">
            <th className="h-10 px-3 text-left align-middle font-medium text-muted-foreground">Metric</th>
            <th className="h-10 px-3 text-left align-middle font-medium text-muted-foreground">Value</th>
            <th className="h-10 px-3 text-left align-middle font-medium text-muted-foreground">Reading</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-border last:border-0">
              <td className="p-3 align-middle text-foreground">{row.metric}</td>
              <td className="p-3 align-middle font-medium text-foreground">{row.value}</td>
              <td className="p-3 align-middle text-muted-foreground">{row.reading}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
