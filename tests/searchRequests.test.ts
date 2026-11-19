import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {createSearchRequests, type SearchState} from '../app/lib/search/requests'
import type {SearchResponse} from '../app/lib/search/types'

const answer = (query: string): SearchResponse => ({query, type: null, total: 0, results: []})
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {status})

/** A fetch whose replies are settled by hand, one per request, in any order. */
function fakeFetch() {
  const requests: Array<{
    url: string
    signal: AbortSignal
    reply: (response: Response) => void
    fail: (error: unknown) => void
  }> = []
  const fetch = vi.fn(
    (url: string, init: {signal: AbortSignal}) =>
      new Promise<Response>((resolve, reject) => {
        init.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
        requests.push({url, signal: init.signal, reply: resolve, fail: reject})
      }),
  )
  return {fetch: fetch as unknown as typeof globalThis.fetch, requests}
}

function setup() {
  const {fetch, requests} = fakeFetch()
  const states: SearchState[] = []
  // A cache of its own, so tests don't share replies.
  const search = createSearchRequests({fetch, onChange: (state) => states.push(state), cache: new Map()})
  return {search, requests, states}
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('search requests as you type', () => {
  it('waits for a pause in typing, then asks once', async () => {
    const {search, requests} = setup()
    search.update('ma')
    await vi.advanceTimersByTimeAsync(100)
    search.update('math')
    await vi.advanceTimersByTimeAsync(150)
    expect(requests.map((request) => request.url)).toEqual(['/api/search?q=math'])
  })

  it('shows each reply as it comes, and always ends on the newest words', async () => {
    const {search, requests, states} = setup()
    search.update('mat')
    await vi.advanceTimersByTimeAsync(150)
    search.update('maths')
    await vi.advanceTimersByTimeAsync(150)
    // One request at a time: "maths" waits for "mat".
    expect(requests).toHaveLength(1)
    requests[0].reply(json(answer('mat')))
    await vi.advanceTimersByTimeAsync(0)
    expect(states.at(-1)).toEqual({status: 'loading', query: 'maths', previous: answer('mat')})
    expect(requests.map((request) => request.url)).toEqual(['/api/search?q=mat', '/api/search?q=maths'])
    requests[1].reply(json(answer('maths')))
    await vi.advanceTimersByTimeAsync(0)
    expect(states.at(-1)).toEqual({status: 'done', query: 'maths', response: answer('maths')})
    expect(states.some((state) => state.status === 'done' && state.query === 'mat')).toBe(false)
  })

  it('updates results while typing, not only on a pause', async () => {
    const {search, requests, states} = setup()
    search.update('ma')
    await vi.advanceTimersByTimeAsync(150)
    // Typing on: each keystroke comes within the pause, but the reply for "ma" still shows.
    search.update('mat')
    await vi.advanceTimersByTimeAsync(100)
    requests[0].reply(json(answer('ma')))
    await vi.advanceTimersByTimeAsync(0)
    expect(states.at(-1)).toEqual({status: 'loading', query: 'mat', previous: answer('ma')})
    expect(requests.at(-1)?.url).toBe('/api/search?q=mat')
  })

  it('answers words it asked about recently at once, without asking again', async () => {
    const {search, requests, states} = setup()
    search.update('math')
    await vi.advanceTimersByTimeAsync(150)
    requests[0].reply(json(answer('math')))
    await vi.advanceTimersByTimeAsync(0)
    search.update('maths')
    await vi.advanceTimersByTimeAsync(150)
    requests[1].reply(json(answer('maths')))
    await vi.advanceTimersByTimeAsync(0)
    search.update('math')
    expect(states.at(-1)).toEqual({status: 'done', query: 'math', response: answer('math')})
    await vi.advanceTimersByTimeAsync(300)
    expect(requests).toHaveLength(2)
  })

  it('asks again once a remembered reply is a minute old', async () => {
    const {search, requests} = setup()
    search.update('math')
    await vi.advanceTimersByTimeAsync(150)
    requests[0].reply(json(answer('math')))
    await vi.advanceTimersByTimeAsync(0)
    search.update('maths')
    await vi.advanceTimersByTimeAsync(61_000)
    search.update('math')
    await vi.advanceTimersByTimeAsync(150)
    expect(requests.map((request) => request.url).at(-1)).toBe('/api/search?q=math')
  })

  it('tries the same words again after search was unavailable', async () => {
    const {search, requests, states} = setup()
    search.update('maths')
    await vi.advanceTimersByTimeAsync(150)
    requests[0].reply(json({error: 'unavailable'}, 503))
    await vi.advanceTimersByTimeAsync(0)
    search.update('maths')
    await vi.advanceTimersByTimeAsync(150)
    expect(requests).toHaveLength(2)
    requests[1].reply(json(answer('maths')))
    await vi.advanceTimersByTimeAsync(0)
    expect(states.at(-1)).toEqual({status: 'done', query: 'maths', response: answer('maths')})
  })

  it('gives up on a request after 10 seconds', async () => {
    const {search, requests, states} = setup()
    search.update('maths')
    await vi.advanceTimersByTimeAsync(150)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(requests[0].signal.aborted).toBe(true)
    expect(states.at(-1)).toEqual({status: 'unavailable', query: 'maths'})
  })

  it('treats a reply it can’t read as unavailable', async () => {
    const {search, requests, states} = setup()
    search.update('maths')
    await vi.advanceTimersByTimeAsync(150)
    requests[0].reply(json({results: 'not a list'}))
    await vi.advanceTimersByTimeAsync(0)
    expect(states.at(-1)).toEqual({status: 'unavailable', query: 'maths'})
  })

  it('doesn’t ask about a single letter', async () => {
    const {search, requests, states} = setup()
    search.update('m')
    await vi.advanceTimersByTimeAsync(300)
    expect(requests).toHaveLength(0)
    expect(states.at(-1)).toEqual({status: 'idle'})
  })

  it('says search is unavailable on a 503', async () => {
    const {search, requests, states} = setup()
    search.update('maths')
    await vi.advanceTimersByTimeAsync(150)
    requests[0].reply(json({error: 'unavailable'}, 503))
    await vi.advanceTimersByTimeAsync(0)
    expect(states.at(-1)).toEqual({status: 'unavailable', query: 'maths'})
  })

  it('says search is unavailable when the network fails', async () => {
    const {search, requests, states} = setup()
    search.update('maths')
    await vi.advanceTimersByTimeAsync(150)
    requests[0].fail(new TypeError('Failed to fetch'))
    await vi.advanceTimersByTimeAsync(0)
    expect(states.at(-1)).toEqual({status: 'unavailable', query: 'maths'})
  })

  it('shows it is loading while it asks', async () => {
    const {search, states} = setup()
    search.update('maths')
    await vi.advanceTimersByTimeAsync(150)
    expect(states.at(-1)).toEqual({status: 'loading', query: 'maths'})
  })

  it('keeps the last results while it asks again', async () => {
    const {search, requests, states} = setup()
    search.update('math')
    await vi.advanceTimersByTimeAsync(150)
    requests[0].reply(json(answer('math')))
    await vi.advanceTimersByTimeAsync(0)
    search.update('maths')
    await vi.advanceTimersByTimeAsync(150)
    expect(states.at(-1)).toEqual({status: 'loading', query: 'maths', previous: answer('math')})
  })

  it('asks nothing once disposed', async () => {
    const {search, requests} = setup()
    search.update('maths')
    search.dispose()
    await vi.advanceTimersByTimeAsync(300)
    expect(requests).toHaveLength(0)
  })

  it('encodes the query', async () => {
    const {search, requests} = setup()
    search.update('café & co')
    await vi.advanceTimersByTimeAsync(150)
    expect(requests[0].url).toBe('/api/search?q=caf%C3%A9+%26+co')
  })
})
