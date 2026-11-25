import type {PAGE_QUERY_RESULT} from '../../../sanity.types'

type QueriedItem = NonNullable<NonNullable<PAGE_QUERY_RESULT>['pageBuilder']>[number]
type QueriedGlobalBlockItem = Extract<QueriedItem, {_type: 'reference'}>

/**
 * A global block placed on a page (stored as a reference), with the global block it shows. `globalBlock` is
 * null when there is nothing to show. TypeGen can't know that a reference may not resolve (none chosen yet,
 * or a draft that visitors can't see), so this says it.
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
   * Builds a `data-sanity` attribute (undefined outside draft mode).
   *  - `dataSanity()`: the whole block. Put it on the block's root element: it is what makes the
   *    block draggable (reorder / insert) in Presentation.
   *  - `dataSanity('content')`: one of the block's fields. Put it on the element that renders it.
   *    In a global block, fields belong to the global block, so this points there.
   */
  dataSanity: (field?: string) => string | undefined
}
