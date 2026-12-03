import type {PAGE_QUERY_RESULT} from '../../../sanity.types'

type QueriedItem = NonNullable<NonNullable<PAGE_QUERY_RESULT>['pageBuilder']>[number]
type QueriedGlobalBlockItem = Extract<QueriedItem, {_type: 'reference'}>

/**
 * A global block placed on a page. `globalBlock` is null when the reference doesn't resolve (none chosen, or
 * a draft visitors can't see), which TypeGen can't know.
 */
export type GlobalBlockItem = Omit<QueriedGlobalBlockItem, 'globalBlock'> & {
  globalBlock: QueriedGlobalBlockItem['globalBlock'] | null
}

/** A block: what a page is built from, and what a global block holds. */
export type PageBlock = Exclude<QueriedItem, QueriedGlobalBlockItem>

/** One item in a page's page builder: a block, or a global block placed on the page. */
export type PageBuilderItem = PageBlock | GlobalBlockItem

/** One block, narrowed by its `_type`. */
export type BlockOfType<T extends PageBlock['_type']> = Extract<PageBlock, {_type: T}>

export interface BlockProps<T extends PageBlock['_type']> {
  block: BlockOfType<T>
  /** Position on the page. The first block holds the page's `<h1>` (`headingLevelAt` in ./Section.tsx). */
  index: number
  /** The page's title: a hero with no heading of its own shows it as the `<h1>`. */
  pageTitle?: string | null
  /**
   * Builds a `data-sanity` attribute (undefined outside draft mode): `dataSanity()` on the block's root makes
   * it draggable in Presentation, `dataSanity('field')` goes on the element rendering that field.
   */
  dataSanity: (field?: string) => string | undefined
}
