import {defineArrayMember} from 'sanity'
import {contentFeed, featuredStories, logoWall, peopleGrid} from './feedBlocks'
import {accordion, cardGrid, ctaBanner, embed, hero, notice, quotes, stats, textMedia, timeline} from './layoutBlocks'
import {textBlock} from './textBlock'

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
]

/** The blocks as array members, for the page builder and a global block to offer. */
export const blockMembers = blockTypes.map((block) => defineArrayMember({type: block.name}))
