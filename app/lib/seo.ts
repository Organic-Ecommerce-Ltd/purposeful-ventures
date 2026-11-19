import {stegaClean} from '@sanity/client/stega'
import type {PAGE_QUERY_RESULT, POST_QUERY_RESULT} from '../../sanity.types'
import {richTextExcerpt} from './richtext'
import {socialImage} from './sanity/image'

/**
 * Everything a page needs in <head> for search engines and social sharing, from Sanity fields.
 * In draft mode these strings carry stega (invisible click-to-edit markers), which must never reach
 * <head> or structured data, so everything is cleaned here.
 */

/**
 * What every route's <head> needs from the root loader: the site's name and where it is served from.
 * Both are ready to use: the title is already cleaned of stega.
 */
export interface SiteInfo {
  siteTitle?: string
  /** `https://example.com`, taken from the request, so it is right on any domain or preview URL. */
  origin?: string
  /** The organisation's profiles elsewhere (the footer's social links), for its structured data. */
  sameAs?: string[]
  /** Where the organisation is (the footer's locations, e.g. "Leeds"), for its structured data. */
  locations?: string[]
}

/**
 * What a page (PAGE_QUERY) says about itself in search results and when shared: its SEO fields, or
 * failing those, its title and a summary of its first paragraph.
 */
export function pageSeo(page: PAGE_QUERY_RESULT | undefined) {
  return {
    title: page?.seo?.title || page?.title,
    description:
      page?.seo?.description ||
      richTextExcerpt(page?.pageBuilder?.find((block) => block._type === 'textBlock')?.content),
    image: socialImage(page?.seo?.image),
    noindex: page?.seo?.noIndex === true,
  }
}

/**
 * The same for a post (POST_QUERY): its SEO fields, or failing those, its excerpt or a summary of its first
 * paragraph, and its main image when no share image is set. `shareImage` is the image it chose, for the post's
 * structured data.
 */
export function postSeo(post: POST_QUERY_RESULT | undefined) {
  // The editor's share image wins; otherwise the post's main image.
  const shareImage = post?.seo?.image?.asset ? post.seo.image : post?.mainImage
  return {
    title: post?.seo?.title || post?.title,
    description: post?.seo?.description || post?.excerpt || richTextExcerpt(post?.body),
    image: socialImage(shareImage),
    noindex: post?.seo?.noIndex === true,
    shareImage,
  }
}

/** Reads `SiteInfo` from the route matches: the root loader returns it as `site`. */
export function siteInfo(matches: ReadonlyArray<{id?: string; loaderData?: unknown} | undefined>): SiteInfo {
  const root = matches.find((match) => match?.id === 'root')?.loaderData as {site?: SiteInfo} | undefined
  return root?.site ?? {}
}

type MetaDescriptor =
  | {title: string}
  | {name: string; content: string}
  | {property: string; content: string}
  | {tagName: 'link'; rel: string; href: string}
  | {'script:ld+json': Record<string, unknown>}

interface SeoInput {
  title: string | null | undefined
  description?: string | null
  siteTitle?: string | null
  /** The homepage uses the bare site title. */
  isHome?: boolean
  /** Social share image: an absolute URL (see `socialImage` in app/lib/sanity/image.ts). */
  image?: {url: string; width: number; height: number; alt?: string} | undefined
  /** Open Graph type. */
  type?: 'website' | 'article'
  /** The page's own absolute URL. Becomes the canonical link and `og:url`. */
  canonical?: string
  /** Structured data (schema.org). One object, or several. */
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>
  /**
   * Keep the page out of search engines: the search results page, and any page or post an editor has hidden
   * (`seo.noIndex`). Never also block such a page in robots.txt: a crawler has to fetch it to see this.
   */
  noindex?: boolean
}

export function buildMeta({
  title,
  description,
  siteTitle,
  isHome,
  image,
  type = 'website',
  canonical,
  jsonLd,
  noindex,
}: SeoInput): MetaDescriptor[] {
  const pageTitle = title ? stegaClean(title) : ''
  const site = siteTitle ? stegaClean(siteTitle) : ''
  const fullTitle = isHome || !pageTitle ? site || pageTitle : site ? `${pageTitle} | ${site}` : pageTitle
  const summary = description ? stegaClean(description) : undefined
  const shareTitle = pageTitle || site
  const imageAlt = image?.alt ? stegaClean(image.alt) : shareTitle
  const url = canonical ? stegaClean(canonical) : undefined

  return [
    {title: fullTitle},
    ...(noindex ? [{name: 'robots', content: 'noindex'}] : []),
    ...(summary ? [{name: 'description', content: summary}] : []),
    // One canonical URL per page: stops query strings and trailing slashes splitting its ranking.
    ...(url ? [{tagName: 'link' as const, rel: 'canonical', href: url}] : []),

    {property: 'og:type', content: type},
    {property: 'og:title', content: shareTitle},
    ...(summary ? [{property: 'og:description', content: summary}] : []),
    ...(site ? [{property: 'og:site_name', content: site}] : []),
    ...(url ? [{property: 'og:url', content: url}] : []),

    {name: 'twitter:card', content: image ? 'summary_large_image' : 'summary'},
    {name: 'twitter:title', content: shareTitle},
    ...(summary ? [{name: 'twitter:description', content: summary}] : []),

    ...(image
      ? [
          {property: 'og:image', content: image.url},
          {property: 'og:image:width', content: String(image.width)},
          {property: 'og:image:height', content: String(image.height)},
          {property: 'og:image:alt', content: imageAlt},
          {name: 'twitter:image', content: image.url},
          {name: 'twitter:image:alt', content: imageAlt},
        ]
      : []),

    // React Router escapes these, so a stray `</script>` in a title can't break out of the tag.
    ...(jsonLd ? [jsonLd].flat().map((data) => ({'script:ld+json': stegaClean(data)})) : []),
  ]
}

/** The page's URL without a trailing slash (except the homepage), on the site's origin. */
export function canonicalUrl(origin: string | undefined, pathname: string): string | undefined {
  if (!origin) return undefined
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return `${origin}${path}`
}

interface BlogPostingInput {
  url: string
  headline: string
  description?: string
  datePublished: string
  dateModified?: string
  /** Absolute image URLs. Google asks for several crops (16:9, 4:3, 1:1). */
  images?: string[]
  siteName?: string
  /** The homepage's URL (`https://example.com/`), which the site's @ids are built on. */
  siteUrl?: string
}

/**
 * The @ids that make the site's structured data one connected thing: the homepage describes the website and
 * the organisation under these, and every post points back at them, so search engines read the publisher of
 * each post as that same organisation rather than a new one with the same name.
 */
const websiteId = (siteUrl: string) => `${siteUrl}#website`
const organizationId = (siteUrl: string) => `${siteUrl}#organization`

/** schema.org BlogPosting, which is what lets a post show up as an article with an image in search. */
export function blogPostingJsonLd({
  url,
  headline,
  description,
  datePublished,
  dateModified,
  images,
  siteName,
  siteUrl,
}: BlogPostingInput): Record<string, unknown> {
  // Named in full as well as by @id, so the post's own page says who published it.
  const publisher = siteName
    ? {'@type': 'Organization', ...(siteUrl ? {'@id': organizationId(siteUrl)} : {}), name: siteName}
    : undefined
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    mainEntityOfPage: {'@type': 'WebPage', '@id': url},
    ...(siteUrl ? {isPartOf: {'@id': websiteId(siteUrl)}} : {}),
    headline,
    ...(description ? {description} : {}),
    datePublished,
    dateModified: dateModified ?? datePublished,
    ...(images?.length ? {image: images} : {}),
    ...(publisher ? {author: publisher, publisher} : {}),
  }
}

/** schema.org BreadcrumbList: the trail search results can show instead of the URL. Pass it top first. */
export function breadcrumbJsonLd(trail: ReadonlyArray<{name: string; url: string}>): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}

/**
 * schema.org WebSite and Organization, for the homepage: the site's name, who is behind it, and where they
 * are. Each has an @id (see organizationId) that posts point back at.
 */
export function siteJsonLd({
  name,
  url,
  logo,
  sameAs,
  locations,
}: {
  name: string
  /** The homepage's URL, `https://example.com/`. */
  url: string
  logo?: string
  sameAs?: ReadonlyArray<string>
  /** Towns or cities, as editors write them in the footer: "Leeds". */
  locations?: ReadonlyArray<string>
}): Array<Record<string, unknown>> {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': websiteId(url),
      name,
      url,
      publisher: {'@id': organizationId(url)},
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': organizationId(url),
      name,
      url,
      ...(logo ? {logo} : {}),
      ...(sameAs?.length ? {sameAs} : {}),
      // Its offices. Only a town is known, so that is all the address says.
      ...(locations?.length
        ? {
            location: locations.map((place) => ({
              '@type': 'Place',
              name: place,
              address: {'@type': 'PostalAddress', addressLocality: place},
            })),
          }
        : {}),
    },
  ]
}
