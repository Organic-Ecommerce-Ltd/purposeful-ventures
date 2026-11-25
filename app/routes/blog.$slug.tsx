import {stegaClean} from '@sanity/client/stega'
import {Link} from 'react-router'
import type {Route} from './+types/blog.$slug'
import {BLOG_PATH, SITE_NAME} from '../../sanity/siteConfig'
import {Container} from '~/components/Container'
import {RichText} from '~/components/RichText'
import {formatDate} from '~/lib/format'
import {SanityImage} from '~/components/SanityImage'
import {structuredDataImages} from '~/lib/sanity/image'
import {slugify} from '../../sanity/slugify'
import {useContent} from '~/lib/sanity/content'
import {notFound} from '~/lib/redirects.server'
import {loadContent} from '~/lib/sanity/content.server'
import {useDataAttribute} from '~/lib/sanity/draftMode'
import {POST_QUERY} from '~/lib/sanity/queries'
import {blogPostingJsonLd, breadcrumbJsonLd, buildMeta, canonicalUrl, postSeo, siteInfo} from '~/lib/seo'

export async function loader({context, params, url}: Route.LoaderArgs) {
  const post = await loadContent(context, POST_QUERY, {slug: params.slug})
  // No post here: an old address may have a redirect, else 404.
  if (!post.initial.data) return notFound(url.pathname)
  return {post}
}

export const meta: Route.MetaFunction = ({loaderData, matches, location}) => {
  const post = loaderData?.post.initial.data
  const {siteTitle, origin} = siteInfo(matches)
  const canonical = canonicalUrl(origin, location.pathname)

  const {shareImage, ...seo} = postSeo(post)
  const {description} = seo

  return buildMeta({
    ...seo,
    siteTitle,
    type: 'article',
    canonical,
    jsonLd:
      post && canonical && origin
        ? [
            blogPostingJsonLd({
              url: canonical,
              headline: post.title,
              description,
              datePublished: post.publishedAt,
              dateModified: post._updatedAt,
              // Google asks for several crops of the image (16:9, 4:3, 1:1).
              images: structuredDataImages(shareImage, slugify(shareImage?.alt ?? '', 60) || undefined),
              siteName: siteTitle,
              siteUrl: `${origin}/`,
            }),
            breadcrumbJsonLd([
              {name: siteTitle ?? SITE_NAME, url: `${origin}/`},
              {name: 'Blog', url: `${origin}${BLOG_PATH}`},
              {name: post.title, url: canonical},
            ]),
          ]
        : undefined,
  })
}

export default function Post({loaderData}: Route.ComponentProps) {
  const post = useContent(loaderData.post)
  const dataAttribute = useDataAttribute()

  if (!post) return null

  const field = (path: string) => dataAttribute({id: post._id, type: 'post', path})

  return (
    <article>
      <header className="bg-background pb-12 pt-16 text-foreground md:pb-20 md:pt-28">
        <Container>
          <p className="mb-6 flex flex-wrap items-center gap-x-4 text-sm font-semibold uppercase tracking-[0.22em]">
            <Link to={BLOG_PATH} className="underline-offset-4 hover:underline">
              Blog
            </Link>
            <span aria-hidden="true">/</span>
            <time dateTime={stegaClean(post.publishedAt)}>{formatDate(post.publishedAt)}</time>
          </p>
          <h1
            data-sanity={field('title')}
            className="max-w-6xl text-balance text-[clamp(2.75rem,9vw,8rem)] font-black uppercase leading-[0.88] tracking-[-0.045em]"
          >
            {post.title}
          </h1>
          {post.excerpt ? (
            <p
              data-sanity={field('excerpt')}
              className="mt-8 max-w-3xl text-[clamp(1.4rem,2.6vw,2.4rem)] leading-[1.2] tracking-[-0.015em]"
            >
              {post.excerpt}
            </p>
          ) : null}
        </Container>
      </header>

      {post.mainImage?.asset ? (
        <figure data-sanity={field('mainImage')} className="bg-background pb-12 md:pb-20">
          <Container>
            {/* The hero image is the page's Largest Contentful Paint: load it first. */}
            <SanityImage
              image={post.mainImage}
              aspectRatio={16 / 9}
              layout="container"
              priority
              className="w-full object-cover"
            />
          </Container>
        </figure>
      ) : null}

      <div data-sanity={field('body')} className="bg-background pb-24 text-foreground md:pb-36">
        <Container>
          <RichText value={post.body} headingLevel={2} />
        </Container>
      </div>
    </article>
  )
}
