import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router'
import {describe, expect, it, vi} from 'vitest'
import {buildBlockLibrary} from '../scripts/seed-blocks.mjs'
import {PageBuilder} from '../app/components/PageBuilder'
import {createContentLoader} from '../app/lib/sanity/content'
import {PAGE_QUERY} from '../app/lib/sanity/queries'
import {blockTypes} from '../sanity/schemaTypes/blocks'
import type {Document} from './support/memorySource'
import {memorySource} from './support/memorySource'

const documents = buildBlockLibrary() as Document[]
const page = documents.find((doc) => doc._id === 'demo-page-block-library')!

describe('the block library', () => {
  it('has one of every block', () => {
    const types = new Set((page.pageBuilder as Array<{_type: string}>).map((block) => block._type))
    expect([...types].sort()).toEqual(blockTypes.map((type) => type.name).sort())
  })

  it('only makes documents of its own, all with demo- ids, and hides its page from search', () => {
    expect(documents.every((doc) => doc._id.startsWith('demo-'))).toBe(true)
    expect((page.seo as {noIndex: boolean}).noIndex).toBe(true)
  })

  it('renders every block, with the feeds, logos and people filled in, without a warning', async () => {
    const problems: unknown[][] = []
    const spies = (['warn', 'error'] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation((...args) => void problems.push(args)),
    )
    try {
      const content = createContentLoader(memorySource(documents))
      const {initial} = await content.load({enabled: false, perspective: 'published'}, PAGE_QUERY, {
        slug: 'block-library',
        path: 'block-library',
        ancestorSlugs: [],
        ancestorPaths: [],
      })
      const data = initial.data!
      const html = renderToStaticMarkup(
        createElement(
          MemoryRouter,
          null,
          createElement(PageBuilder, {
            blocks: data.pageBuilder,
            pageTitle: data.title,
            documentId: data._id,
            documentType: 'page',
          }),
        ),
      )
      for (const text of [
        'Page title in a few words',
        'Latest case studies',
        'Featured case study title',
        'Placeholder Trust 1',
        'And 2 supporters who prefer not to be named.',
        'Chief Executive',
        '1 / 3',
        'Milestone title',
        'We do not accept unsolicited applications.',
        'See current opportunities',
        'Clear next step in a short heading',
      ]) {
        expect(html).toContain(text)
      }
      expect(html).not.toContain('Anonymous funder')
      expect((html.match(/<h1/g) ?? []).length).toBe(1)
    } finally {
      spies.forEach((spy) => spy.mockRestore())
    }
    expect(problems.filter((args) => !String(args[0]).includes('has no alt text'))).toEqual([])
  })
})
