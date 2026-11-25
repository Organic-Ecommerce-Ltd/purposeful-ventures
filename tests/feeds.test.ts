import {describe, expect, it} from 'vitest'
import {featuredStories, feedItems, fileLabel, logoWall, peopleIn, readTime, type FeedItem} from '../app/lib/feeds'
import {createContentLoader} from '../app/lib/sanity/content'
import {PAGE_QUERY} from '../app/lib/sanity/queries'
import {memorySource} from './support/memorySource'

const item = (id: string, extra: Partial<FeedItem> = {}): FeedItem => ({
  _id: id,
  _type: 'caseStudy',
  title: id,
  ...extra,
})

describe('a content feed', () => {
  const maths = item('maths', {date: '2026-03-01', tagRefs: ['tag-maths']})
  const music = item('music', {date: '2026-05-01', tagRefs: ['tag-music']})
  const both = item('both', {date: '2026-01-01', tagRefs: ['tag-maths', 'tag-music']})

  it('shows what shares the page’s tags, newest first', () => {
    expect(feedItems({candidates: [maths, music, both], pageTags: ['tag-maths']}).map((i) => i._id)).toEqual([
      'maths',
      'both',
    ])
  })

  it('prefers its own tags to the page’s', () => {
    expect(
      feedItems({candidates: [maths, music], pageTags: ['tag-maths'], filters: ['tag-music']}).map((i) => i._id),
    ).toEqual(['music'])
  })

  it('shows the newest of its type on a page with no tags', () => {
    expect(feedItems({candidates: [maths, music, both], limit: 2}).map((i) => i._id)).toEqual(['music', 'maths'])
  })

  it('sorts oldest first or A to Z when asked, and falls back to newest for anything else', () => {
    expect(feedItems({candidates: [maths, music, both], sort: 'oldest'}).map((i) => i._id)).toEqual([
      'both',
      'maths',
      'music',
    ])
    expect(feedItems({candidates: [music, maths, both], sort: 'title'}).map((i) => i._id)).toEqual([
      'both',
      'maths',
      'music',
    ])
    expect(feedItems({candidates: [maths, music], sort: 'sideways'}).map((i) => i._id)).toEqual(['music', 'maths'])
  })

  it('keeps chosen items in their order, skipping any that no longer resolve', () => {
    expect(feedItems({source: 'chosen', chosen: [both, null, maths]}).map((i) => i._id)).toEqual(['both', 'maths'])
  })

  it('never names an organisation that isn’t listed', () => {
    const listed = item('listed', {_type: 'organisation', visibility: 'listed'})
    const anonymised = item('anon', {_type: 'organisation', visibility: 'anonymised'})
    expect(feedItems({candidates: [listed, anonymised]}).map((i) => i._id)).toEqual(['listed'])
    expect(feedItems({source: 'chosen', chosen: [anonymised, listed]}).map((i) => i._id)).toEqual(['listed'])
  })
})

describe('featured stories', () => {
  const portfolio = (id: string) => [{_id: id, title: id, group: 'portfolio'}]
  it('picks the newest from each portfolio automatically', () => {
    const stories = [
      item('a1', {tags: portfolio('a')}),
      item('a2', {tags: portfolio('a')}),
      item('b1', {tags: portfolio('b')}),
      item('none'),
    ]
    const {featured, more} = featuredStories({candidates: stories})
    expect(featured?._id).toBe('a1')
    expect(more.map((i) => i._id)).toEqual(['b1', 'a2', 'none'])
  })

  it('uses the chosen ones, and the first of the others when no featured story is chosen', () => {
    expect(
      featuredStories({source: 'chosen', featured: item('f'), more: [item('x'), null]}).more.map((i) => i._id),
    ).toEqual(['x'])
    expect(featuredStories({source: 'chosen', featured: null, more: [item('x'), item('y')]}).featured?._id).toBe('x')
  })
})

describe('a logo wall', () => {
  const org = (id: string, visibility: string, extra: Partial<FeedItem> = {}) =>
    item(id, {_type: 'organisation', visibility, organisationType: 'funder', ...extra})

  it('names listed organisations, counts anonymised ones, and leaves hidden ones out', () => {
    const {logos, anonymous} = logoWall({
      candidates: [org('a', 'listed'), org('b', 'anonymised'), org('c', 'hidden'), org('d', 'anonymised')],
    })
    expect(logos.map((i) => i._id)).toEqual(['a'])
    expect(anonymous).toBe(2)
  })

  it('filters by type and tags automatically', () => {
    const {logos} = logoWall({
      organisationType: 'funder',
      pageTags: ['tag-x'],
      candidates: [
        org('a', 'listed', {tagRefs: ['tag-x']}),
        org('b', 'listed'),
        org('c', 'listed', {organisationType: 'partner', tagRefs: ['tag-x']}),
      ],
    })
    expect(logos.map((i) => i._id)).toEqual(['a'])
  })
})

describe('a people grid', () => {
  const people = [
    {_id: 'a', title: 'A', groups: ['management']},
    {_id: 'b', title: 'B', groups: ['ceos'], tagRefs: ['tag-maths']},
    null,
  ]
  it('shows its teams, or everyone, and its portfolio', () => {
    expect(peopleIn(people, {}).map((p) => p._id)).toEqual(['a', 'b'])
    expect(peopleIn(people, {groups: ['ceos']}).map((p) => p._id)).toEqual(['b'])
    expect(peopleIn(people, {portfolio: 'tag-maths'}).map((p) => p._id)).toEqual(['b'])
  })
})

describe('labels', () => {
  it('reading time and file details', () => {
    expect(readTime(0)).toBeNull()
    expect(readTime(200)).toBe(1)
    expect(readTime(4300)).toBe(4)
    expect(fileLabel({url: 'x', extension: 'pdf', size: 2_400_000})).toBe('PDF, 2.4 MB')
    expect(fileLabel({url: 'x', extension: 'pdf', size: 52_000})).toBe('PDF, 52 KB')
  })
})

describe('the content feed query', () => {
  const tag = (id: string) => ({_id: id, _type: 'tag', title: id, group: 'portfolio'})
  const caseStudy = (id: string, tags: string[], date: string) => ({
    _id: id,
    _type: 'caseStudy',
    title: id,
    date,
    slug: {current: id},
    tags: tags.map((ref) => ({_type: 'reference', _ref: ref, _key: ref})),
  })
  const page = {
    _id: 'page-maths',
    _type: 'page',
    title: 'Maths',
    slug: {current: 'maths'},
    tags: [{_type: 'reference', _ref: 'tag-maths', _key: 't'}],
    pageBuilder: [{_type: 'contentFeed', _key: 'f', docType: 'caseStudy', source: 'auto', limit: 6}],
  }

  it('gives the feed its page’s tags and the candidates with theirs, so the page shows only its own', async () => {
    const docs = [
      tag('tag-maths'),
      tag('tag-music'),
      caseStudy('cs-maths', ['tag-maths'], '2026-02-01'),
      caseStudy('cs-music', ['tag-music'], '2026-03-01'),
      page,
    ]
    const content = createContentLoader(memorySource(docs as never))
    const {initial} = await content.load({enabled: false, perspective: 'published'}, PAGE_QUERY, {
      slug: 'maths',
      path: 'maths',
      ancestorSlugs: [],
      ancestorPaths: [],
    })
    const feed = initial.data!.pageBuilder![0] as unknown as Parameters<typeof feedItems>[0] & {candidates: FeedItem[]}
    expect(feed.pageTags).toEqual(['tag-maths'])
    expect(feed.candidates.map((i) => i?.href)).toEqual([
      '/our-work/case-studies/cs-music',
      '/our-work/case-studies/cs-maths',
    ])
    expect(feedItems(feed).map((i) => i._id)).toEqual(['cs-maths'])
  })
})
