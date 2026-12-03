import {validateApiPerspective, type ClientPerspective} from '@sanity/client'
import {
  createContext,
  createCookieSessionStorage,
  type MiddlewareFunction,
  type RouterContextProvider,
} from 'react-router'
import type {DraftMode} from './content'
import {serverEnv} from './env.server'

/**
 * The only owner of draft mode: decided once per request in `draftModeMiddleware`, which also sets cache headers so
 * they can't drift. Unset means not in draft mode (fails closed).
 */

const PUBLISHED: DraftMode = {enabled: false, perspective: 'published'}

const draftModeContext = createContext<DraftMode>(PUBLISHED)

/** Whether this request is in draft mode. Read from the middleware's decision, not from the cookie. */
export function getDraftMode(context: Readonly<RouterContextProvider>): DraftMode {
  return context.get(draftModeContext)
}

const isProduction = !import.meta.env.DEV

/**
 * In production the Studio may embed the site cross-origin, so `SameSite=None; Secure; Partitioned` (works where
 * third-party cookies are blocked). Locally `Lax` is enough.
 */
const {getSession, commitSession, destroySession} = createCookieSessionStorage({
  cookie: {
    name: '__sanity_draft_mode',
    httpOnly: true,
    path: '/',
    sameSite: isProduction ? 'none' : 'lax',
    secure: isProduction,
    partitioned: isProduction,
    secrets: [serverEnv.sessionSecret],
    maxAge: 60 * 60 * 8,
  },
})

/** Turns the perspective Presentation sends (`drafts`, `published`, `rXYZ,drafts`) into a client perspective. */
export function parsePerspective(value: string | null | undefined): ClientPerspective {
  if (value === 'drafts' || value === 'published') return value

  const stack = (value ?? '').split(',').filter(Boolean)
  if (stack.length === 0) return 'drafts'
  try {
    validateApiPerspective(stack)
    return stack
  } catch {
    return 'drafts'
  }
}

/** A missing, unsigned or tampered cookie all mean the same thing: not in draft mode. */
async function readDraftMode(request: Request): Promise<DraftMode> {
  try {
    const session = await getSession(request.headers.get('Cookie'))
    if (!session.get('draftMode')) return PUBLISHED
    return {enabled: true, perspective: parsePerspective(session.get('perspective'))}
  } catch {
    return PUBLISHED
  }
}

/** Decides draft mode for the request, and makes the response's cache headers agree with it. */
export const draftModeMiddleware: MiddlewareFunction<Response> = async ({request, context}, next) => {
  const draftMode = await readDraftMode(request)
  context.set(draftModeContext, draftMode)

  const response = await next()

  const headers = new Headers(response.headers)
  headers.append('Vary', 'Cookie')
  if (draftMode.enabled) headers.set('Cache-Control', 'private, no-store')
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

/**
 * Turns draft mode on, for the Presentation handshake. `perspective` is what Studio is previewing.
 * Returns the headers to send with the redirect.
 */
export async function enableDraftMode(request: Request, perspective: string | null | undefined) {
  const session = await getSession(request.headers.get('Cookie'))
  session.set('draftMode', true)
  session.set('perspective', perspective ?? 'drafts')
  return {'Set-Cookie': await commitSession(session)}
}

/** Turns draft mode off. Returns the headers to send with the redirect. */
export async function disableDraftMode(request: Request) {
  const session = await getSession(request.headers.get('Cookie'))
  return {'Set-Cookie': await destroySession(session)}
}
