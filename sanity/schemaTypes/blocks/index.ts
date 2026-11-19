import {defineArrayMember} from 'sanity'
import {textBlock} from './textBlock'

/**
 * Every block: what pages are built from, and what a global block can hold. A block listed here is
 * registered with the Studio and offered in both. docs/pages.md ("Adding a block") walks through one.
 */
export const blockTypes = [textBlock]

/** The blocks as array members, for the page builder and a global block to offer. */
export const blockMembers = blockTypes.map((block) => defineArrayMember({type: block.name}))
