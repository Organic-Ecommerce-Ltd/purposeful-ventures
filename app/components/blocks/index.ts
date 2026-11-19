import type {ComponentType} from 'react'
import {TextBlock} from './TextBlock'
import type {BlockProps, PageBlock} from './types'

/**
 * THE block renderer map: page builder `_type` -> component.
 *
 * Adding a block means: a schema object (sanity/schemaTypes/blocks, listed in its index.ts), a GROQ
 * projection (app/lib/sanity/fragments.ts), then one line here. Once the types regenerate, TypeScript
 * tells you if the map is incomplete. docs/pages.md ("Adding a block") has an example. The same component
 * renders the block inside a global block: PageBuilder unwraps those.
 */
export const blockComponents: {
  [T in PageBlock['_type']]: ComponentType<BlockProps<T>>
} = {
  textBlock: TextBlock,
}
