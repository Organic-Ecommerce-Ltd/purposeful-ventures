import {createContext, type MiddlewareFunction, type RouterContextProvider} from 'react-router'
import {frameAncestors} from '../../sanity/siteConfig'
import {EMBED_ORIGINS, PLAYER_ORIGINS} from '../../sanity/video'

/**
 * Security headers, for every response, in one place. Netlify's [[headers]] in netlify.toml only reach
 * static files, never a server function's response, so server-rendered pages get theirs here.
 *
 * The content security policy says what a page may load and run. Inline scripts (React Router's hydration
 * data) carry a nonce made fresh for each request; nothing else inline may run. When you add a third
 * party (analytics, a form, a map), add its origins to the directive it needs below.
 */

/** Where images come from: Sanity's image CDN. */
const IMAGE_ORIGINS = ['https://cdn.sanity.io']

/**
 * Where videos come from: uploads on Sanity's CDN, and Vimeo's file links, which answer with a redirect to Vimeo's
 * CDN (the policy checks where a redirect goes too).
 */
const VIDEO_ORIGINS = [...IMAGE_ORIGINS, 'https://player.vimeo.com', 'https://*.vimeocdn.com']

/** What the browser talks to: Sanity's APIs, for editors' live preview only. Visitors talk only to this site. */
const API_ORIGINS = ['https://*.api.sanity.io', 'https://*.apicdn.sanity.io', 'wss://*.api.sanity.io']

export function contentSecurityPolicy({nonce, development}: {nonce: string; development: boolean}): string {
  // In development Vite injects its own inline scripts and a websocket for hot reload: only framing is
  // restricted there, so Presentation still works.
  if (development) return `frame-ancestors ${frameAncestors({development})}`

  return [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}'`,
    // Inline style attributes (image aspect ratios and placeholders; the editors' overlay) need this.
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: ${IMAGE_ORIGINS.join(' ')}`,
    `media-src 'self' ${VIDEO_ORIGINS.join(' ')}`,
    `font-src 'self' data:`,
    `connect-src 'self' ${API_ORIGINS.join(' ')}`,
    `frame-src ${[...PLAYER_ORIGINS, ...EMBED_ORIGINS].join(' ')}`,
    `frame-ancestors ${frameAncestors({development})}`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `object-src 'none'`,
  ].join('; ')
}

const nonceContext = createContext<string>('')

/** This request's nonce (set by `securityMiddleware`). */
export const getNonce = (context: Readonly<RouterContextProvider>) => context.get(nonceContext)

const newNonce = () => Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64')

/** Makes the request's nonce, and gives every response its security headers. */
export const securityMiddleware: MiddlewareFunction<Response> = async ({context}, next) => {
  const nonce = newNonce()
  context.set(nonceContext, nonce)

  const response = await next()

  const headers = new Headers(response.headers)
  headers.set('X-Content-Type-Options', 'nosniff')
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  if (headers.get('Content-Type')?.startsWith('text/html')) {
    headers.set('Content-Security-Policy', contentSecurityPolicy({nonce, development: import.meta.env.DEV}))
  }
  return new Response(response.body, {status: response.status, statusText: response.statusText, headers})
}
