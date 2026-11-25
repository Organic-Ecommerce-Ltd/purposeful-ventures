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
  DECORATORS,
  LIST_TYPES,
  MEDIA_KINDS,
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
            {_key: 'l', _type: 'link', linkType: 'internal', href: '/somewhere', anchor: 'part'},
            {_key: 'e', _type: 'link', linkType: 'email', email: 'hello@example.com'},
          ],
          children: [span('a', ['l']), span('b', ['e'])],
        },
        '',
      ),
    ])
    expect(problems).toEqual([])
    expect(html).toContain('href="/somewhere#part"')
    expect(html).toContain('href="mailto:hello@example.com"')
  })

  it('each text style carries its type style, whatever heading level it renders as', () => {
    const {html} = render([block({style: 'h1'}, 'Big'), block({style: 'eyebrow'}, 'Small caps')])
    expect(html).toMatch(/<h2[^>]*class="type-h1/) // a section's text: Heading 1 is an <h2> that looks like a Heading 1
    expect(html).toContain('class="type-eyebrow"')
  })

  it('each component between paragraphs', () => {
    const image = {
      _type: 'imageWithAlt',
      alt: 'Alt text',
      asset: {_id: 'image-abc-1200x800-jpg', metadata: {lqip: null, dimensions: {width: 1200, height: 800}}},
    }
    const media = {_type: 'media', _key: 'me', kind: 'image', image, caption: 'A caption'}
    const video = {
      _type: 'media',
      _key: 'vi',
      kind: 'embed',
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      title: 'A video',
    }
    const quote = {_type: 'quote', _key: 'qu', quote: 'Quoted', name: 'Someone', role: 'Role', organisation: 'Org'}
    const stat = {_type: 'stat', _key: 'st', number: '120+', label: 'Schools', source: 'Report, 2026'}
    const buttons = {
      _type: 'buttonGroup',
      _key: 'bu',
      buttons: [
        {_key: 'b1', label: 'Press me', style: 'primary', link: {linkType: 'url', href: '/go'}},
        {
          _key: 'b2',
          label: 'Or me',
          style: 'secondary',
          link: {linkType: 'url', href: 'https://example.com', newTab: true},
        },
      ],
    }
    const embed = {
      _type: 'embedSource',
      _key: 'em',
      provider: 'teamtailor',
      url: 'https://jobs.teamtailor.com/x',
      title: 'Jobs',
    }
    const cards = {
      _type: 'cards',
      _key: 'ca',
      columns: '4',
      items: [
        {_key: 'c1', title: 'Own title', text: 'Own text', link: {linkType: 'url', href: '/a'}},
        {_key: 'c2', link: {linkType: 'internal', href: '/b'}, target: {title: 'Linked page', summary: 'Its summary'}},
      ],
    }

    const {html, problems} = render([media, video, quote, stat, buttons, embed, cards])
    expect(problems).toEqual([])
    for (const expected of [
      'Alt text',
      'A caption',
      'Play video: A video',
      'Quoted',
      'Someone, Role, Org',
      '120+',
      'Report, 2026',
      'data-button="primary"',
      'data-button="secondary"',
      'target="_blank"',
      'src="https://jobs.teamtailor.com/x"',
      'Own title',
      'Linked page',
      'Its summary',
      'lg:grid-cols-4',
    ]) {
      expect(html).toContain(expected)
    }
  })

  it('only knows the vocabulary: a value it was never offered renders the default look', () => {
    expect(pickOption(MEDIA_KINDS, 'hologram', 'image')).toBe('image')
    expect(findOption(BUTTON_STYLES, 'outline')).toBeUndefined()
    const {html} = render([
      block({style: 'blockquote'}, 'old quote'),
      {
        _type: 'buttonGroup',
        _key: 'b',
        buttons: [{_key: 'x', label: 'Old', style: 'outline', link: {linkType: 'url', href: '/x'}}],
      },
      {_type: 'cards', _key: 'c', columns: '7', items: [{_key: 'i', title: 'T'}]},
    ])
    expect(html).toContain('old quote')
    expect(html).toContain('data-button="primary"')
    expect(html).not.toContain('data-button="outline"')
    expect(html).toContain('lg:grid-cols-3')
  })

  it('never lets an embed frame a page outside the allowed origins', () => {
    const {html} = render([
      {
        _type: 'embedSource',
        _key: 'e',
        provider: 'other',
        url: 'https://evil.example/x',
        title: 'Elsewhere',
        fallbackLink: {label: 'Open it', link: {linkType: 'url', href: 'https://evil.example/x'}},
      },
    ])
    expect(html).not.toContain('<iframe')
    expect(html).toContain('Open it')
  })
})

describe('the stylesheet', () => {
  it('has every type style the renderer uses', () => {
    for (const style of ['display', 'h1', 'h2', 'h3', 'h4', 'lead', 'small', 'eyebrow']) {
      expect(css, style).toContain(`@utility type-${style} {`)
    }
  })

  it('adds nothing Tailwind already has: no hand-written component classes', () => {
    expect(css).not.toMatch(/^\s*\.(?!prose)[a-z][\w-]* \{/m)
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
