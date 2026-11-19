import {BLOG_PATH, PRIVATE_PATHS} from '../../sanity/siteConfig'

/**
 * sitemap.xml and robots.txt, built as plain strings so they're easy to test. The sitemap lists every
 * page and post with its last-modified date and its images (the image extension is how Google finds
 * images that only appear in page content). The routes are app/routes/sitemap.tsx and robots.tsx.
 */

export interface SitemapEntry {
  /** A path on the site: `/`, `/blog/my-post`, `/portfolio/case-studies`. */
  path: string
  /** ISO date-time of the last change. */
  lastModified?: string | null
  /** Absolute image URLs shown on the page. */
  images?: ReadonlyArray<string | null | undefined>
}

/** A page or post as SITEMAP_QUERY returns it. */
export interface SitemapDocument {
  _type: string
  _updatedAt: string
  /** An editor has hidden it from search engines (`seo.noIndex`). */
  hidden: boolean
  path: string | null
  /** Image URLs, possibly nested (page builder blocks inside a page). */
  images: unknown
}

/**
 * The sitemap's entries, in path order: every page and post that has a path and isn't hidden from search
 * engines, and the blog (which is a page only once an editor makes one).
 */
export function sitemapEntries(documents: ReadonlyArray<SitemapDocument>): SitemapEntry[] {
  const entries: SitemapEntry[] = documents
    .filter((document) => document.path && !document.hidden)
    .map((document) => ({
      path: document.path as string,
      lastModified: document._updatedAt,
      images: [document.images].flat(3).filter((url): url is string => typeof url === 'string'),
    }))

  // The blog lists the posts, hidden ones too, so it changes whenever the newest one does, as well as when
  // its own page (if there is one yet) is edited.
  const newestPost = documents
    .filter((document) => document._type === 'post')
    .map((document) => document._updatedAt)
    .sort()
    .at(-1)
  const blog = entries.find((entry) => entry.path === BLOG_PATH)
  const blogHidden = documents.some((document) => document.path === BLOG_PATH && document.hidden)
  if (blog) {
    if (newestPost && (!blog.lastModified || newestPost > blog.lastModified)) blog.lastModified = newestPost
  } else if (!blogHidden) {
    entries.push({path: BLOG_PATH, lastModified: newestPost})
  }

  return entries.sort((a, b) => a.path.localeCompare(b.path))
}

const escapeXml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

export function buildSitemap(origin: string, entries: ReadonlyArray<SitemapEntry>): string {
  const urls = entries.map((entry) => {
    const images = [...new Set((entry.images ?? []).filter((url): url is string => Boolean(url)))]
    return [
      '  <url>',
      `    <loc>${escapeXml(origin + entry.path)}</loc>`,
      entry.lastModified ? `    <lastmod>${escapeXml(entry.lastModified)}</lastmod>` : null,
      ...images.map((url) => `    <image:image><image:loc>${escapeXml(url)}</image:loc></image:image>`),
      '  </url>',
    ]
      .filter(Boolean)
      .join('\n')
  })

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}

export function buildRobots(origin: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    // The Studio and the draft-mode handshake are not for search engines.
    ...PRIVATE_PATHS.map((path) => `Disallow: ${path}`),
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n')
}
