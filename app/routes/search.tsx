import {useEffect, useState} from 'react'
import {Form, Link, redirect, useLocation, useNavigation} from 'react-router'
import type {Route} from './+types/search'
import {Container} from '~/components/Container'
import {SearchSnippet} from '~/components/SearchSnippet'
import {MAX_QUERY_LENGTH, MIN_QUERY_LENGTH, PAGE_RESULT_LIMIT, parseSearchParams} from '~/lib/search/params'
import {platformWaitUntil, searchService} from '~/lib/search/service.server'
import {SEARCH_TYPE_LABELS, type SearchResponse, type SearchType} from '~/lib/search/types'
import {buildMeta, siteInfo} from '~/lib/seo'

/**
 * /search?q=maths&type=post&page=2: every result for a search, a page at a time, with a filter by content
 * type. The address can be shared, and the form works without JavaScript. Search engines are asked not to
 * index it. The same search as the dialog in the header (see docs/search.md).
 */
export async function loader({request, context}: Route.LoaderArgs) {
  const {query, type, page} = parseSearchParams(new URL(request.url).searchParams)
  const result = {query, type, page, response: null as SearchResponse | null, unavailable: false, tooShort: false}
  if (!query) return result
  if (query.length < MIN_QUERY_LENGTH) return {...result, tooShort: true}
  let response: SearchResponse
  try {
    response = await searchService.search({
      query,
      type,
      limit: PAGE_RESULT_LIMIT,
      offset: (page - 1) * PAGE_RESULT_LIMIT,
      waitUntil: platformWaitUntil(context),
    })
  } catch (error) {
    console.error('Search is unavailable', error)
    return {...result, unavailable: true}
  }
  // A page number past the end (an old link, or content removed since) goes to the last page.
  const pages = Math.ceil(response.total / PAGE_RESULT_LIMIT)
  if (response.total > 0 && page > pages) throw redirect(searchHref(query, type, pages))
  return {...result, response}
}

export const meta: Route.MetaFunction = ({loaderData, matches}) =>
  buildMeta({
    title: loaderData?.query ? `Search: ${loaderData.query}` : 'Search',
    siteTitle: siteInfo(matches).siteTitle,
    noindex: true,
  })

/** The address of a search, as links on this page need it. */
function searchHref(query: string, type: SearchType | null, page = 1) {
  const params = new URLSearchParams({q: query})
  if (type) params.set('type', type)
  if (page > 1) params.set('page', String(page))
  return `/search?${params}`
}

const FILTER_LINK =
  'rounded-full border border-foreground px-4 py-1.5 text-sm font-semibold uppercase tracking-[0.14em] aria-[current=true]:bg-foreground aria-[current=true]:text-background hover:bg-surface-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground'

export default function Search({loaderData}: Route.ComponentProps) {
  const {query, type, page, response, unavailable, tooShort} = loaderData
  const location = useLocation()
  // A new search on its way (the form, a filter, a page link): after a moment, say so, so a slow connection or a
  // cold server doesn't look like nothing happened. A quick answer never shows it.
  const navigation = useNavigation()
  const searching = navigation.state !== 'idle' && navigation.location.pathname === '/search'
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    setSlow(false)
    if (!searching) return
    const timer = setTimeout(() => setSlow(true), 300)
    return () => clearTimeout(timer)
  }, [searching])
  const pages = response ? Math.ceil(response.total / PAGE_RESULT_LIMIT) : 0
  const filters: Array<[SearchType | null, string]> = [[null, 'All'], ...Object.entries(SEARCH_TYPE_LABELS)] as Array<
    [SearchType | null, string]
  >

  return (
    <section className="bg-background pb-20 pt-16 text-foreground md:pb-28 md:pt-24">
      <Container>
        <h1 className="text-[clamp(3rem,10vw,8rem)] font-black uppercase leading-[0.86] tracking-[-0.045em]">Search</h1>

        <Form method="get" action="/search" role="search" className="mt-10 flex max-w-2xl gap-3">
          <label htmlFor="search-page-query" className="sr-only">
            Search the site
          </label>
          <input
            // Each address shows its own words here: a new search (from the header, Back and Forward, or a filter
            // chosen with unsent words in the box) never leaves other words above the results.
            key={location.key}
            id="search-page-query"
            type="search"
            name="q"
            defaultValue={query}
            maxLength={MAX_QUERY_LENGTH}
            placeholder="Search the site"
            className="min-w-0 flex-1 border border-foreground bg-background px-4 py-3 text-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          />
          {type ? <input type="hidden" name="type" value={type} /> : null}
          <button
            type="submit"
            className="rounded-full bg-foreground px-6 py-3 text-sm font-semibold uppercase tracking-[0.14em] text-background hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            Search
          </button>
        </Form>

        {query ? (
          <nav aria-label="Filter results by type" className="mt-6 flex flex-wrap gap-2">
            {filters.map(([value, label]) => (
              <Link key={label} to={searchHref(query, value)} aria-current={value === type} className={FILTER_LINK}>
                {label}
              </Link>
            ))}
          </nav>
        ) : null}

        <div className="mt-12 max-w-3xl" aria-live="polite" aria-busy={searching}>
          {slow ? (
            <p className="mb-6 text-sm font-semibold uppercase tracking-[0.14em] text-foreground/70">Searching…</p>
          ) : null}
          {tooShort ? (
            <p className="text-xl">Type at least {MIN_QUERY_LENGTH} letters to search.</p>
          ) : unavailable ? (
            <p className="text-xl">Search isn’t available right now. Try again shortly.</p>
          ) : response && response.total === 0 ? (
            <p className="text-xl">No results for “{query}”. Try fewer or different words.</p>
          ) : response ? (
            <>
              <p className="text-sm font-semibold uppercase tracking-[0.14em] text-foreground/70">
                {response.total === 1 ? '1 result' : `${response.total} results`} for “{query}”
              </p>
              <ol className="mt-6 divide-y divide-foreground/15 border-y border-foreground/15">
                {response.results.map((result) => (
                  <li key={result.id} className="group relative py-6">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-foreground/60">{result.typeLabel}</p>
                    <h2 className="mt-1 text-2xl font-bold leading-tight tracking-[-0.02em]">
                      <Link
                        to={result.href}
                        className="after:absolute after:inset-0 group-hover:underline group-hover:decoration-current group-hover:decoration-2 group-hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-foreground"
                      >
                        {result.title}
                      </Link>
                    </h2>
                    <p className="mt-2 text-foreground/80">
                      <SearchSnippet parts={result.snippet} />
                    </p>
                  </li>
                ))}
              </ol>
              {pages > 1 ? (
                <nav
                  aria-label="Result pages"
                  className="mt-10 flex items-center justify-between gap-6 text-sm font-semibold uppercase tracking-[0.14em]"
                >
                  {page > 1 ? (
                    <Link
                      to={searchHref(query, type, page - 1)}
                      rel="prev"
                      className="underline-offset-8 hover:underline"
                    >
                      ← Previous
                    </Link>
                  ) : (
                    <span />
                  )}
                  <span className="text-foreground/60">
                    Page {page} of {pages}
                  </span>
                  {page < pages ? (
                    <Link
                      to={searchHref(query, type, page + 1)}
                      rel="next"
                      className="underline-offset-8 hover:underline"
                    >
                      Next →
                    </Link>
                  ) : (
                    <span />
                  )}
                </nav>
              ) : null}
            </>
          ) : null}
        </div>
      </Container>
    </section>
  )
}
