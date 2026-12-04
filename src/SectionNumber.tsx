// The "09"-style number in front of a card title, styled exactly like
// ThesisSection's, so the smart-money cards continue the thesis numbering.
// Renders nothing when no number is given (Studio's preview, older callers).
export function SectionNumber({ number }: { number?: number }) {
  if (number == null) return null
  return <span className="font-mono text-[13px] font-bold text-primary">{String(number).padStart(2, '0')}</span>
}
