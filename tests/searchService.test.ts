import {describe, expect, it, vi} from 'vitest'
import {createContentLoader} from '../app/lib/sanity/content'
import {SEARCH_QUERY, SEARCH_STAMP_QUERY} from '../app/lib/sanity/queries'
import {parseSearchParams} from '../app/lib/search/params'
import {toSearchRecords} from '../app/lib/search/records'
import {createSearchService} from '../app/lib/search/service.server'
import {SEARCH_TYPE_LABELS, type SearchRecord} from '../app/lib/search/types'
import {memorySource} from './support/memorySource'
import {seed} from './support/seed'

const record = (id: string, body: string): SearchRecord => ({
  id,
  type: 'page',
  title: id,
  href: `/${id}`,
  headings: '',
  summary: '',
  body,
  passage: body,
})

/** A promise to resolve or reject by hand, to hold a load in flight. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return {promise, resolve, reject}
}

const search = (query: string) => ({query, type: null, limit: 10})
const titles = async (promise: Promise<{results: Array<{id: string}>}>) =>
  (await promise).results.map((result) => result.id)

describe('search service', () => {
  it('loads once and answers from memory while fresh', async () => {
    const loadRecords = vi.fn(async () => [record('a', 'apples')])
    const service = createSearchService({loadRecords, now: () => 0})
    await service.search(search('apples'))
    await service.search(search('apples'))
    expect(loadRecords).toHaveBeenCalledTimes(1)
  })

  it('answers from the old index while it reloads a stale one', async () => {
    let time = 0
    const reload = deferred<SearchRecord[]>()
    const loadRecords = vi
      .fn<() => Promise<SearchRecord[]>>()
      .mockResolvedValueOnce([record('old', 'apples')])
      .mockReturnValueOnce(reload.promise)
    const service = createSearchService({loadRecords, now: () => time})

    expect(await titles(service.search(search('apples')))).toEqual(['old'])
    time = 61_000
    expect(await titles(service.search(search('apples')))).toEqual(['old'])
    expect(loadRecords).toHaveBeenCalledTimes(2)

    reload.resolve([record('new', 'apples')])
    // Let the rebuild settle (it goes through a timeout race first).
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(await titles(service.search(search('apples')))).toEqual(['new'])
  })

  it('shares one load between concurrent searches', async () => {
    const load = deferred<SearchRecord[]>()
    const loadRecords = vi.fn(() => load.promise)
    const service = createSearchService({loadRecords, now: () => 0})
    const searches = Promise.all([1, 2, 3].map(() => service.search(search('apples'))))
    load.resolve([record('a', 'apples')])
    expect((await searches).map((response) => response.total)).toEqual([1, 1, 1])
    expect(loadRecords).toHaveBeenCalledTimes(1)
  })

  it('keeps the old index when a reload fails', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    let time = 0
    const loadRecords = vi
      .fn<() => Promise<SearchRecord[]>>()
      .mockResolvedValueOnce([record('old', 'apples')])
      .mockRejectedValueOnce(new Error('Sanity is down'))
      .mockResolvedValueOnce([record('new', 'apples')])
    const service = createSearchService({loadRecords, now: () => time})

    await service.search(search('apples'))
    time = 61_000
    expect(await titles(service.search(search('apples')))).toEqual(['old'])
    await new Promise((resolve) => setTimeout(resolve, 0))
    // The failed reload is tried again on a later search, once the pause after a failure is over.
    expect(await titles(service.search(search('apples')))).toEqual(['old'])
    expect(loadRecords).toHaveBeenCalledTimes(2)
    time = 61_000 + 10_001
    expect(await titles(service.search(search('apples')))).toEqual(['old'])
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(await titles(service.search(search('apples')))).toEqual(['new'])
    expect(loadRecords).toHaveBeenCalledTimes(3)
    expect(logged).toHaveBeenCalledTimes(1)
    logged.mockRestore()
  })

  it('gives up on a load that hangs', async () => {
    vi.useFakeTimers()
    try {
      const service = createSearchService({loadRecords: () => new Promise(() => {}), waitMs: 8_000})
      const searching = expect(service.search(search('apples'))).rejects.toThrow(/no index after waiting/)
      await vi.advanceTimersByTimeAsync(8_000)
      await searching
    } finally {
      vi.useRealTimers()
    }
  })

  it('asks the platform to keep a background rebuild running', async () => {
    let time = 0
    const loadRecords = vi.fn(async () => [record('a', 'apples')])
    const service = createSearchService({loadRecords, now: () => time})
    const waitUntil = vi.fn()
    // The first load too: if it outlasts the search's wait, it can still finish and be kept.
    await service.search({...search('apples'), waitUntil})
    expect(waitUntil).toHaveBeenCalledTimes(1)
    await service.search({...search('apples'), waitUntil})
    expect(waitUntil).toHaveBeenCalledTimes(1)
    time = 61_000
    await service.search({...search('apples'), waitUntil})
    expect(waitUntil).toHaveBeenCalledTimes(2)
    await waitUntil.mock.calls[1][0]
    expect(loadRecords).toHaveBeenCalledTimes(2)
  })

  it('rejects when the first load fails', async () => {
    const service = createSearchService({loadRecords: () => Promise.reject(new Error('down')), now: () => 0})
    await expect(service.search(search('apples'))).rejects.toThrow('down')
  })

  it('returns nothing for a one-letter query without loading', async () => {
    const loadRecords = vi.fn(async () => [record('a', 'apples')])
    const service = createSearchService({loadRecords})
    expect(await service.search({query: 'a', type: 'post', limit: 10})).toEqual({
      query: 'a',
      type: 'post',
      total: 0,
      results: [],
    })
    expect(loadRecords).not.toHaveBeenCalled()
  })

  it('searches the seed end to end', async () => {
    const content = createContentLoader(memorySource(seed))
    const service = createSearchService({
      loadRecords: async () => toSearchRecords(await content.loadPublished(SEARCH_QUERY)),
    })
    // Only in the body of the home page's testimonial.
    const response = await service.search(search('testimonial'))
    expect(response.results.map((result) => result.href)).toContain('/')
  })
})

describe('search params', () => {
  const parse = (query: string) => parseSearchParams(new URLSearchParams(query))

  it('tidies the query', () => {
    expect(parse('q=  maths   fund ').query).toBe('maths fund')
  })

  it('cuts long queries to 100 characters', () => {
    expect(parse(`q=${'a'.repeat(300)}`).query).toHaveLength(100)
  })

  it('keeps only known types', () => {
    expect(parse('q=x&type=post').type).toBe('post')
    expect(parse('q=x&type=bogus').type).toBeNull()
    expect(parse('q=x').type).toBeNull()
  })

  it('reads the page number, defaulting to 1', () => {
    expect(parse('page=3').page).toBe(3)
    expect(parse('page=-3').page).toBe(1)
    expect(parse('page=x').page).toBe(1)
    expect(parse('').page).toBe(1)
  })
})

describe('search service: outages and freshness', () => {
  const quiet = () => vi.spyOn(console, 'error').mockImplementation(() => {})
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

  it('pauses after a failed first load instead of asking Sanity on every search', async () => {
    const logged = quiet()
    let time = 0
    const loadRecords = vi
      .fn<() => Promise<SearchRecord[]>>()
      .mockRejectedValueOnce(new Error('Sanity is down'))
      .mockResolvedValue([record('a', 'apples')])
    const service = createSearchService({loadRecords, now: () => time})
    await expect(service.search(search('apples'))).rejects.toThrow('Sanity is down')
    // Straight away, and without asking Sanity again.
    await expect(service.search(search('apples'))).rejects.toThrow('Sanity is down')
    expect(loadRecords).toHaveBeenCalledTimes(1)
    time = 10_001
    expect(await titles(service.search(search('apples')))).toEqual(['a'])
    expect(loadRecords).toHaveBeenCalledTimes(2)
    logged.mockRestore()
  })

  it('waits longer after each failure in a row, and says how many', async () => {
    const logged = quiet()
    let time = 0
    const loadRecords = vi.fn<() => Promise<SearchRecord[]>>().mockRejectedValue(new Error('down'))
    const service = createSearchService({loadRecords, now: () => time})
    await service.search(search('apples')).catch(() => {})
    time = 10_001
    await service.search(search('apples')).catch(() => {})
    expect(loadRecords).toHaveBeenCalledTimes(2)
    // The second pause is twice the first.
    time = 10_001 + 15_000
    await service.search(search('apples')).catch(() => {})
    expect(loadRecords).toHaveBeenCalledTimes(2)
    time = 10_001 + 20_001
    await service.search(search('apples')).catch(() => {})
    expect(loadRecords).toHaveBeenCalledTimes(3)
    expect(String(logged.mock.calls[1][0])).toContain('2 in a row')
    logged.mockRestore()
  })

  it('counts a loader that throws at once as a failed load', async () => {
    const logged = quiet()
    const service = createSearchService({
      loadRecords: () => {
        throw new Error('thrown at once')
      },
    })
    await expect(service.search(search('apples'))).rejects.toThrow('thrown at once')
    logged.mockRestore()
  })

  it('keeps an index that arrives after a search stopped waiting for it', async () => {
    const loadRecords = vi.fn(async () => {
      await sleep(40)
      return [record('late', 'apples')]
    })
    const service = createSearchService({loadRecords, waitMs: 5})
    await expect(service.search(search('apples'))).rejects.toThrow(/no index after waiting/)
    await sleep(60)
    expect(await titles(service.search(search('apples')))).toEqual(['late'])
    expect(loadRecords).toHaveBeenCalledTimes(1)
  })

  it('waits briefly for a fresh index when the one it has is very old', async () => {
    let time = 0
    const loadRecords = vi
      .fn<() => Promise<SearchRecord[]>>()
      .mockResolvedValueOnce([record('old', 'apples')])
      .mockResolvedValueOnce([record('new', 'apples')])
    const service = createSearchService({loadRecords, now: () => time})
    await service.search(search('apples'))
    time = 6 * 60_000
    expect(await titles(service.search(search('apples')))).toEqual(['new'])
  })

  it('answers from a very old index if a fresh one is slow to come', async () => {
    let time = 0
    const loadRecords = vi
      .fn<() => Promise<SearchRecord[]>>()
      .mockResolvedValueOnce([record('old', 'apples')])
      .mockImplementationOnce(async () => {
        await sleep(100)
        return [record('new', 'apples')]
      })
    const service = createSearchService({loadRecords, now: () => time, staleWaitMs: 10})
    await service.search(search('apples'))
    time = 6 * 60_000
    expect(await titles(service.search(search('apples')))).toEqual(['old'])
  })

  it('skips reloading when nothing has changed', async () => {
    let time = 0
    let stamp = 'v1'
    const loadRecords = vi.fn(async () => [record('a', 'apples')])
    const loadStamp = vi.fn(async () => stamp)
    const service = createSearchService({loadRecords, loadStamp, now: () => time})
    await service.search(search('apples'))
    time = 61_000
    await service.search(search('apples'))
    await sleep(0)
    expect(loadStamp).toHaveBeenCalledTimes(2)
    expect(loadRecords).toHaveBeenCalledTimes(1)
    // Changed: reloaded.
    stamp = 'v2'
    time = 2 * 61_000
    await service.search(search('apples'))
    await sleep(0)
    expect(loadRecords).toHaveBeenCalledTimes(2)
  })
})

describe('the change check', () => {
  const doc = (id: string, type: string, updatedAt: string) => ({_id: id, _type: type, _updatedAt: updatedAt})
  const stampOf = (dataset: Array<{_id: string; _type: string}>) =>
    createContentLoader(memorySource(dataset)).loadPublished(SEARCH_STAMP_QUERY)

  it('changes when a page, post or global block is edited, added, or removed', async () => {
    const base = [
      doc('page-a', 'page', '2026-01-01'),
      doc('post-b', 'post', '2026-01-02'),
      doc('g', 'globalBlock', '2026-01-03'),
    ]
    const before = JSON.stringify(await stampOf(base))
    expect(JSON.stringify(await stampOf([...base.slice(0, 2), doc('g', 'globalBlock', '2026-02-01')]))).not.toBe(before)
    expect(JSON.stringify(await stampOf(base.slice(1)))).not.toBe(before)
    expect(JSON.stringify(await stampOf([...base, doc('page-c', 'page', '2025-01-01')]))).not.toBe(before)
    expect(JSON.stringify(await stampOf([...base, {...doc('drafts.page-a', 'page', '2027-01-01')}]))).toBe(before)
  })

  it('covers every searchable type', () => {
    for (const type of [...Object.keys(SEARCH_TYPE_LABELS), 'globalBlock'])
      expect(SEARCH_STAMP_QUERY).toContain(`"${type}"`)
  })
})

describe('saved indexes (Netlify Blobs)', () => {
  /** A snapshot store held in memory, standing in for Netlify Blobs. */
  function memoryStore() {
    let saved: {stamp: string; data: Uint8Array} | null = null
    return {
      writes: 0,
      async read() {
        return saved
      },
      async stampOf() {
        return saved?.stamp ?? null
      },
      async write(stamp: string, data: Uint8Array) {
        this.writes++
        saved = {stamp, data}
      },
    }
  }
  const settle = async (waitUntil: ReturnType<typeof vi.fn>) => {
    for (const [promise] of waitUntil.mock.calls) await promise
  }

  it('restores a saved index on a fresh server instead of loading and building one', async () => {
    const snapshots = memoryStore()
    const first = createSearchService({
      loadRecords: async () => [record('a', 'apples')],
      loadStamp: async () => 'v1',
      snapshots,
    })
    const waitUntil = vi.fn()
    await first.search({...search('apples'), waitUntil})
    await settle(waitUntil)
    expect(snapshots.writes).toBe(1)

    const loadRecords = vi.fn(async () => [record('b', 'apples')])
    const fresh = createSearchService({loadRecords, loadStamp: async () => 'v1', snapshots})
    expect(await titles(fresh.search(search('apples')))).toEqual(['a'])
    expect(loadRecords).not.toHaveBeenCalled()
  })

  it('builds as usual, and saves, when the saved index is for older content', async () => {
    const snapshots = memoryStore()
    const old = createSearchService({
      loadRecords: async () => [record('a', 'apples')],
      loadStamp: async () => 'v1',
      snapshots,
    })
    const waitUntil = vi.fn()
    await old.search({...search('apples'), waitUntil})
    await settle(waitUntil)

    const loadRecords = vi.fn(async () => [record('b', 'apples')])
    const fresh = createSearchService({loadRecords, loadStamp: async () => 'v2', snapshots})
    const freshWait = vi.fn()
    expect(await titles(fresh.search({...search('apples'), waitUntil: freshWait}))).toEqual(['b'])
    await settle(freshWait)
    expect(loadRecords).toHaveBeenCalledTimes(1)
    expect(await snapshots.stampOf()).toBe('v2')
  })

  it('doesn’t save again an index that is already saved', async () => {
    const snapshots = memoryStore()
    for (let i = 0; i < 3; i++) {
      const service = createSearchService({
        loadRecords: async () => [record('a', 'apples')],
        loadStamp: async () => 'v1',
        snapshots,
      })
      const waitUntil = vi.fn()
      await service.search({...search('apples'), waitUntil})
      await settle(waitUntil)
    }
    expect(snapshots.writes).toBe(1)
  })

  it('carries on without saved indexes when the store fails', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = {
      read: () => Promise.reject(new Error('blobs down')),
      stampOf: () => Promise.reject(new Error('blobs down')),
      write: () => Promise.reject(new Error('blobs down')),
    }
    const service = createSearchService({
      loadRecords: async () => [record('a', 'apples')],
      loadStamp: async () => 'v1',
      snapshots: broken,
    })
    const waitUntil = vi.fn()
    expect(await titles(service.search({...search('apples'), waitUntil}))).toEqual(['a'])
    await settle(waitUntil)
    expect(logged).toHaveBeenCalled()
    logged.mockRestore()
  })
})
