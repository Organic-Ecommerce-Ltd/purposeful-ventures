import type {SanityClient} from 'sanity'
import {ANCESTOR_LEVELS, BLOG_SLUG, MAX_PAGE_DEPTH} from '../pagePaths'

/**
 * Studio-side checks for the page tree. Pages nest through `parent` references (see
 * ../pagePaths.ts); these keep the tree valid: no page under itself, nothing deeper than
 * MAX_PAGE_DEPTH. They use fixed-depth GROQ chains, like the path resolution does, built from
 * ANCESTOR_LEVELS so they follow MAX_PAGE_DEPTH.
 */

/**
 * `parent->` repeated: the reference to the `level`-th ancestor (1 = parent, 2 = grandparent...).
 * Written as GROQ text so it can be used in reference filters.
 */
export const ancestorRef = (level: number) => `${'parent->'.repeat(level - 1)}parent._ref`

/** Ids of a page and its ancestors, nearest first: [pageId, its parent, grandparent...]. */
export async function chainIds(client: SanityClient, pageId: string): Promise<string[]> {
  const result = await client.fetch<{ids: string[]} | null>(
    `*[_id == $id][0]{ "ids": array::compact([_id, ${ANCESTOR_LEVELS.map(ancestorRef).join(', ')}]) }`,
    {id: pageId},
  )
  return result?.ids ?? []
}

/** How many levels of child pages sit below a page: 0 = none, 1 = children only, and so on. */
export async function subtreeHeight(client: SanityClient, pageId: string): Promise<number> {
  const below = await client.fetch<Record<string, boolean>>(
    `{ ${ANCESTOR_LEVELS.map(
      (level) => `"h${level}": defined(*[_type == "page" && ${ancestorRef(level)} == $id][0]._id)`,
    ).join(', ')} }`,
    {id: pageId},
  )
  // The deepest level that has a page in it.
  return ANCESTOR_LEVELS.reduce((height, level) => (below[`h${level}`] ? level : height), 0)
}

/** GROQ: true for the blog page, the one page that can't have children (posts live below it). */
export const IS_BLOG_PAGE = `(slug.current == "${BLOG_SLUG}" && !defined(parent))`

/**
 * GROQ filter for the parent picker: pages this page is allowed to sit under.
 * Excludes the page itself, all of its descendants (they'd form a loop), any page so deep
 * that this page and its own children wouldn't fit below it, and the blog page.
 */
export function parentPickerFilter(pageId: string, height: number) {
  // The parent's depth may be at most MAX_PAGE_DEPTH - 1 - height.
  const maxParentDepth = MAX_PAGE_DEPTH - 1 - height
  if (maxParentDepth < 1) return {filter: 'false', params: {}}

  const descendantOfThisPage = ANCESTOR_LEVELS.map((level) => `${ancestorRef(level)} == $id`).join(' || ')
  // A page at depth d has d - 1 ancestors; "depth <= k" means the k-th ancestor doesn't exist.
  const tooDeep = `defined(${ancestorRef(maxParentDepth)})`

  return {
    filter: `_type == "page" && _id != $id && !(${descendantOfThisPage}) && !${tooDeep} && !${IS_BLOG_PAGE}`,
    params: {id: pageId},
  }
}
