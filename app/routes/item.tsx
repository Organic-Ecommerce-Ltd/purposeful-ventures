import {stegaClean} from '@sanity/client/stega'
import type {Route} from './+types/item'
import {ANNOUNCEMENTS_PATH, CASE_STUDIES_PATH, SITE_NAME} from '../../sanity/siteConfig'
import {Breadcrumbs} from '~/components/Breadcrumbs'
import {Container} from '~/components/Container'
import {Media} from '~/components/Media'
import {PageBuilder} from '~/components/PageBuilder'
import {formatDate} from '~/lib/format'
import {PROSE_CLASSES} from '~/lib/layout'
import {notFound} from '~/lib/redirects.server'
import {hasMedia} from '~/lib/richtext'
import {useContent} from '~/lib/sanity/content'
import {loadContent} from '~/lib/sanity/content.server'
import {useDataAttribute} from '~/lib/sanity/draftMode'
import {socialImage} from '~/lib/sanity/image'
import {ITEM_QUERY} from '~/lib/sanity/queries'
import {breadcrumbJsonLd, buildMeta, canonicalUrl, siteInfo} from '~/lib/seo'

/** The two kinds of item this route serves, by where they live. */
const KINDS = [
  {type: 'caseStudy', path: CASE_STUDIES_PATH, label: 'Case study', index: 'Case studies'},
  {type: 'announcement', path: ANNOUNCEMENTS_PATH, label: 'Announcement', index: 'Announcements'},
] as const

const kindAt = (pathname: string) => KINDS.find((kind) => pathname.startsWith(`${kind.path}/`)) ?? KINDS[0]

/**
 * A case study or an announcement: its title, date, summary and main media, then its page builder. A plain
 * template until the designed ones (T09, T10, T13) are built.
 */
export async function loader({context, params, url}: Route.LoaderArgs) {
  const kind = kindAt(url.pathname)
  const item = await loadContent(context, ITEM_QUERY, {type: kind.type, slug: params.slug ?? ''})
  if (!item.initial.data) return notFound(url.pathname)
  return {item, kind: kind.type}
}

export const meta: Route.MetaFunction = ({loaderData, matches, location}) => {
  const item = loaderData?.item.initial.data
  const kind = kindAt(location.pathname)
  const {siteTitle, origin} = siteInfo(matches)
  const canonical = canonicalUrl(origin, location.pathname)
  return buildMeta({
    title: item?.seo?.title || item?.title,
    description: item?.seo?.description || item?.summary || undefined,
    image: socialImage(item?.seo?.image ?? item?.media?.image),
    noindex: item?.seo?.noIndex === true,
    siteTitle,
    canonical,
    jsonLd:
      item && canonical && origin
        ? breadcrumbJsonLd([
            {name: siteTitle ?? SITE_NAME, url: `${origin}/`},
            {name: kind.index, url: `${origin}${kind.path}`},
            {name: item.title ?? '', url: canonical},
          ])
        : undefined,
  })
}

export default function Item({loaderData}: Route.ComponentProps) {
  const item = useContent(loaderData.item)
  const dataAttribute = useDataAttribute()
  if (!item) return null
  const kind = KINDS.find((candidate) => candidate.type === stegaClean(item._type)) ?? KINDS[0]
  const field = (path: string) => dataAttribute({id: item._id, type: item._type, path})

  return (
    <>
      <Container className="pt-8 md:pt-10">
        <Breadcrumbs
          trail={[
            {name: 'Home', href: '/'},
            {name: kind.index, href: kind.path},
            {name: item.title ?? '', href: ''},
          ]}
        />
      </Container>
      <header className="pb-12 pt-10 md:pb-16 md:pt-14">
        <Container>
          <div className={PROSE_CLASSES}>
            <p className="type-eyebrow">
              {kind.label}
              {item.tags?.length ? (
                <span className="text-muted"> · {item.tags.map((tag) => tag.title).join(', ')}</span>
              ) : null}
            </p>
            <h1 data-sanity={field('title')} className="mt-3 type-h1">
              {item.title}
            </h1>
            {item.summary ? (
              <p data-sanity={field('summary')} className="mt-5 type-lead">
                {item.summary}
              </p>
            ) : null}
            {item.date ? <p className="mt-5 type-small text-muted">{formatDate(item.date)}</p> : null}
          </div>
          {hasMedia(item.media) ? (
            <div data-sanity={field('media')} className="mt-10">
              <Media media={item.media} layout="container" aspectRatio={16 / 9} priority />
            </div>
          ) : null}
        </Container>
      </header>
      <PageBuilder
        blocks={item.pageBuilder}
        pageTitle={item.title}
        startIndex={1}
        documentId={item._id}
        documentType={item._type}
      />
    </>
  )
}
