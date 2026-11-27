import {RouterContextProvider} from 'react-router'
import {describe, expect, it} from 'vitest'
import {contentSecurityPolicy, getNonce, securityMiddleware} from '../app/lib/security.server'
import {frameAncestors} from '../sanity/siteConfig'
import {EMBED_ORIGINS, PLAYER_ORIGINS} from '../sanity/video'

const directives = (policy: string) =>
  Object.fromEntries(policy.split('; ').map((directive) => [directive.split(' ')[0], directive.split(' ').slice(1)]))

describe('the content security policy', () => {
  const policy = directives(contentSecurityPolicy({nonce: 'abc123', development: false}))

  it('runs only this site’s scripts and inline scripts carrying the nonce', () => {
    expect(policy['script-src']).toEqual(["'self'", "'nonce-abc123'"])
    expect(policy['object-src']).toEqual(["'none'"])
    expect(policy['base-uri']).toEqual(["'self'"])
  })

  it('allows what the site uses: Sanity’s CDN and Vimeo’s file links for images and videos, the two video players, Teamtailor', () => {
    expect(policy['img-src']).toContain('https://cdn.sanity.io')
    expect(policy['media-src']).toContain('https://cdn.sanity.io')
    // Vimeo's file links answer with a redirect to its CDN, which the policy checks too.
    expect(policy['media-src']).toEqual(expect.arrayContaining(['https://player.vimeo.com', 'https://*.vimeocdn.com']))
    expect(policy['frame-src']).toEqual([...PLAYER_ORIGINS, ...EMBED_ORIGINS])
  })

  it('lets only Studio frame the site, as the static files do', () => {
    expect(policy['frame-ancestors'].join(' ')).toBe(frameAncestors({development: false}))
  })

  it('only restricts framing in development, where Vite injects scripts of its own', () => {
    expect(contentSecurityPolicy({nonce: 'abc123', development: true})).toBe(
      `frame-ancestors ${frameAncestors({development: true})}`,
    )
  })
})

describe('the security middleware', () => {
  async function handle(response: Response) {
    const context = new RouterContextProvider()
    const result = (await securityMiddleware(
      {request: new Request('http://localhost/'), params: {}, context, url: new URL('http://localhost/')} as never,
      async () => response,
    )) as Response
    return {nonce: getNonce(context), response: result}
  }

  it('makes a fresh nonce for every request', async () => {
    const a = await handle(new Response('a'))
    const b = await handle(new Response('b'))
    expect(a.nonce).toMatch(/^[A-Za-z0-9+/]{22}==$/)
    expect(a.nonce).not.toBe(b.nonce)
  })

  it('gives every response the basic security headers', async () => {
    const {response} = await handle(new Response('{}', {headers: {'Content-Type': 'application/json'}}))
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(response.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin')
    expect(response.headers.get('Content-Security-Policy')).toBeNull()
  })

  it('gives HTML its content security policy, with this request’s nonce', async () => {
    const {nonce, response} = await handle(new Response('<html>', {headers: {'Content-Type': 'text/html'}}))
    // Tests run as development, where only framing is restricted.
    expect(response.headers.get('Content-Security-Policy')).toBe(contentSecurityPolicy({nonce, development: true}))
  })

  it('keeps the status, the body and the other headers', async () => {
    const {response} = await handle(new Response('missing', {status: 404, headers: {'X-Other': '1'}}))
    expect(response.status).toBe(404)
    expect(await response.text()).toBe('missing')
    expect(response.headers.get('X-Other')).toBe('1')
  })
})
