import {stegaClean} from '@sanity/client/stega'
import {data, Link, redirect} from 'react-router'
import type {Route} from './+types/blog._index'
import {BLOG_SLUG, parsePagePath, postPath} from '../../sanity/pagePaths'
import {BLOG_PATH, POSTS_PER_PAGE, SITE_NAME} from '../../sanity/siteConfig'
import {Container} from '~/components/Container'
import {PageBuilder} from '~/components/PageBuilder'
import {SanityImage} from '~/components/SanityImage'
import {SmartLink} from '~/components/SmartLink'
import {pageTrail} from '~/lib/breadcrumbs'
import {formatDate} from '~/lib/format'
import {listPage, pageCount, pageHref, sliceFor} from '~/lib/pagination'
import {useContent} from '~/lib/sanity/content'
import {loadContent} from '~/lib/sanity/content.server'
import {useDataAttribute, useDraftMode} from '~/lib/sanity/draftMode'
import {PAGE_QUERY, POSTS_QUERY} from '~/lib/sanity/queries'
import {breadcrumbJsonLd, buildMeta, canonicalUrl, pageSeo, siteInfo} from '~/lib/seo'

/**
 * The blog: a page like any other (the top-level page with the slug `blog`, see BLOG_SLUG), so editors
 * give it content and link to it, followed by the posts, newest first, a page of them at a time.
 */
const blogPath = parsePagePath(BLOG_SLUG)

export async function loader({context, url}: Route.LoaderArgs) {
  const list = listPage(url)
  if (list.kind === 'redirect') throw redirect(list.to, 301)
  if (list.kind === 'not-found') throw data('Page not found', {status: 404})
  if (blogPath.kind !== 'page') throw new Error(`The blog's path isn't a page path: ${BLOG_PATH}`)

  const [blog, posts] = await Promise.all([
    loadContent(context, PAGE_QUERY, blogPath.params),
    loadContent(context, POSTS_QUERY, sliceFor(list.number, POSTS_PER_PAGE)),
  ])
  const pages = pageCount(posts.initial.data.total, POSTS_PER_PAGE)
  if (list.number > pages) throw data('Page not found', {status: 404})

  return {blog, posts, pageNumber: list.number, pages}
}

export const meta: Route.MetaFunction = ({loaderData, matches, location}) => {
  const {siteTitle, origin} = siteInfo(matches)
  const blog = loaderData?.blog.initial.data
  const pageNumber = loaderData?.pageNumber ?? 1
  const seo = pageSeo(blog)
  const title = stegaClean(seo.title) || 'Blog'

  return buildMeta({
    ...seo,
    title: pageNumber > 1 ? `${title}, page ${pageNumber}` : title,
    description: seo.description || 'Notes, ideas and updates.',
    siteTitle,
    // Each page of the list is its own page, so each is canonical to itself.
    canonical: canonicalUrl(origin, pageHref(location.pathname, pageNumber)),
    jsonLd:
      blog && origin
        ? breadcrumbJsonLd(
            pageTrail(blog, BLOG_PATH, siteTitle ?? SITE_NAME).map((crumb) => ({
              name: crumb.name,
              url: new URL(crumb.href, origin).href,
            })),
          )
        : undefined,
  })
}

export default function BlogIndex({loaderData}: Route.ComponentProps) {
  // Live in draft mode, like any page.
  const blog = useContent(loaderData.blog)
  const {posts} = useContent(loaderData.posts)
  const {pageNumber, pages} = loaderData
  const dataAttribute = useDataAttribute()
  const draftMode = useDraftMode()

  return (
    <>
      {blog ? <PageBuilder blocks={blog.pageBuilder} pageTitle={blog.title} documentId={blog._id} documentType="page" /> : null}
      {blog?.pageBuilder?.length ? null : (
        // No content yet (or no blog page in the Studio): its title, so the page still has a heading.
        <section className="bg-background pb-16 pt-16 text-foreground md:pb-24 md:pt-28">
          <Container>
            <h1 className="text-[clamp(3.25rem,12.5vw,11.5rem)] font-black uppercase leading-[0.86] tracking-[-0.045em]">
              {blog?.title || 'Blog'}
            </h1>
          </Container>
        </section>
      )}

      <section className="bg-foreground py-12 text-background md:py-20">
        <Container>
          {posts.length === 0 ? (
            <p className="text-xl">No posts yet. Publish one in the Studio and it will appear here.</p>
          ) : (
            // Three across from md up, matching the `third` image layout.
            <ul className="grid gap-x-8 gap-y-14 md:grid-cols-3">
              {posts.map((post) => (
                <li
                  key={post._id}
                  data-sanity={dataAttribute({id: post._id, type: 'post', path: 'title'})}
                  className="group relative flex flex-col"
                >
                  {/* The box holds its shape without an image, so the grid stays even. */}
                  <div className="relative aspect-3/2 overflow-hidden bg-background/10">
                    <SanityImage image={post.mainImage} layout="third" fill mobileVersion={false} />
                  </div>
                  <time
                    dateTime={stegaClean(post.publishedAt)}
                    className="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-background/70"
                  >
                    {formatDate(post.publishedAt)}
                  </time>
                  <h2 className="mt-2 text-balance text-2xl font-bold leading-tight tracking-[-0.02em]">
                    <Link
                      to={postPath(stegaClean(post.slug))}
                      prefetch={draftMode ? 'none' : 'intent'}
                      className="after:absolute after:inset-0 group-hover:underline group-hover:decoration-current group-hover:decoration-2 group-hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-current"
                    >
                      {post.title}
                    </Link>
                  </h2>
                  {post.excerpt ? <p className="mt-3 line-clamp-3 text-background/80">{post.excerpt}</p> : null}
                </li>
              ))}
            </ul>
          )}

          {pages > 1 ? (
            // Real links, so search engines can follow them to every post.
            <nav
              aria-label="Blog pages"
              className="mt-12 flex items-center justify-between gap-6 text-sm font-semibold uppercase tracking-[0.14em]"
            >
              {pageNumber > 1 ? (
                <SmartLink
                  href={pageHref(BLOG_PATH, pageNumber - 1)}
                  rel="prev"
                  className="underline-offset-8 hover:underline"
                >
                  ← Newer posts
                </SmartLink>
              ) : (
                <span />
              )}
              <p>
                Page {pageNumber} of {pages}
              </p>
              {pageNumber < pages ? (
                <SmartLink
                  href={pageHref(BLOG_PATH, pageNumber + 1)}
                  rel="next"
                  className="underline-offset-8 hover:underline"
                >
                  Older posts →
                </SmartLink>
              ) : (
                <span />
              )}
            </nav>
          ) : null}
        </Container>
      </section>
    </>
  )
}
