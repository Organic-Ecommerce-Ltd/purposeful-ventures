import {stegaClean} from '@sanity/client/stega'
import {describe, expect, it} from 'vitest'
import {PAGE_QUERY, POST_QUERY, POSTS_QUERY, SITE_SETTINGS_QUERY, SITEMAP_QUERY} from '../app/lib/sanity/queries'
import {createContentLoader, type DraftMode} from '../app/lib/sanity/content'
import {linkTarget} from '../app/lib/sanity/links'
import {STEGA_RUN} from '../scripts/stega.mjs'
import {parsePagePath} from '../sanity/pagePaths'
import {BLOG_PATH, POSTS_PER_PAGE, SITE_NAME} from '../sanity/siteConfig'
import {sliceFor} from '../app/lib/pagination'
import {memorySource, type Document} from './support/memorySource'
import {seed, seededPagePaths} from './support/seed'

const VISITOR: DraftMode = {enabled: false, perspective: 'published'}
const EDITOR: DraftMode = {enabled: true, perspective: 'drafts'}

const hasStega = (value: unknown) => STEGA_RUN.test(JSON.stringify(value))

describe('what a visitor gets', () => {
  it('is published content with no stega, whatever the source returns', async () => {
    // A source that misbehaves: it puts stega on every string, even for a published request.
    const source = memorySource(seed, {stega: 'always'})
    const content = createContentLoader(source)

    const loaded = await content.load(VISITOR, SITE_SETTINGS_QUERY)

    // The premise: the source's own answer is full of stega.
    const raw = await source.query(SITE_SETTINGS_QUERY, {}, {perspective: 'published', draft: false})
    expect(hasStega(raw.data)).toBe(true)

    expect(hasStega(loaded.initial.data)).toBe(false)
    expect(loaded.initial.data?.title).toBe(SITE_NAME)
  })

  it('asks the source for published content, and not for stega', async () => {
    const source = memorySource(seed)
    await createContentLoader(source).load(VISITOR, SITE_SETTINGS_QUERY)
    expect(source.calls.at(-1)?.options).toEqual({perspective: 'published', draft: false})
  })

  it('is still published when the cookie asked for another perspective, because no cookie was valid', async () => {
    const source = memorySource(seed)
    await createContentLoader(source).load({enabled: false, perspective: ['rABC', 'drafts']}, SITE_SETTINGS_QUERY)
    expect(source.calls.at(-1)?.options.perspective).toBe('published')
  })

  it('never includes a draft', async () => {
    const dataset = [
      ...seed,
      {...seed.find((doc) => doc._id === 'page-contact')!, _id: 'drafts.page-contact', title: 'Unpublished title'},
    ]
    const route = parsePagePath('contact')
    if (route.kind !== 'page') throw new Error('unreachable')

    const {initial} = await createContentLoader(memorySource(dataset)).load(VISITOR, PAGE_QUERY, route.params)
    expect(initial.data?.title).not.toBe('Unpublished title')
  })
})

describe('what an editor gets in draft mode', () => {
  it('is the draft, with stega, and the same content underneath', async () => {
    const draftContact = {
      ...seed.find((doc) => doc._id === 'page-contact')!,
      _id: 'drafts.page-contact',
      title: 'Unpublished title',
    }
    const dataset = [...seed, draftContact]
    const source = memorySource(dataset)
    const content = createContentLoader(source)
    const route = parsePagePath('contact')
    if (route.kind !== 'page') throw new Error('unreachable')

    const draft = await content.load(EDITOR, PAGE_QUERY, route.params)
    const published = await content.load(VISITOR, PAGE_QUERY, route.params)

    expect(hasStega(draft.initial.data)).toBe(true) // click-to-edit is on
    expect(stegaClean(draft.initial.data?.title)).toBe('Unpublished title')
    expect(published.initial.data?.title).not.toBe('Unpublished title')
    expect(source.calls.at(-2)?.options).toEqual({perspective: 'drafts', draft: true})
  })

  it('uses the perspective Presentation asked for', async () => {
    const source = memorySource(seed)
    await createContentLoader(source).load({enabled: true, perspective: ['rABC', 'drafts']}, SITE_SETTINGS_QUERY)
    expect(source.calls.at(-1)?.options).toEqual({perspective: ['rABC', 'drafts'], draft: true})
  })
})

describe('what a route hands to useContent', () => {
  const content = createContentLoader(memorySource(seed))

  it('for an editor, includes the query and its params, exactly, so live preview re-runs the same query', async () => {
    const loaded = await content.load(EDITOR, POST_QUERY, {slug: 'notes-from-the-studio'})
    expect(loaded.live).toEqual({query: POST_QUERY, params: {slug: 'notes-from-the-studio'}})
  })

  it('for a visitor, is just the content: no query text in the page', async () => {
    const loaded = await content.load(VISITOR, POST_QUERY, {slug: 'notes-from-the-studio'})
    expect(loaded.live).toBeUndefined()
    expect(JSON.stringify(loaded)).not.toContain('_type == "post"')
    expect(loaded.initial.perspective).toBe('published')
  })
})

describe('the Sanity client the site uses for visitors', () => {
  it('reads published content through Sanity’s CDN, with no stega', async () => {
    // Nothing per query overrides this, so it is what every visitor request uses (see content.server.ts).
    const {client} = await import('../app/lib/sanity/client')
    const config = client.config()
    expect(config.useCdn).toBe(true)
    expect(config.perspective).toBe('published')
    expect(config.stega.enabled).toBe(false)
  })
})

describe('the Sanity client the server uses', () => {
  it('gives up on a request after 10 seconds', async () => {
    // Sanity's default is 5 minutes, and the loader shares a request in flight with every later identical one,
    // so one stalled request would hold up every retry (search, and pages) for that long.
    const {serverClient} = await import('../app/lib/sanity/content.server')
    expect(serverClient.config().timeout).toBe(10_000)
  })
})

describe('published content for machines', () => {
  it('has no drafts and no stega, whoever is asking', async () => {
    const source = memorySource(
      [...seed, {...seed[1], _id: 'drafts.extra', _type: 'post', title: 'Draft only', slug: {current: 'draft-only'}}],
      {stega: 'always'},
    )
    const entries = await createContentLoader(source).loadPublished(SITEMAP_QUERY)
    expect(hasStega(entries)).toBe(false)
    expect(JSON.stringify(entries)).not.toContain('draft-only')
    expect(source.calls.at(-1)?.options).toEqual({perspective: 'published', draft: false})
  })
})

describe('the site’s queries on the seeded content', () => {
  const content = createContentLoader(memorySource(seed))

  it('serve every page at the path its parents give it, and no other page there', async () => {
    for (const {id, path} of seededPagePaths()) {
      const route = parsePagePath(path === '/' ? '' : path)
      if (route.kind === 'redirect') continue // /home itself isn't a path
      if (route.kind !== 'page') throw new Error(`${path} should be a page path`)
      const {initial} = await content.load(VISITOR, PAGE_QUERY, route.params)
      expect(initial.data?._id, path).toBe(id)
    }
  })

  it('have a blog page at the blog’s address, which the nav links to', async () => {
    const route = parsePagePath(BLOG_PATH)
    if (route.kind !== 'page') throw new Error('unreachable')
    const {initial} = await content.load(VISITOR, PAGE_QUERY, route.params)
    expect(initial.data?.title).toBe('Blog')
    expect(initial.data?.pageBuilder?.length).toBeGreaterThan(0)

    const settings = (await content.load(VISITOR, SITE_SETTINGS_QUERY)).initial.data
    expect(JSON.stringify(settings?.headerNav)).toContain(`"href":"${BLOG_PATH}"`)
  })

  it('give each page the pages above it, for breadcrumbs', async () => {
    const route = parsePagePath('portfolio/case-studies/fictional-academy')
    if (route.kind !== 'page') throw new Error('unreachable')
    const {initial} = await content.load(VISITOR, PAGE_QUERY, route.params)
    expect(initial.data?.ancestors.map((ancestor) => ancestor.href).sort()).toEqual([
      '/portfolio',
      '/portfolio/case-studies',
    ])
    expect(initial.data?.ancestors.every((ancestor) => ancestor.title)).toBe(true)
  })

  it('find nothing at a path that no page has', async () => {
    for (const path of [
      'nope',
      'portfolio/nope',
      'case-studies',
      'case-studies/fictional-academy',
      'the-tech/fictional-academy',
    ]) {
      const route = parsePagePath(path)
      if (route.kind !== 'page') throw new Error('unreachable')
      expect((await content.load(VISITOR, PAGE_QUERY, route.params)).initial.data, path).toBeNull()
    }
  })

  it('resolve the header and footer links to real paths', async () => {
    const {initial} = await content.load(VISITOR, SITE_SETTINGS_QUERY)
    const site = initial.data!
    const hrefs = [
      ...(site.headerNav ?? []).flatMap((item) => [
        item.link?.href,
        ...(item.children ?? []).map((child) => child.link?.href),
      ]),
      site.headerCta?.link?.href,
      site.footer?.ctaLink?.link?.href,
      site.footer?.privacyHref,
    ].filter(Boolean)

    expect(hrefs).toEqual(
      expect.arrayContaining([
        '/',
        '/portfolio',
        '/portfolio/case-studies',
        '/the-tech/beacon',
        '/podcast',
        '/blog',
        '/contact',
        '/privacy',
      ]),
    )
    for (const href of hrefs) expect(href).toMatch(/^\//)
  })

  it('resolve every link and button inside rich text to somewhere usable', async () => {
    const targets: string[] = []
    for (const {path} of seededPagePaths()) {
      const route = parsePagePath(path === '/' ? '' : path)
      if (route.kind !== 'page') continue
      const {initial} = await content.load(VISITOR, PAGE_QUERY, route.params)
      // The block a global block holds is part of each page it is placed on.
      const blocks = (initial.data?.pageBuilder ?? []).flatMap((item) =>
        item._type === 'reference' ? (item.globalBlock?.block ? [item.globalBlock.block] : []) : [item],
      )
      for (const block of blocks) {
        if (block._type !== 'textBlock') continue
        for (const node of block.content ?? []) {
          const links =
            node._type === 'block'
              ? (node.markDefs ?? []).filter((def) => def._type === 'link')
              : node._type === 'buttonGroup'
                ? (node.buttons ?? []).map((button) => button.link)
                : []
          for (const link of links) {
            const target = linkTarget(link)
            expect(target, `${path}: ${JSON.stringify(link)}`).not.toBeNull()
            targets.push(target!.href)
          }
        }
      }
    }
    // The placeholder content shows every kind: a page (and a section of one), a post, an address,
    // an email and a phone number.
    expect(targets).toEqual(
      expect.arrayContaining([
        '/portfolio',
        '/style-guide#lists-steps-and-checks',
        '/blog/five-questions-every-open-day-should-answer',
        'https://example.com',
        'mailto:hello@example.com',
        'tel:+442079460000',
      ]),
    )
  })

  it('list every page and post once in the sitemap, with its path', async () => {
    const entries = await content.loadPublished(SITEMAP_QUERY)
    const paths = entries.map((entry) => entry.path)

    expect(new Set(paths).size).toBe(paths.length)
    expect([...paths].sort()).toEqual(
      [
        ...seededPagePaths().map((page) => page.path),
        ...seed.filter((doc) => doc._type === 'post').map((doc) => `/blog/${(doc.slug as {current: string}).current}`),
      ].sort(),
    )
  })

  it('list posts, newest first', async () => {
    const {initial} = await content.load(VISITOR, POSTS_QUERY, sliceFor(1, POSTS_PER_PAGE))
    const dates = initial.data.posts.map((post) => post.publishedAt)
    expect(dates.length).toBeGreaterThan(1)
    expect(dates).toEqual([...dates].sort().reverse())
  })
})

describe('the blog, page by page', () => {
  // 30 posts, one a day: post-01 is the oldest, post-30 the newest.
  const posts: Document[] = Array.from({length: 30}, (_, i) => {
    const n = String(i + 1).padStart(2, '0')
    return {
      _id: `post-${n}`,
      _type: 'post',
      title: `Post ${n}`,
      slug: {current: `post-${n}`},
      publishedAt: `2026-01-${n}T09:00:00.000Z`,
    }
  })
  const content = createContentLoader(memorySource(posts))
  const page = async (number: number, perPage = 12) =>
    (await content.load(VISITOR, POSTS_QUERY, sliceFor(number, perPage))).initial.data

  it('shows the newest posts first, a page at a time, and counts them all', async () => {
    const first = await page(1)
    expect(first.total).toBe(30)
    expect(first.posts.map((post) => post.slug)).toEqual(
      Array.from({length: 12}, (_, i) => `post-${String(30 - i).padStart(2, '0')}`),
    )
  })

  it('continues where the previous page stopped, and ends with what is left', async () => {
    expect((await page(2)).posts[0].slug).toBe('post-18')
    expect((await page(3)).posts.map((post) => post.slug)).toEqual([
      'post-06',
      'post-05',
      'post-04',
      'post-03',
      'post-02',
      'post-01',
    ])
    expect((await page(4)).posts).toEqual([])
  })
})
