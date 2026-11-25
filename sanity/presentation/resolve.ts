import type {ClientPerspective} from '@sanity/client'
import {combineLatest, map, retry, timer, type Observable} from 'rxjs'
import {getPublishedId} from 'sanity'
import {
  defineDocuments,
  type DocumentLocationResolver,
  type DocumentLocationsState,
  type PresentationPluginOptions,
} from 'sanity/presentation'
import {
  announcementPath,
  caseStudyPath,
  PAGE_BY_PATH_FILTER,
  PAGE_HREF_GROQ,
  parsePagePath,
  postPath,
} from '../pagePaths'
import {ANNOUNCEMENTS_PATH, BLOG_PATH, CASE_STUDIES_PATH} from '../siteConfig'

/** The page a path belongs to, found the same way the site finds it (see PAGE_BY_PATH_FILTER). */
function pageAt(path: string) {
  const route = parsePagePath(path)
  return route.kind === 'page'
    ? {filter: PAGE_BY_PATH_FILTER, params: {slug: route.params.slug, path: route.params.path}}
    : undefined
}

/**
 * Route -> main document. Presentation opens this document whenever the
 * preview navigates to the route. The first match wins, so the catch-all is last.
 */
const mainDocuments = defineDocuments([
  {
    // The homepage is the top-level page with the slug `home`.
    route: '/',
    resolve: () => pageAt(''),
  },
  {
    route: `${BLOG_PATH}/:slug`,
    filter: `_type == "post" && slug.current == $slug`,
  },
  {
    route: `${CASE_STUDIES_PATH}/:slug`,
    filter: `_type == "caseStudy" && slug.current == $slug`,
  },
  {
    route: `${ANNOUNCEMENTS_PATH}/:slug`,
    filter: `_type == "announcement" && slug.current == $slug`,
  },
  {
    // One or more segments: /one, /one/two, /one/two/three ...
    route: '/*pathSegments',
    resolve(context) {
      // A wildcard resolves to an array of segments, even though it is typed as a string.
      const raw: unknown = context.params.pathSegments
      return pageAt(Array.isArray(raw) ? raw.join('/') : String(raw ?? ''))
    },
  },
])

type LocationParams = Parameters<DocumentLocationResolver>[0]
type DocumentStore = Parameters<DocumentLocationResolver>[1]['documentStore']
type Locations = DocumentLocationsState | null
type Page = {_id: string; title: string | null; href: string | null}

/**
 * Follows a query about the document: its answer now, and a new one whenever a document its `listen`
 * filter matches changes. It runs in the perspective and variant Presentation is showing, unless told
 * otherwise.
 */
function follow<Result>(
  documentStore: DocumentStore,
  {id, perspectiveStack, variant}: LocationParams,
  query: {fetch: string; listen: string},
  perspective: ClientPerspective = perspectiveStack,
): Observable<Result> {
  const answers = documentStore.listenQuery(
    query,
    {id: getPublishedId(id)},
    // Its listener hears every page (or post) being edited, so at most one new answer every 5 seconds.
    {perspective, variant, tag: 'presentation-locations', throttleTime: 5_000},
  ) as Observable<Result>
  return answers.pipe(
    // A dropped connection fails the query. Ask again, waiting a little longer each time (as the Studio's
    // previews do): an error that got through would replace the whole document form with an error card.
    retry({delay: (_error, attempt) => timer(Math.min(30_000, attempt * 1_000))}),
  )
}

/** The banner for a global block on these pages: each page once (the first version given), by address. */
function usedOn(pages: Page[]): Locations {
  const seen = new Set<string>()
  const located = pages
    .flatMap(({_id, title, href}) => {
      if (!href || seen.has(_id)) return []
      seen.add(_id)
      return [{title: title || 'Untitled', href}]
    })
    .sort((a, b) => a.href.localeCompare(b.href))

  if (!located.length) return {message: 'Not on any page yet. Place it with the page builder’s “Global block”.'}
  return {
    message:
      located.length === 1
        ? 'Used on 1 page: changes here show there'
        : `Used on ${located.length} pages: changes here show on all of them`,
    tone: 'caution',
    locations: located,
  }
}

/** Where a case study or announcement is shown: its own page, and the index above it. */
function itemLocations(type: string, pathOf: (slug: string) => string, index: {title: string; href: string}) {
  return (params: LocationParams, documentStore: DocumentStore) =>
    follow<{title: string | null; slug: string | null} | null>(documentStore, params, {
      fetch: `*[_id == $id][0]{ title, "slug": slug.current }`,
      listen: `*[_type == "${type}"]`,
    }).pipe(
      map((item) =>
        item?.slug ? {locations: [{title: item.title || 'Untitled', href: pathOf(item.slug)}, index]} : null,
      ),
    )
}

/**
 * Per document type, where it is shown on the site. A page's address comes from its parents' slugs as well
 * as its own, so anything that depends on one listens to every page.
 */
const locationsByType: Record<
  string,
  (params: LocationParams, documentStore: DocumentStore) => Locations | Observable<Locations>
> = {
  page: (params, documentStore) =>
    follow<Page | null>(documentStore, params, {
      fetch: `*[_id == $id][0]{ _id, title, "href": ${PAGE_HREF_GROQ} }`,
      listen: `*[_type == "page"]`,
    }).pipe(map((page) => (page?.href ? {locations: [{title: page.title || 'Untitled', href: page.href}]} : null))),

  post: (params, documentStore) =>
    follow<{title: string | null; slug: string | null} | null>(documentStore, params, {
      fetch: `*[_id == $id][0]{ title, "slug": slug.current }`,
      listen: `*[_type == "post"]`,
    }).pipe(
      map((post) =>
        post?.slug
          ? {
              locations: [
                {title: post.title || 'Untitled', href: postPath(post.slug)},
                {title: 'Blog index', href: BLOG_PATH},
              ],
            }
          : null,
      ),
    ),

  caseStudy: itemLocations('caseStudy', caseStudyPath, {title: 'Case studies', href: CASE_STUDIES_PATH}),
  announcement: itemLocations('announcement', announcementPath, {title: 'Announcements', href: ANNOUNCEMENTS_PATH}),

  // Static state. The location lets editors open the settings in Presentation, where the
  // header and footer are click-to-edit.
  siteSettings: () => ({
    message: 'Used on every page: the header and footer',
    tone: 'caution',
    locations: [{title: 'Home page', href: '/'}],
  }),

  // Every page a global block is placed on: editing it changes all of them, so the banner says so. That is
  // the pages as Presentation shows them (drafts too), and the live ones: a page whose draft has taken the
  // global block off still shows it to visitors until that draft is published.
  globalBlock: (params, documentStore) => {
    const query = {
      fetch: `*[_type == "page" && references($id)]{ _id, title, "href": ${PAGE_HREF_GROQ} }`,
      listen: `*[_type == "page"]`,
    }
    return combineLatest([
      follow<Page[] | null>(documentStore, params, query),
      follow<Page[] | null>(documentStore, params, query, 'published'),
    ]).pipe(map(([shown, live]) => usedOn([...(shown ?? []), ...(live ?? [])])))
  },
}

/** Document -> where it is used. Drives the "Used on N pages" banner in the Studio. */
export const locations: DocumentLocationResolver = (params, {documentStore}) =>
  locationsByType[params.type]?.(params, documentStore) ?? null

export const resolve: PresentationPluginOptions['resolve'] = {mainDocuments, locations}
