/**
 * Redirects, in the words the Studio (the redirect document, the publish action that creates redirects when a
 * page or post moves) and `npm run redirects:import` share: what can be redirected FROM, how a redirect
 * document is made, and which redirects to write. The site that serves them is app/lib/redirects.server.ts.
 *
 * Free of imports beyond its siblings, so it loads in Node, the browser and the Studio.
 */

import {BLOG_PATH} from './siteConfig.ts'
import {redirectPath} from './linkRule.ts'
import {joinPath, postPath, RESERVED_ROOT_SLUGS} from './pagePaths.ts'

// ---------------------------------------------------------------------------------------------
// The old address
// ---------------------------------------------------------------------------------------------

export type FromCheck = {path: string; problem?: undefined} | {path?: undefined; problem: string}

/**
 * Whether `value` can be the address a redirect starts from, and the form it is stored in: decoded, and
 * without a trailing slash. Requests are matched the same way (redirectPath), so `/About%20us/` and
 * `/About us` are one address. The Studio and the import both ask this one question.
 */
export function checkFrom(value: string | null | undefined): FromCheck {
  const text = value?.trim() ?? ''
  const path = redirectPath(text)
  if (!path || /[?#]/.test(text) || /[?#]/.test(path)) {
    return {problem: 'Use a path on this site that starts with /, without ?query or #anchor.'}
  }
  if (path === '/') return {problem: 'The homepage can’t be redirected.'}
  if (path === BLOG_PATH)
    return {problem: `${BLOG_PATH} is the blog itself, so it is always served and can’t be redirected.`}
  const first = path.split('/')[1]
  if (RESERVED_ROOT_SLUGS.includes(first)) {
    return {problem: `/${first} belongs to the app, so a redirect from there would never be used.`}
  }
  return {path}
}

// ---------------------------------------------------------------------------------------------
// The redirect document
// ---------------------------------------------------------------------------------------------

/** Where a redirect sends visitors: a page or post (by reference, so it follows it), or an address. */
export type RedirectTarget = {kind: 'internal'; id: string; anchor?: string} | {kind: 'url'; url: string}

/** Where a redirect came from, stored so editors can tell why it exists. Manual ones have none. */
export type RedirectOrigin = 'moved' | 'imported'

export interface RedirectDocument {
  _id: string
  _type: 'redirect'
  from: string
  to: Record<string, unknown>
  permanent: boolean
  origin?: RedirectOrigin
}

/**
 * A redirect's id, made from the address it starts from: the same address is always the same document, so
 * making it twice (a retried publish, an import run again) changes nothing. A short hash, because an id
 * can't hold slashes.
 */
export function redirectId(from: string): string {
  // cyrb53: a small, well-spread hash, 53 bits.
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < from.length; i++) {
    const code = from.charCodeAt(i)
    h1 = Math.imul(h1 ^ code, 2654435761)
    h2 = Math.imul(h2 ^ code, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507)
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507)
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return `redirect-${(4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)}`
}

/** A redirect document, ready to write. `from` must already be checked (`checkFrom`). */
export function redirectDocument({
  from,
  target,
  permanent = true,
  origin,
}: {
  from: string
  target: RedirectTarget
  permanent?: boolean
  origin?: RedirectOrigin
}): RedirectDocument {
  const to =
    target.kind === 'internal'
      ? {
          _type: 'link',
          linkType: 'internal',
          internal: {_type: 'reference', _ref: target.id},
          ...(target.anchor ? {anchor: target.anchor} : {}),
        }
      : {_type: 'link', linkType: 'url', url: target.url}
  return {_id: redirectId(from), _type: 'redirect', from, to, permanent, ...(origin ? {origin} : {})}
}

// ---------------------------------------------------------------------------------------------
// What to write
// ---------------------------------------------------------------------------------------------

/** A redirect somebody wants to exist. */
export interface WantedRedirect {
  from: string
  target: RedirectTarget
  permanent: boolean
}

/** A redirect that already exists in the dataset (published, or a draft). */
export interface ExistingRedirect {
  _id: string
  from: string
  permanent?: boolean | null
  /** The page or post it points to, if it points to one. */
  ref?: string | null
  anchor?: string | null
  /** The address it points to, if it points to an address. */
  url?: string | null
}

/** Whether an existing redirect already does what is wanted. */
export function sameRedirect(existing: ExistingRedirect, wanted: WantedRedirect): boolean {
  if ((existing.permanent ?? true) !== wanted.permanent) return false
  return wanted.target.kind === 'internal'
    ? existing.ref === wanted.target.id && (existing.anchor ?? '') === (wanted.target.anchor ?? '')
    : existing.url === wanted.target.url
}

export interface WritePlan<Wanted extends {from: string}> {
  /** Nothing starts from these addresses yet. */
  create: Wanted[]
  /** Already redirecting where we want: nothing to do. */
  already: Wanted[]
  /** Already redirecting somewhere else: an editor's choice, left as it is. */
  blocked: Array<{wanted: Wanted; existing: ExistingRedirect}>
}

/**
 * Sorts what is wanted into what to create, what is already done, and what is in the way. A redirect an
 * editor made, or an earlier import, is never overwritten here.
 */
export function planWrites<Wanted extends WantedRedirect>(
  wanted: Wanted[],
  existing: ExistingRedirect[],
): WritePlan<Wanted> {
  const byFrom = new Map(existing.map((redirect) => [redirect.from, redirect]))
  const plan: WritePlan<Wanted> = {create: [], already: [], blocked: []}
  for (const item of wanted) {
    const found = byFrom.get(item.from)
    if (!found) plan.create.push(item)
    else if (sameRedirect(found, item)) plan.already.push(item)
    else plan.blocked.push({wanted: item, existing: found})
  }
  return plan
}

// ---------------------------------------------------------------------------------------------
// When a page or post moves
// ---------------------------------------------------------------------------------------------

/** A page's slugs from the top-most ancestor down to itself (PAGE_PARTS_GROQ in pagePaths.ts). */
export interface PageParts {
  _id: string
  parts: string[]
}

/** An address that stops working, and where the same document is now. */
export interface MovedAddress {
  id: string
  from: string
  to: string
}

/** Whether a redirect can start from this address (the homepage, the blog and the app's own paths can't). */
export const canRedirectFrom = (from: string) => !checkFrom(from).problem

/**
 * Every address that changes when the page `rootId` takes `newParts` as its place in the tree (a new slug, or
 * a new parent), the page's own first. `pages` are the page and everything below it, as they are published
 * now: each keeps its place relative to the page that moved, so only the start of its address changes.
 */
export function movedPages({
  pages,
  rootId,
  newParts,
}: {
  pages: PageParts[]
  rootId: string
  newParts: string[]
}): MovedAddress[] {
  const root = pages.find((page) => page._id === rootId)
  if (!root) return []
  const moved: MovedAddress[] = []
  for (const page of pages) {
    const from = joinPath(page.parts)
    const to = joinPath([...newParts, ...page.parts.slice(root.parts.length)])
    if (from !== to) moved.push({id: page._id, from, to})
  }
  return moved.sort((a, b) => Number(b.id === rootId) - Number(a.id === rootId) || a.from.localeCompare(b.from))
}

/** The address a post gets when its slug changes: only that one. Empty when nothing changes. */
export function movedPost({id, was, now}: {id: string; was: string; now: string}): MovedAddress[] {
  return was === now ? [] : [{id, from: postPath(was), to: postPath(now)}]
}
