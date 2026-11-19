import {beforeEach, describe, expect, it, vi} from 'vitest'
import type {SearchResponse} from '../app/lib/search/types'

const search = vi.fn<(params: unknown) => Promise<SearchResponse>>()
vi.mock('~/lib/search/service.server', () => ({
  searchService: {search: (params: unknown) => search(params)},
  platformWaitUntil: () => undefined,
}))

const {loader: apiLoader} = await import('../app/routes/api.search')
const {loader: pageLoader} = await import('../app/routes/search')

const answer = (query: string): SearchResponse => ({
  query,
  type: null,
  total: 1,
  results: [{id: 'a', type: 'page', typeLabel: 'Page', title: 'Maths', href: '/maths', snippet: []}],
})

/** A loader's arguments, as far as these loaders read them. */
const args = (path: string) => {
  const request = new Request(`https://example.com${path}`)
  return {request, url: new URL(request.url), params: {}, context: {}} as never
}

beforeEach(() => {
  search.mockReset()
})

describe('/api/search', () => {
  it('answers with results as JSON, briefly cacheable', async () => {
    search.mockResolvedValue(answer('maths'))
    const response = (await apiLoader(args('/api/search?q=maths'))) as Response
    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=0, s-maxage=60')
    expect(await response.json()).toEqual(answer('maths'))
    expect(search).toHaveBeenCalledWith({query: 'maths', type: null, limit: 8, offset: 0})
  })

  it('answers a lone quote with nothing found, not an error', async () => {
    search.mockResolvedValue({query: '"', type: null, total: 0, results: []})
    const response = (await apiLoader(args('/api/search?q=%22'))) as Response
    expect(response.status).toBe(200)
    expect((await response.json()).total).toBe(0)
  })

  it('says search is unavailable when the index can’t be built', async () => {
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    search.mockRejectedValue(new Error('Sanity is down'))
    const response = (await apiLoader(args('/api/search?q=maths'))) as Response
    expect(response.status).toBe(503)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(await response.json()).toEqual({error: 'unavailable'})
  })
})

describe('/search', () => {
  it('searches the page of results asked for', async () => {
    search.mockResolvedValue({...answer('maths'), total: 25})
    const data = await pageLoader(args('/search?q=maths&type=post&page=2'))
    expect(search).toHaveBeenCalledWith({query: 'maths', type: 'post', limit: 20, offset: 20})
    expect(data).toMatchObject({unavailable: false, response: {total: 25}, page: 2})
  })

  it('shows just the form without a query', async () => {
    const data = await pageLoader(args('/search'))
    expect(search).not.toHaveBeenCalled()
    expect(data).toMatchObject({unavailable: false, response: null})
  })

  it('asks for more letters when given one, without searching', async () => {
    const data = await pageLoader(args('/search?q=a'))
    expect(search).not.toHaveBeenCalled()
    expect(data).toMatchObject({tooShort: true, response: null})
  })

  it('sends a page number past the end to the last page', async () => {
    search.mockResolvedValue({...answer('maths'), total: 25})
    const thrown = await pageLoader(args('/search?q=maths&type=post&page=9')).catch((error: unknown) => error)
    expect(thrown).toBeInstanceOf(Response)
    expect((thrown as Response).status).toBe(302)
    expect((thrown as Response).headers.get('Location')).toBe('/search?q=maths&type=post&page=2')
  })

  it('says search is unavailable rather than failing the page', async () => {
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    search.mockRejectedValue(new Error('Sanity is down'))
    const data = await pageLoader(args('/search?q=maths'))
    expect(data).toMatchObject({unavailable: true, response: null})
  })
})
