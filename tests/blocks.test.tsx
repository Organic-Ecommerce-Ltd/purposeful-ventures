import {createElement, type ComponentType, type ReactElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router'
import {describe, expect, it} from 'vitest'
import {blockComponents} from '../app/components/blocks'
import {Section} from '../app/components/blocks/Section'
import type {PageBlock} from '../app/components/blocks/types'
import {blockTypes} from '../sanity/schemaTypes/blocks'

export const html = (element: ReactElement) => renderToStaticMarkup(createElement(MemoryRouter, null, element))

/** Renders a block through the registry, as the page builder does. */
export function renderBlock(block: Record<string, unknown>, index = 1, pageTitle = 'The page title') {
  const Component = blockComponents[block._type as PageBlock['_type']] as unknown as ComponentType<
    Record<string, unknown>
  >
  return html(createElement(Component, {block: {_key: 'k', ...block}, index, pageTitle, dataSanity: () => undefined}))
}

const p = (text: string, style = 'normal') => ({
  _type: 'block',
  _key: `b-${text}`,
  style,
  markDefs: [],
  children: [{_type: 'span', _key: `s-${text}`, text, marks: []}],
})
export const richText = (...blocks: Array<[string, string?]>) => blocks.map(([text, style]) => p(text, style))

describe('<Section>', () => {
  it('sets the tone, background, spacing and anchor from the settings', () => {
    const out = html(
      createElement(Section, {settings: {background: 'dark', spacing: 'compact', anchorId: 'governance'}}),
    )
    expect(out).toContain('data-tone="dark"')
    expect(out).toContain('id="governance"')
    expect(out).toContain('bg-foreground')
    expect(out).toContain('py-10')
  })

  it('falls back to the defaults for values it was never offered', () => {
    const out = html(
      createElement(Section, {settings: {background: 'neon', spacing: 'huge'}, defaultBackground: 'dark'}),
    )
    expect(out).toContain('data-tone="dark"')
    expect(out).toContain('py-16')
    expect(out).not.toContain('neon')
  })
})

describe('every block', () => {
  it('has a component', () => {
    for (const type of blockTypes) expect(blockComponents, type.name).toHaveProperty(type.name)
  })

  it.each(blockTypes.map((type) => type.name))('%s renders from nothing but its type, without throwing', (type) => {
    expect(() => renderBlock({_type: type})).not.toThrow()
  })
})

describe('rich text block', () => {
  it('holds the page’s h1 when it comes first, and an h2 after', () => {
    const block = {_type: 'textBlock', content: richText(['Title', 'h1'])}
    expect(renderBlock(block, 0)).toMatch(/<h1[^>]*>Title<\/h1>/)
    expect(renderBlock(block, 1)).toMatch(/<h2[^>]*>Title<\/h2>/)
  })

  it('is narrow (768px) unless asked to be wide', () => {
    expect(renderBlock({_type: 'textBlock', content: richText(['x'])})).toContain('max-w-3xl')
    expect(renderBlock({_type: 'textBlock', width: 'wide', content: richText(['x'])})).not.toContain('max-w-3xl')
  })
})

describe('hero', () => {
  it('shows the page title as the h1 when its text has no heading', () => {
    const out = renderBlock({_type: 'hero', content: richText(['What this page answers'])}, 0, 'About us')
    expect(out).toMatch(/<h1[^>]*>About us<\/h1>/)
  })

  it('uses its own heading when it has one, and shows media beside it when split', () => {
    const media = {
      kind: 'image',
      image: {alt: 'Alt', asset: {_id: 'image-a-1200x900-jpg', metadata: {dimensions: {width: 1200, height: 900}}}},
    }
    const out = renderBlock(
      {_type: 'hero', variant: 'split', media, content: richText(['Own title', 'h1'])},
      0,
      'About us',
    )
    expect(out).toMatch(/<h1[^>]*>Own title<\/h1>/)
    expect(out).not.toContain('About us')
    expect(out).toContain('md:grid-cols-2')
  })
})

describe('text and media', () => {
  const image = {
    alt: 'A classroom',
    asset: {_id: 'image-a-1200x900-jpg', metadata: {dimensions: {width: 1200, height: 900}}},
  }

  it('shows an image media with its alt text', () => {
    const out = renderBlock({_type: 'textMedia', media: {kind: 'image', image}, content: richText(['Words'])})
    expect(out).toMatch(/<img [^>]*alt="A classroom"/)
  })

  it('leaves out a media whose image isn’t chosen yet', () => {
    const out = renderBlock({
      _type: 'textMedia',
      media: {kind: 'image', image: {asset: null}},
      content: richText(['Words']),
    })
    expect(out).not.toContain('<img')
    expect(out).not.toContain('<figure')
  })

  it('leaves out media from before the responsive types, rather than failing', () => {
    for (const media of [
      {kind: 'loop', video: {url: 'https://cdn.sanity.io/files/p/d/x.mp4'}},
      {kind: 'embed', url: 'https://youtu.be/x', title: 'T'},
    ]) {
      const out = renderBlock({_type: 'textMedia', media, content: richText(['Words'])})
      expect(out).toContain('Words')
      expect(out).not.toContain('<video')
      expect(out).not.toContain('<iframe')
    }
  })

  it('puts the media first in reading order, and on the right from md when asked', () => {
    const out = renderBlock({_type: 'textMedia', mediaPosition: 'right', ratio: '60-40', content: richText(['Words'])})
    expect(out).toContain('md:order-2')
    expect(out).toContain('md:grid-cols-5')
    expect(out).toContain('md:col-span-3')
  })
})

describe('quotes', () => {
  const quote = (text: string) => ({_key: text, quote: text, name: 'Name', role: 'Role', organisation: 'Org'})
  it('shows one quote at a time, with previous and next and where it is, when there are several', () => {
    const out = renderBlock({_type: 'quotes', items: [quote('One'), null, quote('Two'), quote('Three')]})
    expect(out).toContain('One')
    expect(out).not.toContain('Two')
    expect(out).toContain('1 / 3')
    expect(out).toContain('aria-label="Next quote"')
  })

  it('has no controls for a single quote', () => {
    expect(renderBlock({_type: 'quotes', items: [quote('Only')]})).not.toContain('Next quote')
  })
})

describe('stats', () => {
  it('shows each figure with its label and source', () => {
    const out = renderBlock({
      _type: 'stats',
      items: [{_key: 's', number: '120+', label: 'Schools', source: 'Report, 2026'}],
    })
    for (const text of ['120+', 'Schools', 'Report, 2026']) expect(out).toContain(text)
  })
})

describe('call to action banner', () => {
  it('is dark unless the editor chooses otherwise', () => {
    expect(renderBlock({_type: 'ctaBanner', content: richText(['Next step', 'h2'])})).toContain('data-tone="dark"')
    expect(renderBlock({_type: 'ctaBanner', settings: {background: 'light'}, content: richText(['x'])})).toContain(
      'data-tone="light"',
    )
  })
})

describe('accordion', () => {
  it('uses details and summary, with its answers in the page', () => {
    const out = renderBlock({
      _type: 'accordion',
      items: [{_key: 'a', title: 'Why give?', content: richText(['Because'])}],
    })
    expect(out).toContain('<details')
    expect(out).toMatch(/<summary[^>]*>[\s\S]*Why give\?/)
    expect(out).toContain('Because')
  })
})

describe('timeline', () => {
  it('lists its milestones in order', () => {
    const out = renderBlock({
      _type: 'timeline',
      items: [
        {_key: 'a', year: '2009', title: 'Founded'},
        {_key: 'b', year: '2026', title: 'Today'},
      ],
    })
    expect(out.indexOf('2009')).toBeLessThan(out.indexOf('2026'))
    expect(out).toContain('<ol')
  })
})

describe('notice', () => {
  it('shows its label, and a heavier border when important', () => {
    const out = renderBlock({
      _type: 'notice',
      label: 'Important',
      tone: 'important',
      content: richText(['We do not accept unsolicited applications.']),
    })
    expect(out).toContain('Important')
    expect(out).toContain('border-2')
    expect(out).toContain('role="note"')
  })
})

describe('card grid', () => {
  it('leaves out cards with nothing to show, such as a link to a deleted page', () => {
    const out = renderBlock({
      _type: 'cardGrid',
      columns: '4',
      items: [
        {_key: 'a', link: {linkType: 'internal', href: null}, target: null},
        {_key: 'b', title: 'Kept', link: {linkType: 'url', href: '/x'}},
      ],
    })
    expect(out).toContain('Kept')
    expect((out.match(/<li/g) ?? []).length).toBe(1)
    expect(out).toContain('lg:grid-cols-4')
  })
})

describe('content feed', () => {
  it('shows visitors nothing when there is nothing to show', () => {
    expect(renderBlock({_type: 'contentFeed', docType: 'caseStudy', candidates: []})).toBe('')
  })

  it('shows its items as a list, dates first, when asked', () => {
    const out = renderBlock({
      _type: 'contentFeed',
      layout: 'list',
      candidates: [
        {
          _id: 'a',
          _type: 'announcement',
          title: 'Maths camps',
          href: '/insights/announcements/maths',
          date: '2026-11-12',
          textLength: 2500,
        },
      ],
    })
    expect(out).toContain('Maths camps')
    expect(out).toContain('href="/insights/announcements/maths"')
    expect(out).toContain('3 min read')
  })

  it('downloads a report’s file, rather than opening it', () => {
    const out = renderBlock({
      _type: 'contentFeed',
      candidates: [
        {
          _id: 'r',
          _type: 'report',
          title: 'Annual review',
          file: {url: 'https://cdn.sanity.io/files/p/d/review.pdf', size: 2400000, extension: 'pdf'},
        },
      ],
    })
    expect(out).toContain('href="https://cdn.sanity.io/files/p/d/review.pdf?dl="')
    expect(out).toMatch(/<a [^>]*download=""/)
  })
})

describe('logo wall', () => {
  it('never names an anonymised organisation, but counts it', () => {
    const out = renderBlock({
      _type: 'logoWall',
      candidates: [
        {_id: 'a', _type: 'organisation', title: 'Named Trust', visibility: 'listed'},
        {_id: 'b', _type: 'organisation', title: 'Secret Fund', visibility: 'anonymised'},
      ],
    })
    expect(out).toContain('Named Trust')
    expect(out).not.toContain('Secret Fund')
    expect(out).toContain('And 1 supporter who prefers not to be named.')
  })
})

describe('people grid', () => {
  it('shows only the teams asked for', () => {
    const out = renderBlock({
      _type: 'peopleGrid',
      groups: ['ceos'],
      people: [
        {_id: 'a', title: 'Ada CEO', groups: ['ceos']},
        {_id: 'b', title: 'Bo Manager', groups: ['management']},
      ],
    })
    expect(out).toContain('Ada CEO')
    expect(out).not.toContain('Bo Manager')
  })
})

describe('a page’s blocks', () => {
  it('warn when the page doesn’t end with a call to action banner', async () => {
    const {page} = await import('../sanity/schemaTypes/documents/page')
    const field = (page.fields as Array<{name: string; validation?: unknown}>).find((f) => f.name === 'pageBuilder')
    const rules: Array<(value: unknown) => unknown> = []
    const rule = {custom: (fn: (value: unknown) => unknown) => (rules.push(fn), rule)}
    ;(field!.validation as (r: typeof rule) => unknown)(rule)
    expect(rules[0]([{_type: 'textBlock'}])).toEqual({
      message: 'End the page with a call to action banner.',
      level: 'warning',
    })
    expect(rules[0]([{_type: 'textBlock'}, {_type: 'ctaBanner'}])).toBe(true)
    expect(rules[0]([{_type: 'reference'}])).toBe(true)
  })
})
