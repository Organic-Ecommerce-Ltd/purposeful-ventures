import {redirect, useLocation} from 'react-router'
import type {Route} from './+types/page'
import {parsePagePath} from '../../sanity/pagePaths'
import {Breadcrumbs} from '~/components/Breadcrumbs'
import {Container} from '~/components/Container'
import {PageBuilder} from '~/components/PageBuilder'
import {pageTrail} from '~/lib/breadcrumbs'
import {notFound} from '~/lib/redirects.server'
import {useContent} from '~/lib/sanity/content'
import {loadContent} from '~/lib/sanity/content.server'
import {PAGE_QUERY} from '~/lib/sanity/queries'
import {breadcrumbJsonLd, buildMeta, canonicalUrl, pageSeo, siteInfo, siteJsonLd} from '~/lib/seo'
import {SITE_NAME} from '../../sanity/siteConfig'

/**
 * One route module for every page: it serves `/` (the top-level page with slug `home`) and, as
 * the splat, any nested path such as /one/two/three. The path is matched against the page's
 * whole ancestor chain, so /two/three never matches a top-level `three`. What a path means (the
 * homepage, a redirect, nothing) is decided by `parsePagePath` in sanity/pagePaths.ts.
 */
export async function loader({context, params, url}: Route.LoaderArgs) {
  const route = parsePagePath(('*' in params ? params['*'] : '') ?? '')
  if (route.kind === 'redirect') throw redirect(route.to, 301)
  // No page here: an old address may have a redirect (sanity/schemaTypes/documents/redirect.ts), else 404.
  if (route.kind === 'not-found') return notFound(url.pathname)

  const page = await loadContent(context, PAGE_QUERY, route.params)
  if (!page.initial.data) return notFound(url.pathname)

  return {page, isHome: route.isHome}
}

export const meta: Route.MetaFunction = ({loaderData, matches, location}) => {
  const page = loaderData?.page.initial.data
  const {siteTitle, origin, sameAs, locations} = siteInfo(matches)
  const canonical = canonicalUrl(origin, location.pathname)
  const name = siteTitle ?? SITE_NAME

  return buildMeta({
    ...pageSeo(page),
    siteTitle,
    isHome: loaderData?.isHome,
    canonical,
    jsonLd:
      !page || !origin || !canonical
        ? undefined
        : loaderData?.isHome
          ? // The homepage says what the site is, and who is behind it.
            siteJsonLd({name, url: `${origin}/`, logo: `${origin}/apple-touch-icon.png`, sameAs, locations})
          : // Other pages show where they sit: Example Agency > Portfolio > Case Studies.
            breadcrumbJsonLd(
              pageTrail(page, canonical, name).map((crumb) => ({
                name: crumb.name,
                url: new URL(crumb.href, origin).href,
              })),
            ),
  })
}

export default function Page({loaderData}: Route.ComponentProps) {
  // Live: in draft mode edits from Studio stream into `page` without a refresh.
  const page = useContent(loaderData.page)
  const {pathname} = useLocation()

  if (!page) return null

  return (
    <>
      {/* Nested pages show where they sit; a top-level page's trail would only say "Home". */}
      {page.ancestors.length ? (
        <Container className="pt-8 md:pt-10">
          <Breadcrumbs trail={pageTrail(page, pathname, 'Home')} />
        </Container>
      ) : null}
      <PageBuilder blocks={page.pageBuilder} pageTitle={page.title} documentId={page._id} documentType="page" />
    </>
  )
}
