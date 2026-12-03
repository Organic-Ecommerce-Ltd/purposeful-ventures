import type {ComponentType, ReactNode} from 'react'
import {useDataAttribute, useDraftMode} from '~/lib/sanity/draftMode'
import {blockComponents} from './blocks'
import type {BlockProps, PageBlock, PageBuilderItem} from './blocks/types'

interface PageBuilderProps {
  blocks: PageBuilderItem[] | null | undefined
  /** The page's title, for a hero without a heading of its own. */
  pageTitle?: string | null
  /** The position of the first block, for pages whose `<h1>` comes before the blocks (case studies): 1. */
  startIndex?: number
  documentId: string
  documentType: string
}

/**
 * Renders a page's blocks, wired for visual editing: keyed paths on the container and each block let editors
 * drag and insert blocks in Presentation (see docs/draft-mode.md).
 */
export function PageBuilder({blocks, pageTitle, startIndex = 0, documentId, documentType}: PageBuilderProps) {
  const dataAttribute = useDataAttribute()
  const draftMode = useDraftMode()
  const arrayAttribute = dataAttribute({id: documentId, type: documentType, path: 'pageBuilder'})

  if (!blocks?.length) {
    return draftMode ? (
      <section data-sanity={arrayAttribute} className="bg-background px-5 py-32 text-center text-foreground md:px-10">
        <p className="text-xl">This page has no content yet. Click here to add a block.</p>
      </section>
    ) : null
  }

  return (
    <div data-sanity={arrayAttribute}>
      {blocks.map((item, position) => {
        const index = position + startIndex
        // Keyed path: stays correct when blocks are reordered.
        const itemPath = `pageBuilder[_key=="${item._key}"]`
        const onPage = (field?: string) =>
          dataAttribute({id: documentId, type: documentType, path: field ? `${itemPath}.${field}` : itemPath})

        if (item._type !== 'reference') {
          return <Block key={item._key} block={item} index={index} pageTitle={pageTitle} dataSanity={onPage} />
        }

        // A global block. Visitors see nothing until there is something to show; editors see why.
        const global = item.globalBlock
        const block = global?.block
        if (!global || !block) {
          return draftMode ? (
            <Notice key={item._key} dataSanity={onPage()}>
              {!item.chosen
                ? 'Choose a global block for this place on the page.'
                : !global
                  ? 'The global block chosen here can’t be shown: it isn’t published yet, or it has been deleted.'
                  : 'The global block chosen here is empty or switched off. Change it under Global blocks.'}
            </Notice>
          ) : null
        }

        return (
          <Block
            key={item._key}
            block={block}
            index={index}
            pageTitle={pageTitle}
            dataSanity={(field) =>
              field
                ? dataAttribute({id: global._id, type: 'globalBlock', path: `block[_key=="${block._key}"].${field}`})
                : onPage()
            }
          />
        )
      })}
    </div>
  )
}

/** One block, through the component registered for its type. */
function Block({
  block,
  index,
  pageTitle,
  dataSanity,
}: {
  block: PageBlock
  index: number
  pageTitle?: string | null
  dataSanity: BlockProps<PageBlock['_type']>['dataSanity']
}) {
  const draftMode = useDraftMode()
  const Component = blockComponents[block._type] as ComponentType<BlockProps<typeof block._type>>

  if (!Component) {
    return draftMode ? <Notice>No component registered for block type “{block._type}”.</Notice> : null
  }

  return <Component block={block} index={index} pageTitle={pageTitle} dataSanity={dataSanity} />
}

/** Something only editors see, in place of a block that can't be shown. */
function Notice({children, dataSanity}: {children: ReactNode; dataSanity?: string}) {
  return (
    <p data-sanity={dataSanity} className="border border-dashed border-foreground bg-surface p-4 text-foreground">
      {children}
    </p>
  )
}
