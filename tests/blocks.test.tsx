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

  it('is narrow (760px) unless asked to be wide', () => {
    expect(renderBlock({_type: 'textBlock', content: richText(['x'])})).toContain('max-w-190')
    expect(renderBlock({_type: 'textBlock', width: 'wide', content: richText(['x'])})).not.toContain('max-w-190')
  })
})
