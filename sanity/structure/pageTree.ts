import {isHomePage, joinPath} from '../pagePaths'

/**
 * Turns the flat list of pages into the order and shape of the Studio's "Page tree":
 * every page, parents before their children, with a depth for indentation and its full URL.
 * Pure on purpose (no Studio imports), so it can be tested on its own.
 */

/** GROQ for the tree: the fields below, for drafts and published documents alike. */
export const PAGE_TREE_QUERY = /* groq */ `*[_type == "page"]{
  _id,
  title,
  "slug": slug.current,
  "parent": parent._ref
}`

export interface PageRow {
  _id: string
  title?: string | null
  slug?: string | null
  /** Id of the parent page. */
  parent?: string | null
}

export interface PageTreeEntry {
  /** Published id. */
  id: string
  title: string
  /** 0 for top-level pages. */
  depth: number
  /** The page's URL, e.g. /portfolio/case-studies. */
  path: string
  childCount: number
  /** The parent is missing or the chain loops: shown at the top level so it can be fixed. */
  detached: boolean
}

const publishedId = (id: string) => id.replace(/^drafts\./, '')

/** Drafts win over their published version: they hold the latest title, slug and parent. */
function latestVersions(rows: readonly PageRow[]): Map<string, PageRow> {
  const byId = new Map<string, PageRow>()
  for (const row of rows) {
    const id = publishedId(row._id)
    const existing = byId.get(id)
    if (!existing || row._id.startsWith('drafts.')) byId.set(id, row)
  }
  return byId
}

const byTitle = (a: PageRow, b: PageRow) =>
  (a.title ?? '').localeCompare(b.title ?? '', undefined, {sensitivity: 'base'}) ||
  (a.slug ?? '').localeCompare(b.slug ?? '')

export function buildPageTree(rows: readonly PageRow[] | null | undefined): PageTreeEntry[] {
  const pages = latestVersions(rows ?? [])

  const childrenOf = new Map<string, PageRow[]>()
  const roots: PageRow[] = []
  const detachedIds = new Set<string>()

  for (const [id, row] of pages) {
    const parentId = row.parent ? publishedId(row.parent) : null
    if (!parentId) {
      roots.push(row)
    } else if (!pages.has(parentId)) {
      roots.push(row) // the parent doesn't exist (any more)
      detachedIds.add(id)
    } else {
      childrenOf.set(parentId, [...(childrenOf.get(parentId) ?? []), row])
    }
  }

  // The homepage first, then everything else alphabetically.
  roots.sort((a, b) => {
    const aHome = isHomePage(a) ? 0 : 1
    const bHome = isHomePage(b) ? 0 : 1
    return aHome - bHome || byTitle(a, b)
  })

  const entries: PageTreeEntry[] = []
  const visited = new Set<string>()

  // `inLoop` marks pages found only through a parent loop: they're all flagged, not just the first.
  const visit = (row: PageRow, depth: number, parts: string[], detached: boolean, inLoop = false) => {
    const id = publishedId(row._id)
    if (visited.has(id)) return
    visited.add(id)

    const children = (childrenOf.get(id) ?? []).sort(byTitle)
    const here = [...parts, row.slug ?? '']
    entries.push({
      id,
      title: row.title?.trim() || 'Untitled',
      depth,
      path: row.slug ? joinPath(here) : '(no slug)',
      childCount: children.length,
      detached,
    })
    for (const child of children) visit(child, depth + 1, here, inLoop, inLoop)
  }

  for (const root of roots) visit(root, 0, [], detachedIds.has(publishedId(root._id)))

  // Anything still unvisited sits in a parent loop (A under B under A): surface it, don't hide it.
  for (const [id, row] of pages) {
    if (!visited.has(id)) visit(row, 0, [], true, true)
  }

  return entries
}
