import type {ComponentType} from 'react'
import {Accordion} from './Accordion'
import {CardGridBlock} from './CardGridBlock'
import {ContentFeed} from './ContentFeed'
import {CtaBanner} from './CtaBanner'
import {EmbedBlock} from './EmbedBlock'
import {FeaturedStoriesBlock} from './FeaturedStories'
import {Hero} from './Hero'
import {LogoWall} from './LogoWall'
import {Notice} from './Notice'
import {PeopleGrid} from './PeopleGrid'
import {Quotes} from './Quotes'
import {Stats} from './Stats'
import {TextBlock} from './TextBlock'
import {TextMedia} from './TextMedia'
import {Timeline} from './Timeline'
import type {BlockProps, PageBlock} from './types'

/**
 * THE block renderer map: page builder `_type` -> component. To add a block, see "Adding a block" in
 * docs/pages.md; TypeScript flags a missing entry once the types regenerate.
 */
export const blockComponents: {
  [T in PageBlock['_type']]: ComponentType<BlockProps<T>>
} = {
  hero: Hero,
  textMedia: TextMedia,
  textBlock: TextBlock,
  cardGrid: CardGridBlock,
  contentFeed: ContentFeed,
  featuredStories: FeaturedStoriesBlock,
  logoWall: LogoWall,
  quotes: Quotes,
  stats: Stats,
  ctaBanner: CtaBanner,
  accordion: Accordion,
  timeline: Timeline,
  peopleGrid: PeopleGrid,
  embed: EmbedBlock,
  notice: Notice,
}
