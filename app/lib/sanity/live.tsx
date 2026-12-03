import {useQuery} from '@sanity/react-loader'
import {SanityVisualEditing} from '~/components/SanityVisualEditing'
import type {LiveMode} from './content'
import {buildDataAttribute} from './dataAttribute'

/**
 * Draft mode's browser half: live content, the overlay and `data-sanity` attributes. Only editors download it
 * (entry.client.tsx imports it for draft-mode pages), so Sanity's client and loader never reach visitors.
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
