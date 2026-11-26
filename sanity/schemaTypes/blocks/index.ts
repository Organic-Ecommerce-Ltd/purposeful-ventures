import {defineArrayMember, type ObjectDefinition} from 'sanity'
import {BlockInput} from '../../components/BlockInput'
import {BlockItem} from '../../components/BlockItem'
import {contentFeed, featuredStories, logoWall, peopleGrid} from './feedBlocks'
import {accordion, cardGrid, ctaBanner, embed, hero, notice, quotes, stats, textMedia, timeline} from './layoutBlocks'
import {blockStatusFields} from './shared'
import {textBlock} from './textBlock'

/**
 * What every block has besides its own fields: a lifespan, an on/off switch and when it was last edited
 * (./shared.ts). The list of blocks shows the first two (BlockItem); a time-sensitive block's form, the last
 * (BlockInput).
 */
const withStatus = <T extends ObjectDefinition>(block: T): T => ({
  ...block,
  fields: [...block.fields, ...blockStatusFields],
  components: {...block.components, item: BlockItem, input: BlockInput},
})

/**
 * Every block: what pages are built from, and what a global block can hold, in the order the Studio offers
 * them (the wireframes' B01 to B15). A block listed here is registered with the Studio and offered in both.
 * docs/pages.md ("Adding a block") walks through one.
 */
export const blockTypes = [
  hero,
  textMedia,
  textBlock,
  cardGrid,
  contentFeed,
  featuredStories,
  logoWall,
  quotes,
  stats,
  ctaBanner,
  accordion,
  timeline,
  peopleGrid,
  embed,
  notice,
].map(withStatus)

/** The blocks as array members, for the page builder and a global block to offer. */
export const blockMembers = blockTypes.map((block) => defineArrayMember({type: block.name}))
