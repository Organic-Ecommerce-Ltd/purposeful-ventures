import type {QueryParams} from '@sanity/client'
import {loadQuery, setServerClient} from '@sanity/react-loader'
import type {RouterContextProvider} from 'react-router'
import {createContentLoader, type ContentSource} from './content'
import {client} from './client'
import {getDraftMode} from './draftMode.server'
import {serverEnv} from './env.server'

/**
 * The server's client; the token lives here only. It gives up after 10 s, not Sanity's 5 minutes, because the
 * loader shares an in-flight request with identical ones, so one stall would hold up every retry.
 */
export const serverClient = client.withConfig({token: serverEnv.readToken, timeout: 10_000})
setServerClient(serverClient)

/** Sanity as the source of content. */
const sanitySource: ContentSource = {
  query: (query, params, {perspective, draft}) =>
    loadQuery(query, params, {
      perspective,
      // Stega for editors only. Which API is used needs no option: draft perspectives always use the live
      // API, and published queries use the client's own config (useCdn: true in client.ts).
      stega: draft,
    }),
}

const content = createContentLoader(sanitySource)

/**
 * Content for a request: published for visitors, drafts (with stega) in draft mode. Hand the result to
 * `useContent` in the component. See content.ts.
 */
export function loadContent<const Query extends string>(
  context: Readonly<RouterContextProvider>,
  query: Query,
  params?: QueryParams,
) {
  return content.load(getDraftMode(context), query, params)
}

/** Published content only, for machines (sitemap.xml). See content.ts. */
export const loadPublishedContent = content.loadPublished
