import ReactMarkdown from 'react-markdown'
import { cn } from './cn'

// Renders research.body -- prose only (headings, bold, italic, lists). No
// remark-gfm: tables/chart data no longer live in this field at all (see
// PriceTargetTable/PriceChart), so nothing structured needs a GFM extension
// here, and this stays the one renderer both Studio's preview and the public
// site use -- what a reviewer approves is what ships, by construction.
export function ProseBody({ body, className }: { body: string; className?: string }) {
  return (
    <div className={cn('prose prose-sm dark:prose-invert max-w-none', className)}>
      <ReactMarkdown
        allowedElements={['h1', 'h2', 'h3', 'h4', 'p', 'strong', 'em', 'ul', 'ol', 'li', 'hr', 'br']}
        unwrapDisallowed
      >
        {body}
      </ReactMarkdown>
    </div>
  )
}
