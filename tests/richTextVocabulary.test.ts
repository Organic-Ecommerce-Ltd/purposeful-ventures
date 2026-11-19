import {readFileSync} from 'node:fs'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {PageBuilder} from '../app/components/PageBuilder'
import {RichText} from '../app/components/RichText'
import {createContentLoader} from '../app/lib/sanity/content'
import {PAGE_QUERY, POST_QUERY} from '../app/lib/sanity/queries'
import {parsePagePath} from '../sanity/pagePaths'
import {
  ANNOTATIONS,
  BLOCK_TYPES,
  BUTTON_STYLES,
  CALLOUT_TONES,
  DECORATORS,
  DIVIDER_STYLES,
  LINK_STYLES,
  LIST_TYPES,
  MARKER_COLORS,
  TEXT_COLORS,
  TEXT_STYLES,
  VIDEO_ASPECTS,
  findOption,
  pickOption,
} from '../sanity/richTextOptions'
import {richText} from '../sanity/schemaTypes/richText'
import {memorySource} from './support/memorySource'
import {seed, seededPagePaths} from './support/seed'

const values = (options: readonly {value: string}[]) => options.map((option) => option.value)
const css = readFileSync('app/app.css', 'utf8')

type BlockMember = {
  styles: Array<{value: string}>
  lists: Array<{value: string}>
  marks: {decorators: Array<{value: string}>; annotations: Array<{name: string}>}
}
const members = richText.of as Array<{type: string} & Partial<BlockMember>>
const textBlockSchema = members.find((member) => member.type === 'block') as unknown as BlockMember

describe('the Studio offers exactly the vocabulary', () => {
  it('styles, lists and marks', () => {
    expect(textBlockSchema.styles.map((s) => s.value)).toEqual(values(TEXT_STYLES))
    expect(textBlockSchema.lists.map((s) => s.value)).toEqual(values(LIST_TYPES))
    expect(textBlockSchema.marks.decorators.map((s) => s.value)).toEqual(values(DECORATORS))
  })

  it('annotations and the blocks between paragraphs', () => {
    expect(textBlockSchema.marks.annotations.map((a) => a.name)).toEqual([...ANNOTATIONS])
    expect(members.filter((member) => member.type !== 'block').map((member) => member.type)).toEqual([...BLOCK_TYPES])
  })
})

/** Renders rich text, and reports anything the renderer didn't know how to render. */
function render(value: unknown[]) {
  const problems: unknown[][] = []
  const spies = (['warn', 'error'] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation((...args) => void problems.push(args)),
  )
  try {
    const html = renderToStaticMarkup(
      createElement(MemoryRouter, null, createElement(RichText, {value: value as never})),
    )
    return {html, problems}
  } finally {
    spies.forEach((spy) => spy.mockRestore())
  }
}

const span = (text: string, marks: string[] = []) => ({_type: 'span', _key: `s-${text}`, text, marks})
const block = (extra: Record<string, unknown>, text = 'Some words', marks: string[] = []) => ({
  _type: 'block',
  _key: `b-${JSON.stringify(extra)}`,
  style: 'normal',
  markDefs: [],
  children: [span(text, marks)],
  ...extra,
})

describe('the renderer renders everything the vocabulary offers', () => {
  it.each(values(TEXT_STYLES))('the %s style', (style) => {
    const {html, problems} = render([block({style})])
    expect(problems).toEqual([])
    expect(html).toContain('Some words')
  })

  it.each(values(LIST_TYPES))('the %s list', (listItem) => {
    const {html, problems} = render([block({listItem, level: 1}, 'one'), block({listItem, level: 1}, 'two')])
    expect(problems).toEqual([])
    expect(html).toContain('one')
    expect(html).toMatch(listItem === 'number' ? /<ol/ : /<ul/)
  })

  it.each(values(DECORATORS))('the %s mark', (decorator) => {
    const {html, problems} = render([block({}, 'marked', [decorator])])
    expect(problems).toEqual([])
    expect(html).toContain('marked')
    expect(html).not.toMatch(/<p[^>]*>marked/) // it is wrapped in something
  })

  it('each annotation', () => {
    const {html, problems} = render([
      block(
        {
          markDefs: [
            {_key: 'l', _type: 'link', linkType: 'internal', href: '/somewhere', anchor: 'part', style: 'underline'},
            {_key: 'e', _type: 'link', linkType: 'email', email: 'hello@example.com', style: 'bold'},
            {_key: 'c', _type: 'color', text: 'blue', background: 'accent'},
          ],
          children: [span('a', ['l']), span('b', ['e']), span('c', ['c'])],
        },
        '',
      ),
    ])
    expect(problems).toEqual([])
    expect(html).toContain('href="/somewhere#part"')
    expect(html).toContain('href="mailto:hello@example.com"')
    expect(html).toContain('rt-link-bold')
    expect(html).toContain('rt-text-blue')
  })

  it('each block between paragraphs', () => {
    const image = {
      _type: 'imageWithAlt',
      _key: 'img',
      alt: 'Alt text',
      asset: {_id: 'image-abc-1200x800-jpg', metadata: {lqip: null, dimensions: {width: 1200, height: 800}}},
    }
    const callout = {_type: 'callout', _key: 'co', tone: 'tip', title: 'Heads up', body: [block({}, 'inside')]}
    const buttons = {
      _type: 'buttonGroup',
      _key: 'bu',
      buttons: [
        {_key: 'b1', label: 'Press me', style: 'secondary', link: {linkType: 'url', href: '/go'}},
        {
          _key: 'b2',
          label: 'Or me',
          style: 'outline',
          link: {linkType: 'url', href: 'https://example.com', newTab: true},
        },
      ],
    }
    const video = {
      _type: 'video',
      _key: 'vi',
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      title: 'A video',
      aspect: '4:3',
    }
    const pullQuote = {_type: 'pullQuote', _key: 'pq', quote: 'Quoted', attribution: 'Someone'}
    const divider = {_type: 'divider', _key: 'di', style: 'dots'}

    const {html, problems} = render([image, callout, buttons, video, pullQuote, divider])
    expect(problems).toEqual([])
    expect(html).not.toContain('<iframe')
    // Videos start as a poster linking to the video: no player is loaded until someone presses play.
    for (const expected of [
      'Alt text',
      'Heads up',
      'inside',
      'Press me',
      'Or me',
      'target="_blank"',
      'youtube.com/watch?v=dQw4w9WgXcQ',
      'Play video: A video',
      'Quoted',
      'rt-divider',
    ]) {
      expect(html).toContain(expected)
    }
  })

  it('only knows the vocabulary: a value it was never offered renders the default look', () => {
    expect(pickOption(CALLOUT_TONES, 'sparkly', 'info')).toBe('info')
    expect(findOption(TEXT_COLORS, 'neon')).toBeUndefined()
    const {html} = render([block({}, 'x', ['c']), {_type: 'callout', _key: 'c', tone: 'sparkly', body: [block({})]}])
    expect(html).toContain('data-callout="info"')
    expect(html).not.toContain('sparkly')
  })
})

describe('the stylesheet styles everything the renderer can emit', () => {
  const everything = () => {
    const withColours = [...TEXT_COLORS, ...MARKER_COLORS].map(({value}, i) => ({
      markDef: {
        _key: `k${i}`,
        _type: 'color',
        text: values(TEXT_COLORS).includes(value) ? value : undefined,
        background: values(MARKER_COLORS).includes(value) ? value : undefined,
      },
      i,
    }))
    const colour = block(
      {
        markDefs: withColours.map((c) => c.markDef),
        children: withColours.map((c) => span(`c${c.i}`, [c.markDef._key])),
      },
      '',
    )
    const links = block(
      {
        markDefs: values(LINK_STYLES).map((style, i) => ({
          _key: `link${i}`,
          _type: 'link',
          linkType: 'url',
          href: '/x',
          style,
        })),
        children: values(LINK_STYLES).map((_, i) => span(`l${i}`, [`link${i}`])),
      },
      '',
    )
    const marks = block({}, 'm', values(DECORATORS))
    const lists = values(LIST_TYPES).map((listItem) => block({listItem, level: 1}))
    const blocks = [
      {
        _type: 'buttonGroup',
        _key: 'buttons',
        buttons: values(BUTTON_STYLES).map((style) => ({
          _key: `b-${style}`,
          label: 'x',
          style,
          link: {linkType: 'url', href: '/x'},
        })),
      },
      ...values(CALLOUT_TONES).map((tone) => ({_type: 'callout', _key: `c-${tone}`, tone, body: [block({})]})),
      ...values(DIVIDER_STYLES).map((style) => ({_type: 'divider', _key: `d-${style}`, style})),
    ]
    return render([colour, links, marks, ...lists, ...blocks]).html
  }

  it('has a rule for every rt-* class', () => {
    const html = everything()
    const classes = [...new Set(html.match(/\brt-[a-z-]+/g))]
    expect(classes.length).toBeGreaterThan(15)
    const missing = classes.filter((name) => !new RegExp(`\\.${name}(?![\\w-])`).test(css))
    expect(missing).toEqual([])
  })

  it('has a rule for every callout tone, divider style and the checklist', () => {
    for (const tone of values(CALLOUT_TONES)) expect(css, tone).toContain(`.rt-callout[data-callout='${tone}']`)
    for (const style of values(DIVIDER_STYLES)) expect(css, style).toContain(`.rt-divider[data-style='${style}']`)
    expect(css).toContain("ul[data-list='check']")
  })

  it('has a look for every colour on light and dark', () => {
    for (const color of values(TEXT_COLORS)) expect(css, color).toContain(`.rt-text-${color}`)
    for (const color of values(MARKER_COLORS)) expect(css, color).toContain(`.rt-bg-${color}`)
  })

  it('has every video shape as a Tailwind class', () => {
    const source = readFileSync('app/components/VideoEmbed.tsx', 'utf8')
    for (const aspect of values(VIDEO_ASPECTS)) expect(source).toContain(`'${aspect}':`)
  })
})

describe('the seeded content', () => {
  const richArrays = seed.flatMap((doc) => [
    ...(doc.body ? [doc.body as unknown[]] : []),
    ...((doc.pageBuilder as Array<{content?: unknown[]}> | undefined)?.map((b) => b.content ?? []) ?? []),
    ...((doc.block as Array<{content?: unknown[]}> | undefined)?.map((b) => b.content ?? []) ?? []),
  ])

  it('uses only what the Studio offers', () => {
    const nodes = richArrays.flat() as Array<Record<string, unknown>>
    const blocks = nodes.filter((node) => node._type === 'block')
    expect(blocks.length).toBeGreaterThan(50)

    const types = new Set(nodes.map((node) => node._type as string))
    for (const type of types) expect(['block', ...BLOCK_TYPES], type).toContain(type)

    for (const b of blocks) {
      expect(values(TEXT_STYLES)).toContain(b.style)
      if (b.listItem) expect(values(LIST_TYPES)).toContain(b.listItem)
      for (const def of (b.markDefs as Array<Record<string, string>>) ?? [])
        expect([...ANNOTATIONS]).toContain(def._type)
    }
  })

  it('renders without a single warning, on every page and post', async () => {
    const content = createContentLoader(memorySource(seed))
    const visitor = {enabled: false, perspective: 'published'} as const
    const problems: unknown[][] = []
    const spies = (['warn', 'error'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation((...args) => void problems.push(args)),
    )
    let rendered = 0

    try {
      for (const {id, path} of seededPagePaths()) {
        const route = parsePagePath(path === '/' ? '' : path)
        if (route.kind !== 'page') continue
        const {initial} = await content.load(visitor, PAGE_QUERY, route.params)
        const page = initial.data!
        const html = renderToStaticMarkup(
          createElement(
            MemoryRouter,
            null,
            createElement(PageBuilder, {blocks: page.pageBuilder, documentId: page._id, documentType: 'page'}),
          ),
        )
        expect(html.length, id).toBeGreaterThan(100)
        rendered++
      }
      for (const doc of seed.filter((doc) => doc._type === 'post')) {
        const {initial} = await content.load(visitor, POST_QUERY, {slug: (doc.slug as {current: string}).current})
        renderToStaticMarkup(
          createElement(MemoryRouter, null, createElement(RichText, {value: initial.data!.body as never})),
        )
        rendered++
      }
    } finally {
      spies.forEach((spy) => spy.mockRestore())
    }

    expect(rendered).toBe(seed.filter((doc) => doc._type === 'page' || doc._type === 'post').length)
    expect(problems).toEqual([])
  })
})
