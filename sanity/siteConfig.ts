/**
 * Settings the app, Studio, CLI and scripts must agree on. No imports, so plain `node` can load it too.
 * netlify.toml repeats the frame-ancestors header and the /studio redirects: change them together.
 */

/** The Studio's title, and the site title until an editor sets one in Site settings. */
export const SITE_NAME = 'Purposeful Ventures'

// --- Where things live ---

/** The Studio is served from this path on the site's own domain. */
export const STUDIO_BASE_PATH = '/studio'

/** Local `sanity dev` port. The site's dev server proxies STUDIO_BASE_PATH to it (vite.config.ts). */
export const STUDIO_DEV_PORT = 3333

/** Where the site's dev server runs, and so where Presentation looks for it locally. */
export const SITE_DEV_ORIGIN = 'http://localhost:5173'

/** The blog: an index here, and each post at <BLOG_PATH>/<slug>. */
export const BLOG_PATH = '/blog'

/**
 * Case studies and announcements live at <PATH>/<slug>. Each index is an ordinary page with a content feed; the
 * documents are served by app/routes/item.tsx, which comes before the pages in app/routes.ts.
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

// --- Sanity ---

/** Sanity API version for the Studio and app (unless `SANITY_API_VERSION` overrides it); pinned for stable queries. */
export const API_VERSION = '2026-07-01'

/**
 * Singletons. The schema type (what GROQ filters on) and the fixed document ID (what the desk opens) are spelled
 * the same but are different things, so each gets its own name.
 */
export const SITE_SETTINGS_TYPE = 'siteSettings'
export const SITE_SETTINGS_ID = 'siteSettings'
export const SINGLETON_TYPES: ReadonlySet<string> = new Set([SITE_SETTINGS_TYPE])

// --- Embedding ---

/**
 * Who may frame the site (Presentation): `'self'` for /studio, Sanity's origins for a hosted Studio, and in
 * development any localhost for a standalone `npm run dev:studio`.
 */
export function frameAncestors({development}: {development: boolean}): string {
  return [
    "'self'",
    'https://*.sanity.studio',
    'https://*.sanity.io',
    ...(development ? ['http://localhost:*'] : []),
  ].join(' ')
}
