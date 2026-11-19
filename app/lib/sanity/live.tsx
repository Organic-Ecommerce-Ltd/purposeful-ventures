import {useQuery} from '@sanity/react-loader'
import {SanityVisualEditing} from '~/components/SanityVisualEditing'
import type {LiveMode} from './content'
import {buildDataAttribute} from './dataAttribute'

/**
 * Draft mode's browser half: content that follows Presentation as editors type, the click-to-edit
 * overlay, and the `data-sanity` attributes that point it at fields. Only editors download this module (app/entry.client.tsx imports it for draft-mode pages
 * only), so Sanity's client and loader never reach visitors.
 */
export const liveMode: LiveMode = {
  // In draft mode every loader includes `live` (see content.ts), so for a given component this always
  // takes the same branch, and the hook calls stay in the same order.
  useContent: (content) =>
    content.live
      ? useQuery(content.live.query, content.live.params, {initial: content.initial}).data
      : content.initial.data,
  Overlay: SanityVisualEditing,
  buildDataAttribute,
}
