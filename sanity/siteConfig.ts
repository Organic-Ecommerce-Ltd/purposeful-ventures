/**
 * Site configuration that more than one tool needs to agree on: the app, the Studio, the Sanity CLI,
 * the dev scripts and the seed script. Each used to carry its own copy of these values.
 *
 * This file must stay free of imports so it loads everywhere: Node (including scripts run with plain
 * `node`), the browser, and the Studio.
 *
 * Two values still have to be written out in files that can't import code. `netlify.toml` carries the
 * production frame-ancestors header and the /studio redirects; `siteConfig.test.ts` fails if they drift.
 */

/** The Studio's title, and the site title until an editor sets one in Site settings. */
export const SITE_NAME = 'Purposeful Ventures'

// ---------------------------------------------------------------------------------------------
// Where things live
// ---------------------------------------------------------------------------------------------

/** The Studio is served from this path on the site's own domain. */
export const STUDIO_BASE_PATH = '/studio'

/** Local `sanity dev` port. The site's dev server proxies STUDIO_BASE_PATH to it (vite.config.ts). */
export const STUDIO_DEV_PORT = 3333

/** Where the site's dev server runs, and so where Presentation looks for it locally. */
export const SITE_DEV_ORIGIN = 'http://localhost:5173'

/** The blog: an index here, and each post at <BLOG_PATH>/<slug>. */
export const BLOG_PATH = '/blog'

/**
 * Case studies, each at <CASE_STUDIES_PATH>/<slug>, and announcements, at <ANNOUNCEMENTS_PATH>/<slug> (the
 * wireframes' addresses). The index at each path is an ordinary page with a content feed; the documents below it
 * are served by app/routes/item.tsx, which comes before the pages in app/routes.ts.
 */
export const CASE_STUDIES_PATH = '/our-work/case-studies'
export const ANNOUNCEMENTS_PATH = '/insights/announcements'

/** Posts on each page of the blog index (/blog, /blog?page=2, ...). */
export const POSTS_PER_PAGE = 12

/** The Presentation handshake: Studio opens `enable` to turn draft mode on, `disable` to turn it off. */
export const DRAFT_MODE_PATHS = {
  enable: '/api/draft-mode/enable',
  disable: '/api/draft-mode/disable',
} as const

/** Paths search engines must stay out of (robots.txt). */
export const PRIVATE_PATHS = [STUDIO_BASE_PATH, '/api/'] as const

// ---------------------------------------------------------------------------------------------
// Sanity
// ---------------------------------------------------------------------------------------------

/**
 * The Sanity API version, for the Studio and for the app unless `SANITY_API_VERSION` overrides it.
 * Pinning a date keeps query behaviour stable.
 */
export const API_VERSION = '2026-07-01'

/**
 * Documents that exist exactly once. A singleton has a schema TYPE (what GROQ filters on and the Studio
 * hides from "new document") and a fixed document ID (what the desk structure opens). They happen to
 * be spelled the same, but they are different things, so each has its own name.
 */
export const SITE_SETTINGS_TYPE = 'siteSettings'
export const SITE_SETTINGS_ID = 'siteSettings'
export const SINGLETON_TYPES: ReadonlySet<string> = new Set([SITE_SETTINGS_TYPE])

// ---------------------------------------------------------------------------------------------
// Embedding
// ---------------------------------------------------------------------------------------------

/**
 * Who may embed the site in an iframe: Studio's Presentation tool. `'self'` covers the Studio served
 * from STUDIO_BASE_PATH on this domain (also locally, where Vite proxies it); the Sanity origins cover
 * a Studio hosted by Sanity (<name>.sanity.studio). In development any localhost covers a standalone
 * `npm run dev:studio`.
 */
export function frameAncestors({development}: {development: boolean}): string {
  return [
    "'self'",
    'https://*.sanity.studio',
    'https://*.sanity.io',
    ...(development ? ['http://localhost:*'] : []),
  ].join(' ')
}
