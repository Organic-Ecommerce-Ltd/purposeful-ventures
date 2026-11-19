import {describe, expect, it} from 'vitest'
import {createContentLoader} from '../app/lib/sanity/content'
import {SITEMAP_QUERY} from '../app/lib/sanity/queries'
import {sitemapEntries} from '../app/lib/sitemap'
import {memorySource, type Document} from './support/memorySource'

const page = (slug: string, fields: Record<string, unknown> = {}): Document => ({
  _id: `page-${slug}`,
  _type: 'page',
  _updatedAt: '2026-01-01T00:00:00Z',
  title: slug,
  slug: {_type: 'slug', current: slug},
  ...fields,
})
const post = (slug: string, fields: Record<string, unknown> = {}): Document => ({
  ...page(slug, fields),
  _id: `post-${slug}`,
  _type: 'post',
})
const hidden = {seo: {_type: 'seo', noIndex: true}}

const entriesOf = async (dataset: Document[]) =>
  sitemapEntries(await createContentLoader(memorySource(dataset)).loadPublished(SITEMAP_QUERY))
const pathsOf = async (dataset: Document[]) => (await entriesOf(dataset)).map((entry) => entry.path)

describe('the sitemap’s entries', () => {
  it('lists every page and post, and the blog, in path order', async () => {
    expect(await pathsOf([page('home'), page('about'), post('hello')])).toEqual(['/', '/about', '/blog', '/blog/hello'])
  })

  it('leaves out a page or post hidden from search engines', async () => {
    const paths = await pathsOf([
      page('home'),
      page('proposal-for-a-funder', hidden),
      page('about', {seo: {_type: 'seo', noIndex: false}}),
      post('hello'),
      post('quiet', hidden),
    ])
    expect(paths).toEqual(['/', '/about', '/blog', '/blog/hello'])
  })

  it('still lists the pages under a hidden page', async () => {
    const paths = await pathsOf([
      page('proposals', hidden),
      page('for-a-funder', {parent: {_type: 'reference', _ref: 'page-proposals'}}),
    ])
    expect(paths).toContain('/proposals/for-a-funder')
    expect(paths).not.toContain('/proposals')
  })

  it('leaves the blog out when its page is hidden, but not its posts', async () => {
    expect(await pathsOf([page('blog', hidden), post('hello')])).toEqual(['/blog/hello'])
  })

  it('dates the blog by its newest post when that is newer than its page', async () => {
    const dated = async (dataset: Document[]) =>
      (await entriesOf(dataset)).find((e) => e.path === '/blog')?.lastModified
    const newer = post('hello', {_updatedAt: '2026-03-01T00:00:00Z'})
    expect(await dated([newer])).toBe('2026-03-01T00:00:00Z')
    expect(await dated([page('blog'), newer])).toBe('2026-03-01T00:00:00Z')
    expect(await dated([page('blog', {_updatedAt: '2026-06-01T00:00:00Z'}), newer])).toBe('2026-06-01T00:00:00Z')
  })
})
