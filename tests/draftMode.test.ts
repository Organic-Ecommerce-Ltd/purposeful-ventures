import {RouterContextProvider} from 'react-router'
import {afterEach, describe, expect, it, vi} from 'vitest'
import {
  disableDraftMode,
  draftModeMiddleware,
  enableDraftMode,
  getDraftMode,
  parsePerspective,
} from '../app/lib/sanity/draftMode.server'

/** Runs a request through the middleware, as React Router does, and reports what it decided. */
async function handle(headers: Record<string, string> = {}, respond: () => Response = () => new Response('page')) {
  const context = new RouterContextProvider()
  const request = new Request('http://localhost/some/page', {headers})
  const response = await draftModeMiddleware(
    {request, params: {}, context, url: new URL(request.url)} as never,
    async () => respond(),
  )
  return {draftMode: getDraftMode(context), response: response as Response}
}

/** The `Cookie` header a browser would send back after Presentation's handshake. */
async function cookieFor(perspective?: string) {
  const {'Set-Cookie': setCookie} = await enableDraftMode(new Request('http://localhost/'), perspective)
  return {setCookie, header: setCookie.split(';')[0]}
}

describe('who is in draft mode', () => {
  it('nobody, by default', async () => {
    const {draftMode} = await handle()
    expect(draftMode).toEqual({enabled: false, perspective: 'published'})
  })

  it('fails closed: a route outside the middleware gets published content', () => {
    expect(getDraftMode(new RouterContextProvider())).toEqual({enabled: false, perspective: 'published'})
  })

  it('an editor who went through the Presentation handshake', async () => {
    const {header} = await cookieFor()
    const {draftMode} = await handle({Cookie: header})
    expect(draftMode).toEqual({enabled: true, perspective: 'drafts'})
  })

  it('on the perspective Presentation is previewing', async () => {
    const {header} = await cookieFor('rABC,drafts')
    expect((await handle({Cookie: header})).draftMode).toEqual({enabled: true, perspective: ['rABC', 'drafts']})
  })

  it('not someone with a tampered cookie', async () => {
    const {header} = await cookieFor()
    const tampered = header.replace(/.$/, (last) => (last === 'A' ? 'B' : 'A'))
    expect((await handle({Cookie: tampered})).draftMode.enabled).toBe(false)
  })

  it('not someone with a cookie that is just their own invention', async () => {
    for (const cookie of ['__sanity_draft_mode=1', '__sanity_draft_mode=%%%', '__sanity_draft_mode=', 'other=value']) {
      expect((await handle({Cookie: cookie})).draftMode.enabled, cookie).toBe(false)
    }
  })

  it('not anyone, once the cookie is cleared', async () => {
    const {'Set-Cookie': cleared} = await disableDraftMode(new Request('http://localhost/'))
    expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970/)
  })
})

describe('perspectives', () => {
  it('reads what Presentation sends', () => {
    expect(parsePerspective('drafts')).toBe('drafts')
    expect(parsePerspective('published')).toBe('published')
    expect(parsePerspective('rABC,drafts')).toEqual(['rABC', 'drafts'])
    expect(parsePerspective(undefined)).toBe('drafts')
    expect(parsePerspective(',,')).toBe('drafts')
  })
})

describe('cache headers on the response', () => {
  it('say every response depends on the cookie', async () => {
    const {response} = await handle()
    expect(response.headers.get('Vary')).toBe('Cookie')
  })

  it('leave visitors’ responses cacheable', async () => {
    const {response} = await handle()
    expect(response.headers.get('Cache-Control')).toBeNull()
  })

  it('forbid any cache from keeping or sharing an editor’s response', async () => {
    const {header} = await cookieFor()
    const {response} = await handle({Cookie: header})
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
    expect(response.headers.get('Vary')).toBe('Cookie')
  })

  it('add to the response’s own Vary header rather than replace it', async () => {
    const {response} = await handle({}, () => new Response('x', {headers: {Vary: 'Accept-Encoding'}}))
    expect(response.headers.get('Vary')).toBe('Accept-Encoding, Cookie')
  })

  it('keep the status, the body and every other header', async () => {
    const {response} = await handle({}, () => new Response('missing', {status: 404, headers: {'X-Other': '1'}}))
    expect(response.status).toBe(404)
    expect(await response.text()).toBe('missing')
    expect(response.headers.get('X-Other')).toBe('1')
  })

  it('keep a redirect’s cookie', async () => {
    const respond = () => {
      const headers = new Headers({Location: '/'})
      headers.append('Set-Cookie', 'a=1')
      headers.append('Set-Cookie', 'b=2')
      return new Response(null, {status: 307, headers})
    }
    const {response} = await handle({}, respond)
    expect(response.headers.getSetCookie()).toEqual(['a=1', 'b=2'])
  })
})

describe('the cookie', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('is HttpOnly, and plain Lax on localhost', async () => {
    const {setCookie} = await cookieFor()
    expect(setCookie).toMatch(/HttpOnly/)
    expect(setCookie).toMatch(/SameSite=Lax/)
    expect(setCookie).not.toMatch(/Secure/)
  })

  it('works inside Studio’s iframe in production: SameSite=None, Secure and Partitioned', async () => {
    vi.stubEnv('DEV', false)
    vi.stubEnv('PROD', true)
    vi.resetModules()
    const production = await import('../app/lib/sanity/draftMode.server')
    const {'Set-Cookie': setCookie} = await production.enableDraftMode(new Request('http://localhost/'), undefined)
    expect(setCookie).toMatch(/SameSite=None/)
    expect(setCookie).toMatch(/Secure/)
    expect(setCookie).toMatch(/Partitioned/)
    expect(setCookie).toMatch(/HttpOnly/)
  })
})
