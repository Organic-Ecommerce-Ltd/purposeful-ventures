import {useEffect, useState} from 'react'
import {getPublishedId, useDocumentStore, type ObjectInputProps} from 'sanity'

type Page = {_id: string; title: string | null}

/** Page titles named in the banner before it says "and N more". */
const NAMED_PAGES = 3

/**
 * The global block's whole form, under a warning that stays in view while it is edited. Editors mostly
 * arrive here by clicking a global block on a page in Presentation, where it looks like any other block,
 * so the form says loudly that this is not that page's content. Plain elements only (no @sanity/ui): this
 * file is bundled into the Studio, which loads its own copy of the UI library from Sanity's CDN.
 */
export function GlobalBlockInput(props: ObjectInputProps) {
  const pages = usePagesUsing(props.value?._id as string | undefined)

  return (
    <div>
      <div
        role="note"
        style={{
          // Stays at the top of the form while it scrolls: Presentation scrolls to the field clicked.
          position: 'sticky',
          top: 0,
          zIndex: 2,
          margin: '0 0 1.5rem',
          padding: '0.875rem 1rem',
          borderRadius: '0.25rem',
          borderLeft: '0.375rem solid #c98a00',
          background: '#ffe08a',
          color: '#3d2c00',
          boxShadow: '0 2px 6px rgba(0, 0, 0, 0.15)',
          fontSize: '0.875rem',
          lineHeight: 1.45,
        }}
      >
        <strong style={{display: 'block', fontSize: '1rem', marginBottom: '0.25rem'}}>
          ⚠ You’re editing a global block
        </strong>
        {describe(pages)}
      </div>
      {props.renderDefault(props)}
    </div>
  )
}

function describe(pages: Page[] | null) {
  const rest = 'Changes here aren’t just for one page: they show on every page that uses this block.'
  if (!pages) return rest
  if (!pages.length) return 'It isn’t on any page yet. Once placed, changes here show on every page that uses it.'

  const named = pages.slice(0, NAMED_PAGES).map((page) => page.title || 'Untitled')
  const more = pages.length - named.length
  return (
    <>
      Changes here show on{' '}
      <strong>
        {pages.length === 1 ? '1 page' : `all ${pages.length} pages`} that use{pages.length === 1 ? 's' : ''} it
      </strong>
      : {named.join(', ')}
      {more ? ` and ${more} more` : ''}.
    </>
  )
}

/**
 * The pages a global block is placed on, drafts included, each once; null while loading. Kept up to date
 * as pages change (at most every 5 seconds, as the Presentation banner is).
 */
function usePagesUsing(id: string | undefined): Page[] | null {
  const documentStore = useDocumentStore()
  const [pages, setPages] = useState<Page[] | null>(null)

  useEffect(() => {
    if (!id) return
    const subscription = documentStore
      .listenQuery(
        {fetch: `*[_type == "page" && references($id)]{ _id, title }`, listen: `*[_type == "page"]`},
        {id: getPublishedId(id)},
        {perspective: 'raw', tag: 'global-block-banner', throttleTime: 5_000},
      )
      .subscribe({
        next: (result) => {
          const byPage = new Map<string, Page>()
          for (const page of (result ?? []) as Page[]) {
            const pageId = getPublishedId(page._id)
            // A draft's title is the newer one, so it wins over the published page's.
            if (!byPage.has(pageId) || page._id !== pageId) byPage.set(pageId, page)
          }
          setPages([...byPage.values()].sort((a, b) => (a.title ?? '').localeCompare(b.title ?? '')))
        },
        // Can't tell: say the general thing rather than a wrong count.
        error: () => setPages(null),
      })
    return () => subscription.unsubscribe()
  }, [documentStore, id])

  return pages
}
