import {MAX_QUERY_LENGTH, MIN_QUERY_LENGTH} from './params'
import type {SearchResponse} from './types'

/**
 * What the search dialog shows as you type, and the requests behind it, kept apart from React so it can be
 * tested on its own.
 *
 * - **One request at a time.** It asks `/api/search` once typing pauses. Words typed while a request is out wait
 *   for its reply, then go straight away, so results keep coming while someone types, and a cold server isn't
 *   sent a burst of requests. Replies can't arrive out of order, and only the newest words ever end as "done".
 * - **The last results stay on screen** while newer ones load, so the list doesn't blink.
 * - **Recent replies are remembered** for a minute (30 at most, shared by every open of the dialog), so going back
 *   to words already searched (backspacing, searching again) answers at once.
 * - **Failures:** a request gives up after 10 seconds, a reply that can't be read counts as a failure, and after
 *   "unavailable" the same words can be asked again.
 */

export type SearchState =
  | {status: 'idle'}
  | {status: 'loading'; query: string; previous?: SearchResponse}
  | {status: 'done'; query: string; response: SearchResponse}
  | {status: 'unavailable'; query: string}

type Cache = Map<string, {response: SearchResponse; at: number}>

const sharedCache: Cache = new Map()
const CACHE_LIMIT = 30
const CACHE_MS = 60_000
const REQUEST_TIMEOUT_MS = 10_000

/** A reply as this code expects it. A tab running an older deploy could otherwise be handed something else. */
function isSearchResponse(value: unknown): value is SearchResponse {
  const reply = value as SearchResponse | null
  return (
    typeof reply === 'object' &&
    reply !== null &&
    typeof reply.total === 'number' &&
    Array.isArray(reply.results) &&
    reply.results.every(
      (result) => typeof result?.href === 'string' && typeof result.title === 'string' && Array.isArray(result.snippet),
    )
  )
}

export function createSearchRequests({
  fetch,
  onChange,
  delayMs = 150,
  cache = sharedCache,
}: {
  fetch: typeof globalThis.fetch
  onChange: (state: SearchState) => void
  delayMs?: number
  /** Remembered replies; shared across the dialog's opens unless one is given. */
  cache?: Cache
}): {update(query: string): void; dispose(): void} {
  let timer: ReturnType<typeof setTimeout> | undefined
  let inFlight: AbortController | undefined
  let latest = ''
  // The last results shown, kept on screen while newer ones load.
  let previous: SearchResponse | undefined
  // Words whose last answer was "unavailable": asking with them again tries again.
  let failed: string | undefined

  function remembered(query: string) {
    const hit = cache.get(query)
    if (hit && Date.now() - hit.at <= CACHE_MS) return hit.response
    cache.delete(query)
    return undefined
  }

  function remember(query: string, response: SearchResponse) {
    cache.delete(query)
    cache.set(query, {response, at: Date.now()})
    if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value as string)
  }

  function show(query: string, response: SearchResponse) {
    previous = response
    failed = undefined
    onChange({status: 'done', query, response})
  }

  /** Answers the newest words: from memory, or by asking. */
  function answerLatest() {
    if (latest.length < MIN_QUERY_LENGTH) return
    const hit = remembered(latest)
    if (hit) show(latest, hit)
    else void ask(latest)
  }

  async function ask(query: string) {
    const controller = new AbortController()
    let timedOut = false
    const timeout = setTimeout(() => {
      timedOut = true
      controller.abort()
    }, REQUEST_TIMEOUT_MS)
    inFlight = controller
    onChange({status: 'loading', query, previous})

    let response: SearchResponse | undefined
    try {
      const reply = await fetch(`/api/search?${new URLSearchParams({q: query})}`, {signal: controller.signal})
      if (!reply.ok) throw new Error(`Search answered ${reply.status}`)
      const body: unknown = await reply.json()
      if (!isSearchResponse(body)) throw new Error('Search sent a reply it can’t read')
      response = body
    } catch {
      // Cancelled (the dialog closed, or the words got too short): nothing more to do.
      if (controller.signal.aborted && !timedOut) return
    } finally {
      clearTimeout(timeout)
      if (inFlight === controller) inFlight = undefined
    }

    if (response) remember(query, response)
    if (query === latest) {
      if (response) show(query, response)
      else {
        failed = query
        onChange({status: 'unavailable', query})
      }
      return
    }
    // Newer words were typed meanwhile: keep this reply on screen while answering them.
    if (response) previous = response
    answerLatest()
  }

  return {
    update(input) {
      const query = input.replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY_LENGTH).trim()
      if (query === latest && failed !== query) return
      latest = query
      clearTimeout(timer)
      if (query.length < MIN_QUERY_LENGTH) {
        inFlight?.abort()
        previous = undefined
        onChange({status: 'idle'})
        return
      }
      const hit = remembered(query)
      if (hit) {
        show(query, hit)
        return
      }
      // The reply in flight answers these words, or asks about them, when it lands.
      if (inFlight) return
      timer = setTimeout(answerLatest, delayMs)
    },
    dispose() {
      latest = ''
      clearTimeout(timer)
      inFlight?.abort()
    },
  }
}
