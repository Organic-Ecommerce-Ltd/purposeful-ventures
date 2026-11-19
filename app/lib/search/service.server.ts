import {getDeployStore} from '@netlify/blobs'
import {netlifyRouterContext} from '@netlify/vite-plugin-react-router'
import type {RouterContextProvider} from 'react-router'
import {loadPublishedContent} from '../sanity/content.server'
import {SEARCH_QUERY, SEARCH_STAMP_QUERY} from '../sanity/queries'
import {createSearchIndex, restoreIndex, saveIndex, searchIndex, type SearchIndex} from './index.server'
import {MIN_QUERY_LENGTH} from './params'
import {toSearchRecords} from './records'
import type {SearchRecord, SearchResponse, SearchType} from './types'

/**
 * Site search, as the routes use it: an index of every published page and post, kept in this server's
 * memory, so a search never has to dig through Sanity.
 *
 * Freshness:
 * - Once the index is a minute old, the next search starts a rebuild and answers from the old index meanwhile.
 *   A rebuild first checks a tiny "has anything changed" stamp, and reloads everything only when it has.
 * - An index more than 5 minutes old (a quiet server) is too old to answer from without trying: the search waits
 *   up to 1.5 s for the rebuild, then falls back to the old index.
 * - Only one rebuild runs at a time, and on Netlify it is allowed to finish after the response (`waitUntil`).
 *
 * Saved indexes: a new server instance would otherwise load everything and build an index before its first
 * search can answer (well under a second at launch, several seconds at thousands of documents). So a built index is
 * saved, compressed, to Netlify Blobs in the background, under the change stamp it was built from, and a server
 * that needs an index for that same stamp restores it instead: several times faster, and nothing to load from
 * Sanity but the stamp. Saved indexes belong to a deploy, so a deploy that changes how search reads words never
 * reuses an old one. If Blobs is unavailable (in development, or an outage), search builds as before.
 *
 * Failures: a failed load keeps the old index, and the next load waits 10 s, doubling with each failure in a row
 * up to 2 minutes, so an outage costs Sanity a few requests, not one per search. With no index at all, a search
 * waits at most 8 s for one (the load carries on, and its index is kept when it lands), and during a pause after
 * a failure it fails at once.
 */

/** Where built indexes are saved for other server instances: Netlify Blobs in production. */
export interface SnapshotStore {
  read(): Promise<{stamp: string; data: Uint8Array} | null>
  /** The stamp of the saved index, without downloading it. */
  stampOf(): Promise<string | null>
  write(stamp: string, data: Uint8Array): Promise<void>
}

export interface SearchService {
  search(params: {
    query: string
    type: SearchType | null
    limit: number
    offset?: number
    /** The platform's way to keep work running after the response (Netlify's `context.waitUntil`). */
    waitUntil?: (promise: Promise<unknown>) => void
  }): Promise<SearchResponse>
}

export function createSearchService({
  loadRecords,
  loadStamp,
  snapshots,
  maxAgeMs = 60_000,
  maxStaleMs = 5 * 60_000,
  staleWaitMs = 1_500,
  waitMs = 8_000,
  loadTimeoutMs = 15_000,
  retryAfterMs = 10_000,
  maxRetryAfterMs = 2 * 60_000,
  now = Date.now,
}: {
  loadRecords: () => Promise<SearchRecord[]>
  /** A short value that changes whenever anything searchable does. Without it, every rebuild reloads. */
  loadStamp?: () => Promise<string>
  /** Where to save built indexes, and restore them from. Needs `loadStamp`. */
  snapshots?: SnapshotStore
  /** An index older than this is rebuilt in the background. */
  maxAgeMs?: number
  /** An index older than this is too old to answer from without first waiting (briefly) for a fresh one. */
  maxStaleMs?: number
  staleWaitMs?: number
  /** How long a search waits for a first index. */
  waitMs?: number
  /** A load that takes longer counts as failed. */
  loadTimeoutMs?: number
  /** The pause after a failed load; it doubles with each failure in a row, up to the max. */
  retryAfterMs?: number
  maxRetryAfterMs?: number
  now?: () => number
}): SearchService {
  let index: SearchIndex | undefined
  let indexStamp: string | undefined
  let builtAt = 0
  let building: Promise<SearchIndex> | undefined
  let failures = 0
  let retryAt = 0
  let lastError: unknown
  // Saving the index just built, when there is one to save: background work for `waitUntil`.
  let saving: Promise<void> | undefined

  async function restoreSaved(stamp: string): Promise<SearchIndex | undefined> {
    try {
      const saved = await snapshots?.read()
      return saved?.stamp === stamp ? await restoreIndex(saved.data) : undefined
    } catch (error) {
      console.error('Search: restoring the saved index failed; building one instead', error)
      return undefined
    }
  }

  async function save(built: SearchIndex, stamp: string) {
    try {
      // Another server may have saved this very index already.
      if ((await snapshots?.stampOf()) === stamp) return
      await snapshots?.write(stamp, await saveIndex(built))
    } catch (error) {
      console.error('Search: saving the index failed', error)
    }
  }

  async function load(): Promise<SearchIndex> {
    // Checked first, so the stamp kept is never newer than the records.
    const stamp = loadStamp ? await loadStamp() : undefined
    if (index && stamp !== undefined && stamp === indexStamp) return index
    const restored = stamp !== undefined && snapshots ? await restoreSaved(stamp) : undefined
    if (restored) {
      indexStamp = stamp
      return restored
    }
    const records = await loadRecords()
    indexStamp = stamp
    const built = createSearchIndex(records)
    if (stamp !== undefined && snapshots) saving = save(built, stamp)
    return built
  }

  function build() {
    building ??= withTimeout(load(), loadTimeoutMs, `Search: loading the index took over ${loadTimeoutMs} ms`)
      .then(
        (fresh) => {
          index = fresh
          builtAt = now()
          failures = 0
          lastError = undefined
          return fresh
        },
        (error: unknown) => {
          failures++
          lastError = error
          const pause = Math.min(retryAfterMs * 2 ** (failures - 1), maxRetryAfterMs)
          retryAt = now() + pause
          console.error(`Search: loading the index failed (${failures} in a row), next try in ${pause / 1000} s`, error)
          throw error
        },
      )
      .finally(() => {
        building = undefined
      })
    return building
  }

  async function currentIndex(waitUntil?: (promise: Promise<unknown>) => void) {
    const age = index ? now() - builtAt : Infinity
    if (age > maxAgeMs && !building && now() >= retryAt) {
      // Logged in build(); this copy never rejects. It also covers saving what was built.
      const loading = build()
        .then(() => saving)
        .catch(() => undefined)
      waitUntil?.(loading)
    }
    if (!index) {
      if (!building) throw lastError ?? new Error('Search: there is no index yet')
      return withTimeout(building, waitMs, `Search: no index after waiting ${waitMs} ms`)
    }
    if (age > maxStaleMs && building) {
      await Promise.race([building.catch(() => undefined), delay(staleWaitMs)])
    }
    return index
  }

  return {
    async search({query, type, limit, offset = 0, waitUntil}) {
      if (query.length < MIN_QUERY_LENGTH) return {query, type, total: 0, results: []}
      return {query, type, ...searchIndex(await currentIndex(waitUntil), query, {type, limit, offset})}
    },
  }
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** `promise`, or a rejection once it has taken longer than `ms`. Sync throws inside `promise`'s maker are its own. */
function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms)
  })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

/**
 * Netlify's `waitUntil` for this request, when there is one (not in development or tests). Pass it to
 * `search`, so a background rebuild can finish after the response.
 */
export function platformWaitUntil(context: Readonly<RouterContextProvider>) {
  try {
    const netlify = context.get(netlifyRouterContext)
    return netlify.waitUntil ? (promise: Promise<unknown>) => netlify.waitUntil?.(promise) : undefined
  } catch {
    return undefined
  }
}

/**
 * Saved indexes in Netlify Blobs, in a store that belongs to the current deploy (and goes with it). Undefined where
 * there is no Blobs environment: in development and tests, search simply builds.
 */
export function netlifySnapshots(): SnapshotStore | undefined {
  const KEY = 'index'
  // Netlify provides the environment per request, so the store is opened when it is used.
  const store = () => getDeployStore('search-index')
  try {
    store()
  } catch {
    return undefined
  }
  return {
    async read() {
      const saved = await store().getWithMetadata(KEY, {type: 'arrayBuffer'})
      return saved ? {stamp: String(saved.metadata.stamp), data: new Uint8Array(saved.data)} : null
    },
    async stampOf() {
      const saved = await store().getMetadata(KEY)
      return saved ? String(saved.metadata.stamp) : null
    },
    async write(stamp, data) {
      await store().set(KEY, new Blob([new Uint8Array(data)]), {metadata: {stamp}})
    },
  }
}

/** The site's search, over published content. */
export const searchService = createSearchService({
  loadRecords: async () => toSearchRecords(await loadPublishedContent(SEARCH_QUERY)),
  loadStamp: async () => JSON.stringify(await loadPublishedContent(SEARCH_STAMP_QUERY)),
  snapshots: netlifySnapshots(),
})
