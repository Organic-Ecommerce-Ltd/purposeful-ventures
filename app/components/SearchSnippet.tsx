import type {SnippetPart} from '~/lib/search/types'

/** A search result's passage of text, with the words searched for highlighted. */
export function SearchSnippet({parts}: {parts: SnippetPart[]}) {
  return (
    <>
      {parts.map((part, index) =>
        part.match ? (
          <mark key={index} className="bg-surface-strong text-foreground">
            {part.text}
          </mark>
        ) : (
          part.text
        ),
      )}
    </>
  )
}
