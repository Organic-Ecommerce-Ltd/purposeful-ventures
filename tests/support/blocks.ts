import {createElement, type ComponentType, type ReactElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router'
import {blockComponents} from '../../app/components/blocks'
import type {PageBlock} from '../../app/components/blocks/types'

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
