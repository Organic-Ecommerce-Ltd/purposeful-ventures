import {data, redirect} from 'react-router'
import type {REDIRECT_QUERY_RESULT} from '../../sanity.types'
import {redirectPath} from '../../sanity/linkRule'
import {linkTarget} from './sanity/links'
import {loadPublishedContent} from './sanity/content.server'
import {REDIRECT_QUERY} from './sanity/queries'

/**
 * Redirects editors manage in the Studio (sanity/schemaTypes/documents/redirect.ts). They are looked up only
 * when a request would otherwise be a 404, so they cost nothing on normal page views.
 */

/**
 * Where a redirect found for the `requested` address sends the visitor, if it can: a page or post, an address, or a file.
 * Never to itself, never to an email or phone number, never to a non-link.
 */
export function redirectTarget(found: REDIRECT_QUERY_RESULT, requested: URL): {to: string; status: 301 | 302} | null {
  const link = linkTarget(found?.to)
  if (!link || link.kind === 'mailto' || link.kind === 'tel') return null
  const to = new URL(link.href, requested)
  if (to.host === requested.host && redirectPath(to.pathname) === redirectPath(requested.pathname)) return null
  return {to: link.href, status: found?.permanent === false ? 302 : 301}
}

/**
 * Throws the response for a path with no page: the redirect editors set up for it, or a 404. Published
 * redirects only, so a draft never sends visitors anywhere.
 */
export async function notFound(url: URL): Promise<never> {
  const path = redirectPath(url.pathname)
  if (path) {
    const target = redirectTarget(await loadPublishedContent(REDIRECT_QUERY, {path}), url)
    if (target) throw redirect(target.to, target.status)
  }
  throw data('Page not found', {status: 404})
}
