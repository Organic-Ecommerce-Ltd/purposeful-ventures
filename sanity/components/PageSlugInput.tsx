import {useEffect, useState} from 'react'
import {useClient, useFormValue, type SlugInputProps} from 'sanity'
import {MAX_PAGE_DEPTH, PAGE_PARTS_GROQ, isHomePage, joinPath} from '../pagePaths'
import {API_VERSION} from '../siteConfig'

/**
 * The default slug input, plus the page's full URL underneath, updating as you change the
 * slug or the parent. Plain elements only (no @sanity/ui): this file is bundled into the
 * Studio, which loads its own copy of the UI library from Sanity's CDN.
 */
export function PageSlugInput(props: SlugInputProps) {
  const client = useClient({apiVersion: API_VERSION}).withConfig({perspective: 'drafts'})
  const parentId = useFormValue(['parent', '_ref']) as string | undefined
  const slug = props.value?.current

  // The parent's own chain of slugs, e.g. ['portfolio', 'case-studies']. Null while loading.
  const [parentParts, setParentParts] = useState<string[] | null>(parentId ? null : [])

  useEffect(() => {
    if (!parentId) {
      setParentParts([])
      return
    }
    let cancelled = false
    setParentParts(null)
    client
      .fetch<{parts: string[]} | null>(`*[_id == $id][0]{ "parts": ${PAGE_PARTS_GROQ} }`, {
        id: parentId,
      })
      .then((result) => !cancelled && setParentParts(result?.parts ?? []))
      .catch(() => !cancelled && setParentParts([]))
    return () => {
      cancelled = true
    }
    // `client` is recreated on every render, so depend on the id only.
  }, [parentId])

  const parts = parentParts ? [...parentParts, slug] : null
  const isHome = isHomePage({slug, parent: parentId})
  const tooDeep = parts !== null && parts.filter(Boolean).length > MAX_PAGE_DEPTH

  return (
    <div>
      {props.renderDefault(props)}
      <p
        style={{
          margin: '0.75rem 0 0',
          fontSize: '0.8125rem',
          color: 'var(--card-muted-fg-color, #6e7683)',
        }}
      >
        {slug ? (
          <>
            URL:{' '}
            <code style={{fontWeight: 600, color: 'var(--card-fg-color, inherit)'}}>
              {parts ? joinPath(parts) : '…'}
            </code>
            {isHome ? ' (the homepage)' : null}
          </>
        ) : (
          'Set a slug to see this page’s URL.'
        )}
      </p>
      {tooDeep ? (
        <p
          style={{margin: '0.25rem 0 0', fontSize: '0.8125rem', color: 'var(--card-badge-critical-fg-color, #db4437)'}}
        >
          Pages can be nested up to {MAX_PAGE_DEPTH} levels deep.
        </p>
      ) : null}
    </div>
  )
}
