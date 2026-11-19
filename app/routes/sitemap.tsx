import type {Route} from './+types/sitemap'
import {loadPublishedContent} from '~/lib/sanity/content.server'
import {SITEMAP_QUERY} from '~/lib/sanity/queries'
import {buildSitemap, sitemapEntries} from '~/lib/sitemap'

/**
 * /sitemap.xml: every page and post that isn't hidden from search engines, with last-modified dates and
 * images. Published content only, whatever the visitor's cookies say. Resource route: no component, just the XML.
 */
export async function loader({request}: Route.LoaderArgs) {
  const origin = new URL(request.url).origin
  const documents = await loadPublishedContent(SITEMAP_QUERY)

  return new Response(buildSitemap(origin, sitemapEntries(documents)), {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
