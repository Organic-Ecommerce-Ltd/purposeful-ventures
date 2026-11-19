import type {ClientPerspective, ClientReturn, QueryParams} from '@sanity/client'
import {stegaClean} from '@sanity/client/stega'
import type {QueryResponseInitial} from '@sanity/react-loader'
import {createContext, createElement, useContext, type ComponentType} from 'react'
import type {DataAttributeProps} from './dataAttribute'

/**
 * Content: how a route gets its data, from the query to the component. One interface for both ends:
 *
 *     // loader (server)
 *     return {page: await loadContent(context, PAGE_QUERY, params)}
 *     // component
 *     const page = useContent(loaderData.page)
 *
 * What it owns, so no route has to:
 *  - WHICH CONTENT. Published for visitors, drafts for editors in draft mode (see draftMode.server.ts).
 *  - STEGA. Stega is the invisible markers that make draft text click-to-edit. Only draft mode gets it.
 *    A visitor's content is cleaned of stega here, whatever the source returned (belt and braces: it
 *    isn't even asked for).
 *  - LIVE EDITING. In draft mode `useContent` follows edits made in Presentation without a refresh. The
 *    code that does it (Sanity's client and loader, about 50 KB gzipped) is only ever downloaded by editors:
 *    see `LiveMode` below.
 *  - TYPES. The result type comes from the query itself (TypeGen), so there are no generics to repeat.
 *
 * The source of the data is a seam. The site uses Sanity (content.server.ts); tests use a dataset in
 * memory (tests/support/memorySource.ts), so they run real queries with no network and no token.
 */

/** Whether this request is an editor viewing drafts, and which perspective Presentation asked for. */
export interface DraftMode {
  readonly enabled: boolean
  readonly perspective: ClientPerspective
}

/** What the content module asks of a source. */
export interface ContentSourceOptions {
  readonly perspective: ClientPerspective
  /** An editor in draft mode: include stega, and don't use a cache. */
  readonly draft: boolean
}

/** Where content comes from: Sanity in production, a dataset in memory in tests. */
export interface ContentSource {
  query<Result>(
    query: string,
    params: QueryParams,
    options: ContentSourceOptions,
  ): Promise<QueryResponseInitial<Result>>
}

/** What a loader returns for `useContent`. Treat it as opaque. */
export interface LoadedContent<Result> {
  readonly initial: QueryResponseInitial<Result>
  /**
   * Draft mode only: the query and its params, so live preview can re-run it as editors type. A visitor's
   * page doesn't need them, so it doesn't carry the query text (it would only add weight to every page).
   */
  readonly live?: {readonly query: string; readonly params: QueryParams}
}

/** Builds the server-side half of the interface around a source. */
export function createContentLoader(source: ContentSource) {
  /** Content for a request, as its draft-mode decision says. */
  async function load<const Query extends string>(
    draftMode: DraftMode,
    query: Query,
    params: QueryParams = {},
  ): Promise<LoadedContent<ClientReturn<Query>>> {
    const result = await source.query<ClientReturn<Query>>(query, params, {
      perspective: draftMode.enabled ? draftMode.perspective : 'published',
      draft: draftMode.enabled,
    })

    // Only draft mode keeps stega (it is what makes text click-to-edit).
    const initial = draftMode.enabled ? result : {...result, data: stegaClean(result.data) as ClientReturn<Query>}

    return draftMode.enabled ? {initial, live: {query, params}} : {initial}
  }

  /**
   * Published content only, whoever asks and whatever cookies they send. For routes that are for
   * machines (sitemap.xml): they must never show drafts, and never carry stega. Returns the data itself.
   */
  async function loadPublished<const Query extends string>(
    query: Query,
    params: QueryParams = {},
  ): Promise<ClientReturn<Query>> {
    const result = await source.query<ClientReturn<Query>>(query, params, {
      perspective: 'published',
      draft: false,
    })
    return stegaClean(result.data) as ClientReturn<Query>
  }

  return {load, loadPublished}
}

/**
 * What draft mode adds in the browser: live content and the click-to-edit overlay. It lives in live.tsx,
 * which only editors' browsers download: app/entry.client.tsx loads it before hydrating a draft-mode
 * page and provides it here. Visitors' pages, and every server render, have none.
 */
export interface LiveMode {
  useContent<Result>(content: LoadedContent<Result>): Result
  Overlay: ComponentType
  /** Builds `data-sanity` attributes in the browser (the server has its own, see dataAttribute.ts). */
  buildDataAttribute: (props: DataAttributeProps) => string
}

export const LiveModeContext = createContext<LiveMode | null>(null)

/**
 * The content of a `LoadedContent`: the loaded data, and in draft mode kept live as editors type in
 * Presentation. For components, on the server and in the browser.
 */
export function useContent<Result>(content: LoadedContent<Result>): Result {
  const live = useContext(LiveModeContext)
  // Draft mode starts and ends only with a full page load, so `live` is the same for a page's whole
  // life and this always makes the same hook calls in the same order.
  return live ? live.useContent(content) : content.initial.data
}

/** The click-to-edit overlay, in draft mode. Renders nothing for visitors. */
export function LiveModeOverlay() {
  const live = useContext(LiveModeContext)
  return live ? createElement(live.Overlay) : null
}
