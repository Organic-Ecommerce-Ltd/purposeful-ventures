import type {QuoteValue} from '~/lib/richtext'

/** "Name, Role, Organisation", leaving out what's missing. */
export const attribution = (quote: QuoteValue) =>
  [quote.name, quote.role, quote.organisation].filter(Boolean).join(', ')

/** A quote from a funder or partner (the wireframes' quote atom), with who said it. */
export function Quote({quote, className = ''}: {quote: QuoteValue | null | undefined; className?: string}) {
  if (!quote?.quote) return null
  const who = attribution(quote)
  return (
    <figure className={className}>
      <span aria-hidden="true" className="block type-h2 leading-none">
        &ldquo;
      </span>
      <blockquote className="mt-2 type-h3 font-medium">
        <p>{quote.quote}</p>
      </blockquote>
      {who ? <figcaption className="mt-4 type-small text-muted">{who}</figcaption> : null}
    </figure>
  )
}
