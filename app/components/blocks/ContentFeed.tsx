import {stegaClean} from '@sanity/client/stega'
import {FEED_LAYOUTS, pickOption} from '../../../sanity/richTextOptions'
import {feedItems, type FeedItem} from '~/lib/feeds'
import type {HeadingLevel} from '~/lib/richtext'
import {useDraftMode} from '~/lib/sanity/draftMode'
import {Container} from '../Container'
import {BlockHeader} from './BlockHeader'
import {FeedCard, FeedRow} from './FeedCard'
import {headingLevelAt, Section} from './Section'
import type {BlockProps} from './types'

/**
 * B05 Content feed: case studies, announcements, reports, organisations or posts, as a grid of cards (3 across,
 * 2 below lg, 1 below sm, and only 3 on phones) or a list. Automatic feeds show what shares the page's tags. It
 * hides itself when there is nothing to show (editors see why).
 */
export function ContentFeed({block, index, dataSanity}: BlockProps<'contentFeed'>) {
  const draftMode = useDraftMode()
  const level = headingLevelAt(index)
  const layout = pickOption(FEED_LAYOUTS, block.layout ? stegaClean(block.layout) : block.layout, 'grid')
  const items = feedItems(block as unknown as Parameters<typeof feedItems>[0])

  if (!items.length) {
    return draftMode ? (
      <Section settings={block.settings} data-sanity={dataSanity()}>
        <Container>
          <p className="border border-dashed border-current p-6">
            This content feed has nothing to show yet: nothing of its type shares this page’s tags (or its own).
          </p>
        </Container>
      </Section>
    ) : null
  }

  const itemLevel = (level + 1) as HeadingLevel
  return (
    <Section settings={block.settings} data-sanity={dataSanity()}>
      <Container>
        <BlockHeader
          content={block.content}
          headingLevel={level}
          link={block.viewAll}
          dataSanity={dataSanity('content')}
        />
        {layout === 'grid' ? (
          <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item: FeedItem, position) => (
              <li key={item._id} className={position >= 3 ? 'max-sm:hidden' : ''}>
                <FeedCard item={item} headingLevel={itemLevel} />
              </li>
            ))}
          </ul>
        ) : (
          <ul className="border-t border-line">
            {items.map((item: FeedItem) => (
              <li key={item._id}>
                <FeedRow item={item} headingLevel={itemLevel} />
              </li>
            ))}
          </ul>
        )}
      </Container>
    </Section>
  )
}
