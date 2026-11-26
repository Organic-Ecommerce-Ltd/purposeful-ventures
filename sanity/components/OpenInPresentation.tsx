import {DesktopIcon} from '@sanity/icons/Desktop'
import {useEffect, useState} from 'react'
import {getPublishedId, useDocumentStore} from 'sanity'
import {useIntentLink, useRouterState} from 'sanity/router'
import {useDocumentPane} from 'sanity/structure'
import {DOCUMENT_HREF_GROQ, LINKABLE_TYPES} from '../pagePaths'

/** Presentation's tool name and the mode its edit links use (sanity.config.ts adds `presentationTool()`). */
const PRESENTATION = 'presentation'

/**
 * "Open in Presentation", beside a document's title in the Structure view: opens Presentation at the page's
 * address, with this document's form beside it. For pages, posts, case studies and announcements (anything with
 * an address). Shown in the document header through `document.unstable_languageFilter` (sanity.config.ts), the
 * Studio's one slot there. Not shown inside Presentation itself. Plain elements only: see GlobalBlockInput.tsx.
 */
export function OpenInPresentation() {
  const {documentId, documentType} = useDocumentPane()
  const tool = useRouterState((state) => (state as {tool?: string}).tool)
  const href = useAddress(documentId)
  const link = useIntentLink({
    intent: 'edit',
    params: {id: documentId, type: documentType, mode: PRESENTATION, preview: href ?? '/'},
  })

  if (tool === PRESENTATION) return null

  const style = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.375rem',
    padding: '0.3125rem 0.625rem 0.3125rem 0.5rem',
    border: '1px solid rgba(134, 144, 160, 0.4)',
    borderRadius: '0.1875rem',
    color: 'inherit',
    fontSize: '0.8125rem',
    fontWeight: 500,
    lineHeight: 1.4,
    textDecoration: 'none',
    whiteSpace: 'nowrap' as const,
  }

  if (!href) {
    return (
      <span style={{...style, opacity: 0.5, cursor: 'not-allowed'}} title="Give it a slug first, so it has an address.">
        <DesktopIcon style={{fontSize: '1.25rem'}} />
        Open in Presentation
      </span>
    )
  }

  return (
    <a
      href={link.href}
      onClick={link.onClick}
      style={style}
      title={`Open ${href} in Presentation, to edit it on the page`}
    >
      <DesktopIcon style={{fontSize: '1.25rem'}} />
      Open in Presentation
    </a>
  )
}

/** The document's address on the site, its draft's if it has one; null without a slug, or while loading. */
function useAddress(documentId: string): string | null {
  const documentStore = useDocumentStore()
  const [href, setHref] = useState<string | null>(null)

  useEffect(() => {
    const subscription = documentStore
      .listenQuery(
        {
          fetch: `*[_id == $id][0]{ "href": ${DOCUMENT_HREF_GROQ} }`,
          // A page's address follows its parents' slugs, so any of them changing can move it.
          listen: `*[_type in ${JSON.stringify(LINKABLE_TYPES)}]`,
        },
        {id: getPublishedId(documentId)},
        {perspective: 'drafts', throttleTime: 1_000, tag: 'open-in-presentation'},
      )
      .subscribe({
        next: (result) => setHref((result as {href?: string | null} | null)?.href ?? null),
        error: () => setHref(null),
      })
    return () => subscription.unsubscribe()
  }, [documentStore, documentId])

  return href
}
