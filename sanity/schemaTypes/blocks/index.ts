import {defineArrayMember, type ObjectDefinition} from 'sanity'
import {BlockInput} from '../../components/BlockInput'
import {BlockItem} from '../../components/BlockItem'
import {contentFeed, featuredStories, logoWall, peopleGrid} from './feedBlocks'
import {accordion, cardGrid, ctaBanner, embed, hero, notice, quotes, stats, textMedia, timeline} from './layoutBlocks'
import {blockStatusFields} from './shared'
import {textBlock} from './textBlock'

/** Adds every block's lifespan, on/off switch and edit stamp (./shared.ts), with the Studio parts that show them. */
const withStatus = <T extends ObjectDefinition>(block: T): T => ({
  ...block,
  fields: [...block.fields, ...blockStatusFields],
  components: {...block.components, item: BlockItem, input: BlockInput},
})

/**
 * Every block, for pages and global blocks alike, in the order the Studio offers them (B01 to B15).
 * To add one, see docs/pages.md ("Adding a block").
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
