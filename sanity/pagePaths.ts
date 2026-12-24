/**
 * Document <-> URL path, for the Studio, the app and Presentation (see docs/pages.md#nested-pages).
 * Imports only siteConfig.ts and slugify.ts so it loads in Node, the browser and the Studio.
 */

import {ANNOUNCEMENTS_PATH, BLOG_PATH, CASE_STUDIES_PATH, DRAFT_MODE_PATHS, STUDIO_BASE_PATH} from './siteConfig.ts'
import {slugify} from './slugify.ts'

/** The root page with this slug (and no parent) is the homepage, served at `/`. */
export const HOME_SLUG = 'home'

// --- Slugs ---

/** One URL segment: lowercase words joined by single dashes. */
export const SLUG_SEGMENT = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** The longest slug the Studio makes from a title. Editors can type a longer one. */
export const MAX_SLUG_LENGTH = 60

/** A slug from a title: one URL segment ("Café & Co" -> "cafe-and-co"), cut between words when it is too long. */
export function slugifySegment(input: string): string {
  const slug = slugify(input, Infinity)
  if (slug.length <= MAX_SLUG_LENGTH) return slug
  const lastDash = slug.lastIndexOf('-', MAX_SLUG_LENGTH)
  return slug.slice(0, lastDash > 0 ? lastDash : MAX_SLUG_LENGTH)
}

const firstSegment = (path: string) => path.split('/')[1]

/**
 * The top-level page with this slug is the blog, at BLOG_PATH: its content, then the posts. Posts live
 * below it (/blog/<slug>), so it can't have child pages.
 */
export const BLOG_SLUG = firstSegment(BLOG_PATH)

/** Document types with a page of their own, so links can point to them (`DOCUMENT_HREF_GROQ` has their paths). */
export const LINKABLE_TYPES = ['page', 'post', 'caseStudy', 'announcement'] as const

/** First URL segments owned by the app. A top-level page can't use them. */
export const RESERVED_ROOT_SLUGS: readonly string[] = [
  ...new Set([
    firstSegment(STUDIO_BASE_PATH),
    firstSegment(DRAFT_MODE_PATHS.enable),
    'assets', // the build's JavaScript and CSS
    'search', // site search's results page (app/routes/search.tsx)
  ]),
]

// --- Depth ---

/**
 * GROQ, in a page's context: its slugs, top-most ancestor first. The only place the depth is written, so to allow
 * deeper pages add one line at the top (GROQ has no loops, and TypeGen needs the query as literal text).
 */
export const PAGE_PARTS_GROQ = /* groq */ `array::compact([
  parent->parent->parent->parent->slug.current,
  parent->parent->parent->slug.current,
  parent->parent->slug.current,
  parent->slug.current,
  slug.current
])`

/** Deepest page: /one/two/three/four/five. One entry of PAGE_PARTS_GROQ per level. */
export const MAX_PAGE_DEPTH = (PAGE_PARTS_GROQ.match(/slug\.current/g) ?? []).length

/** Levels above a page: 1 = parent, 2 = grandparent, ... up to MAX_PAGE_DEPTH - 1. */
export const ANCESTOR_LEVELS: readonly number[] = Array.from({length: MAX_PAGE_DEPTH - 1}, (_, i) => i + 1)

// --- Path -> document ---

/**
 * GROQ filter for the one page at `PagePathParams`: the whole chain must match, so `/two/three` never matches a
 * top-level `three`. The slug check comes first so Sanity narrows by slug before following references.
 */
export const PAGE_BY_PATH_FILTER = /* groq */ `_type == "page"
  && slug.current == $slug
  && array::join(${PAGE_PARTS_GROQ}, "/") == $path`

export type PagePathParams = {
  /** The page's own slug: the last segment. */
  slug: string
  /** The whole path without the leading slash: `portfolio/case-studies`. */
  path: string
  /** The pages above it, top first, by slug and by path (`portfolio`): for breadcrumbs (PAGE_ANCESTORS_GROQ). */
  ancestorSlugs: string[]
  ancestorPaths: string[]
}

/** Path params for the page at these segments (never empty: the homepage is `[HOME_SLUG]`). */
function paramsFor(segments: string[]): PagePathParams {
  const ancestors = segments.slice(0, -1)
  return {
    slug: segments[segments.length - 1],
    path: segments.join('/'),
    ancestorSlugs: ancestors,
    ancestorPaths: ancestors.map((_, i) => ancestors.slice(0, i + 1).join('/')),
  }
}

export type PageRoute =
  /** Look this page up with PAGE_BY_PATH_FILTER. */
  | {kind: 'page'; params: PagePathParams; isHome: boolean}
  /** This path isn't the page's canonical URL: send the visitor to `to`. */
  | {kind: 'redirect'; to: string}
  /** No page can have this path. */
  | {kind: 'not-found'}

/** What a request path means. `''` and `'/'` are the homepage; leading and trailing slashes don't matter. */
export function parsePagePath(path: string): PageRoute {
  const trimmed = path.replace(/^\/+|\/+$/g, '')
  if (trimmed === '') return {kind: 'page', params: paramsFor([HOME_SLUG]), isHome: true}

  const segments = trimmed.split('/')
  // Every page slug is a slug segment (the Studio enforces it), so anything else (/favicon.ico,
  // /wp-login.php, /About) can't be a page: say so without asking Sanity.
  if (segments.length > MAX_PAGE_DEPTH || !segments.every((segment) => SLUG_SEGMENT.test(segment))) {
    return {kind: 'not-found'}
  }
  if (segments.length === 1 && segments[0] === HOME_SLUG) return {kind: 'redirect', to: '/'}

  return {kind: 'page', params: paramsFor(segments), isHome: false}
}

// --- Document -> path ---

/** Slugs, top-most ancestor first -> site path. The root `home` page is `/`. */
export function joinPath(parts: ReadonlyArray<string | null | undefined>): string {
  const clean = parts.filter((part): part is string => Boolean(part))
  return clean.length === 1 && clean[0] === HOME_SLUG ? '/' : `/${clean.join('/')}`
}

/** True for the homepage: the root page with the slug `home`. */
export function isHomePage(page: {slug?: string | null; parent?: unknown}): boolean {
  return page.slug === HOME_SLUG && !page.parent
}

/** A post's path: /blog/<slug>. */
export const postPath = (slug: string) => `${BLOG_PATH}/${slug}`

/** A case study's path: /our-work/case-studies/<slug>. */
export const caseStudyPath = (slug: string) => `${CASE_STUDIES_PATH}/${slug}`

/** An announcement's path: /insights/announcements/<slug>. */
export const announcementPath = (slug: string) => `${ANNOUNCEMENTS_PATH}/${slug}`

/**
 * GROQ, in a page's context: its path; the query-side twin of `joinPath`. To resolve a reference use
 * `page->{ "href": ${PAGE_HREF_GROQ} }.href`.
 */
export const PAGE_HREF_GROQ = /* groq */ `select(
  slug.current == "${HOME_SLUG}" && !defined(parent) => "/",
  defined(slug.current) => "/" + array::join(${PAGE_PARTS_GROQ}, "/")
)`

/**
 * GROQ: the breadcrumb pages above `PagePathParams`, found by path so the depth stays in PAGE_PARTS_GROQ only.
 * Unordered: sort them by path length.
 */
export const PAGE_ANCESTORS_GROQ = /* groq */ `*[_type == "page"
  && slug.current in $ancestorSlugs
  && array::join(${PAGE_PARTS_GROQ}, "/") in $ancestorPaths]{
    title,
    "href": ${PAGE_HREF_GROQ}
  }`

/** GROQ, in the context of a post: its path. The query-side twin of `postPath`. */
export const POST_HREF_GROQ = /* groq */ `"${BLOG_PATH}/" + slug.current`

/** GROQ, in the context of a page, post, case study or announcement: its path. */
export const DOCUMENT_HREF_GROQ = /* groq */ `select(
  _type == "post" => ${POST_HREF_GROQ},
  _type == "page" => ${PAGE_HREF_GROQ},
  _type == "caseStudy" && defined(slug.current) => "${CASE_STUDIES_PATH}/" + slug.current,
  _type == "announcement" && defined(slug.current) => "${ANNOUNCEMENTS_PATH}/" + slug.current
)`

// --- Studio: previews ---

/**
 * A Studio preview `select` for a page's path: its slug and its ancestors' (`p1` = parent, `p2` = grandparent, ...).
 * Presentation queries PAGE_HREF_GROQ instead (sanity/presentation/resolve.ts).
 */
export const PAGE_PATH_SELECT: Record<string, string> = {
  slug: 'slug.current',
  ...Object.fromEntries(ANCESTOR_LEVELS.map((level) => [`p${level}`, `${'parent.'.repeat(level)}slug.current`])),
}

/** A page's path from a `PAGE_PATH_SELECT` selection. Null while the page has no slug. */
export function pagePathFromSelection(selection: Record<string, string | null | undefined>): string | null {
  if (!selection.slug) return null
  const ancestors = [...ANCESTOR_LEVELS].reverse().map((level) => selection[`p${level}`])
  return joinPath([...ancestors, selection.slug])
}
