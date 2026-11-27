import {stegaClean} from '@sanity/client/stega'
import {describe, expect, it, vi} from 'vitest'
import {createContentLoader} from '../app/lib/sanity/content'
import {SEARCH_QUERY} from '../app/lib/sanity/queries'
import {BLOCK_TEXT, toSearchRecords} from '../app/lib/search/records'
import {blockTypes} from '../sanity/schemaTypes/blocks'
import {memorySource, type Document} from './support/memorySource'
import {seed, seededPagePaths} from './support/seed'

// ---------------------------------------------------------------------------------------------
// Content, shaped the way the Studio stores it
// ---------------------------------------------------------------------------------------------

const span = (key: string, text: string) => ({_type: 'span', _key: `${key}-s`, text, marks: []})
const block = (key: string, text: string, style = 'normal') => ({
  _type: 'block',
  _key: key,
  style,
  markDefs: [],
  children: [span(key, text)],
})
const textBlock = (key: string, content: unknown[]) => ({_type: 'textBlock', _key: key, content})
const placed = (key: string, globalBlockId: string) => ({_type: 'reference', _key: key, _ref: globalBlockId})
const page = (slug: string, fields: Record<string, unknown> = {}): Document => ({
  _id: `page-${slug}`,
  _type: 'page',
  title: slug,
  slug: {_type: 'slug', current: slug},
  ...fields,
})

async function recordsOf(dataset: Document[]) {
  return toSearchRecords(await createContentLoader(memorySource(dataset)).loadPublished(SEARCH_QUERY))
}
const recordFor = async (dataset: Document[], id: string) => {
  const record = (await recordsOf(dataset)).find((r) => r.id === id)
  if (!record) throw new Error(`no record for ${id}`)
  return record
}

describe('search records', () => {
  it('leaves out a page or post hidden from search engines and site search', async () => {
    const records = await recordsOf([
      page('about'),
      page('shown', {seo: {_type: 'seo', noIndex: false}}),
      page('proposal', {seo: {_type: 'seo', noIndex: true}}),
      {...page('quiet', {seo: {_type: 'seo', noIndex: true}}), _id: 'post-quiet', _type: 'post'},
    ])
    expect(records.map((r) => r.id)).toEqual(['page-about', 'page-shown'])
  })

  it('flattens a page builder into headings and body', async () => {
    const record = await recordFor(
      [
        page('model', {
          pageBuilder: [textBlock('t', [block('h', 'Our model', 'h2'), block('p', 'We incubate ideas')])],
        }),
      ],
      'page-model',
    )
    expect(record.headings).toContain('Our model')
    expect(record.body).toContain('We incubate ideas')
    expect(record.body).not.toContain('Our model')
  })

  it('includes the text of global blocks placed on the page', async () => {
    const dataset = [
      {
        _id: 'global-values',
        _type: 'globalBlock',
        title: 'Values',
        block: [textBlock('v', [block('p', 'Five value adds')])],
      },
      page('about', {pageBuilder: [textBlock('a', [block('p', 'About us')]), placed('g', 'global-values')]}),
    ]
    const records = await recordsOf(dataset)
    expect(records.find((r) => r.id === 'page-about')?.body).toContain('Five value adds')
    expect(records.map((r) => r.type)).not.toContain('globalBlock')
  })

  it('keeps the text of quotes, stats and card grids', async () => {
    const record = await recordFor(
      [
        page('notes', {
          pageBuilder: [
            textBlock('t', [
              {_type: 'stat', _key: 's', number: '120+', label: 'Stat words', source: 'Note'},
              {_type: 'cards', _key: 'c', items: [{_key: 'i', title: 'Card title', text: 'Callout words'}]},
              {_type: 'quote', _key: 'q', quote: 'Quoted words', name: 'Harriet', role: 'CEO'},
            ]),
          ],
        }),
      ],
      'page-notes',
    )
    const text = `${record.headings}\n${record.body}`
    for (const words of ['Note', 'Stat words', 'Card title', 'Callout words', 'Quoted words', 'Harriet', 'CEO'])
      expect(text).toContain(words)
  })

  it('gives the home page the address /', async () => {
    expect((await recordFor([page('home')], 'page-home')).href).toBe('/')
  })

  it('turns posts into records with their excerpt as summary', async () => {
    const record = await recordFor(
      [
        {
          _id: 'post-hello',
          _type: 'post',
          title: 'Hello',
          slug: {_type: 'slug', current: 'hello'},
          excerpt: 'A short excerpt',
          body: [block('b', 'Post body words')],
        },
      ],
      'post-hello',
    )
    expect(record).toMatchObject({type: 'post', href: '/blog/hello', summary: 'A short excerpt'})
    expect(record.body).toContain('Post body words')
  })

  it('prefers the SEO description as summary', async () => {
    const record = await recordFor([page('seo', {seo: {_type: 'seo', description: 'From SEO'}})], 'page-seo')
    expect(record.summary).toBe('From SEO')
  })

  it('indexes both the excerpt and the SEO description', async () => {
    const record = await recordFor(
      [
        {
          _id: 'post-both',
          _type: 'post',
          title: 'Both',
          slug: {_type: 'slug', current: 'both'},
          excerpt: 'Visible excerpt words',
          seo: {_type: 'seo', description: 'Meta description words'},
        },
      ],
      'post-both',
    )
    expect(record.summary).toContain('Visible excerpt words')
    expect(record.summary).toContain('Meta description words')
  })

  it('counts headings in global blocks as body text', async () => {
    const dataset = [
      {
        _id: 'global-contact',
        _type: 'globalBlock',
        title: 'Contact',
        block: [textBlock('c', [block('h', 'Get in touch', 'h2'), block('p', 'Write to us')])],
      },
      page('about', {pageBuilder: [textBlock('a', [block('ah', 'About us', 'h2')]), placed('g', 'global-contact')]}),
    ]
    const record = await recordFor(dataset, 'page-about')
    expect(record.headings).toContain('About us')
    expect(record.headings).not.toContain('Get in touch')
    expect(record.body).toContain('Get in touch')
  })

  it('never includes drafts', async () => {
    const records = await recordsOf([
      page('x', {pageBuilder: [textBlock('t', [block('p', 'Published words')])]}),
      {...page('x', {pageBuilder: [textBlock('t', [block('p', 'Secret draft')])]}), _id: 'drafts.page-x'},
    ])
    expect(JSON.stringify(records)).not.toContain('Secret draft')
    expect(records).toHaveLength(1)
  })

  it('survives a missing global block and an empty page', async () => {
    const records = await recordsOf([
      page('broken', {title: 'Broken page', pageBuilder: [placed('g', 'missing-id')]}),
      page('empty', {title: 'Empty page'}),
    ])
    expect(records.map((r) => r.title).sort()).toEqual(['Broken page', 'Empty page'])
  })

  it('has text for every block type', () => {
    expect(Object.keys(BLOCK_TEXT).sort()).toEqual(blockTypes.map((type) => type.name).sort())
  })

  it('turns the whole seed into records', async () => {
    const records = await recordsOf(seed)
    const pagePaths = seededPagePaths().map(({path}) => path)
    const posts = seed.filter((doc) => doc._type === 'post' && !doc._id.startsWith('drafts.'))
    expect(
      records
        .filter((r) => r.type === 'page')
        .map((r) => r.href)
        .sort(),
    ).toEqual([...pagePaths].sort())
    expect(records.filter((r) => r.type === 'post')).toHaveLength(posts.length)
    for (const record of records) {
      for (const value of Object.values(record)) expect(stegaClean(value)).toBe(value)
    }
  })
})

describe('search records: everything visible, in page order, whatever the data', () => {
  it('indexes image captions, button labels and a post’s main image caption, but not alt text', async () => {
    const records = await recordsOf([
      page('gallery', {
        pageBuilder: [
          textBlock('t', [
            {
              _type: 'media',
              _key: 'i',
              kind: 'image',
              image: {
                _type: 'responsiveImage',
                desktopImage: {_type: 'image', alt: 'Hidden alt words'},
                caption: 'Pupils at Northgate',
              },
            },
            {_type: 'buttonGroup', _key: 'b', buttons: [{_type: 'button', _key: 'b1', label: 'Read the report'}]},
          ]),
        ],
      }),
      {
        _id: 'post-pic',
        _type: 'post',
        title: 'Pic',
        slug: {_type: 'slug', current: 'pic'},
        mainImage: {
          _type: 'responsiveImage',
          desktopImage: {_type: 'image', alt: 'Hero alt words'},
          caption: 'Opening day in Leeds',
        },
        body: [block('b', 'Post body')],
      },
    ])
    const gallery = records.find((r) => r.id === 'page-gallery')
    expect(gallery?.body).toContain('Pupils at Northgate')
    expect(gallery?.body).toContain('Read the report')
    expect(JSON.stringify(gallery)).not.toContain('Hidden alt words')
    const post = records.find((r) => r.id === 'post-pic')
    expect(post?.body).toContain('Opening day in Leeds')
    expect(JSON.stringify(post)).not.toContain('Hero alt words')
  })

  it('keeps a page’s text in page order, with global blocks where they are placed', async () => {
    const dataset = [
      {
        _id: 'global-banner',
        _type: 'globalBlock',
        title: 'Banner',
        block: [textBlock('g', [block('gp', 'Banner words')])],
      },
      page('ordered', {
        pageBuilder: [
          textBlock('a', [block('ah', 'First heading', 'h2'), block('ap', 'First paragraph')]),
          placed('g', 'global-banner'),
          textBlock('b', [block('bp', 'Last paragraph')]),
        ],
      }),
    ]
    const record = await recordFor(dataset, 'page-ordered')
    expect(record.passage).toBe('First heading. First paragraph. Banner words. Last paragraph.')
  })

  it('doesn’t add a full stop where a line already ends a sentence', async () => {
    const record = await recordFor(
      [page('q', {pageBuilder: [textBlock('t', [block('h', 'Why now?', 'h2'), block('p', 'Because: it matters.')])]})],
      'page-q',
    )
    expect(record.passage).toBe('Why now? Because: it matters.')
  })

  it('shows the summary once when the SEO description repeats the excerpt', async () => {
    const record = await recordFor(
      [
        {
          _id: 'post-same',
          _type: 'post',
          title: 'Same',
          slug: {_type: 'slug', current: 'same'},
          excerpt: 'One sentence.',
          seo: {_type: 'seo', description: 'One sentence.'},
        },
      ],
      'post-same',
    )
    expect(record.summary).toBe('One sentence.')
  })

  it('reads malformed content without throwing', () => {
    const records = toSearchRecords([
      {
        _id: 'page-odd',
        _type: 'page',
        title: 42,
        href: '/odd',
        blocks: [
          {_type: 'textBlock', content: 'not an array'},
          null,
          {
            _type: 'textBlock',
            content: [
              {_type: 'callout', title: 7, body: 'nope'},
              {_type: 'block', children: [null, {text: 5}, {text: 'Kept words'}]},
              'stray string',
            ],
          },
        ],
      },
    ] as never)
    expect(records).toHaveLength(1)
    expect(records[0]).toMatchObject({title: 'Untitled', href: '/odd'})
    expect(records[0].body).toContain('Kept words')
  })

  it('leaves out only a document it can’t read, and says which', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const hostile = {
      _id: 'page-bad',
      _type: 'page',
      title: 'Bad',
      href: '/bad',
      get blocks(): unknown {
        throw new Error('boom')
      },
    }
    const good = {_id: 'page-good', _type: 'page', title: 'Good', href: '/good', blocks: []}
    const records = toSearchRecords([hostile, good] as never)
    expect(records.map((r) => r.id)).toEqual(['page-good'])
    expect(logged).toHaveBeenCalledTimes(1)
    expect(String(logged.mock.calls[0][0])).toContain('page-bad')
    logged.mockRestore()
  })

  it('never includes release versions', async () => {
    const records = await recordsOf([
      page('x', {pageBuilder: [textBlock('t', [block('p', 'Published words')])]}),
      {...page('x', {pageBuilder: [textBlock('t', [block('p', 'Release words')])]}), _id: 'versions.r1.page-x'},
    ])
    expect(records).toHaveLength(1)
    expect(JSON.stringify(records)).not.toContain('Release words')
  })
})
