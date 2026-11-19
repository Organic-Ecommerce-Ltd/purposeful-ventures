import {TextIcon} from '@sanity/icons/Text'
import {defineField, defineType} from 'sanity'

/**
 * Page builder block: rich text. The first block on a page that opens with a
 * Heading 1 renders as the hero (see app/components/blocks/TextBlock.tsx).
 *
 * ADDING A NEW BLOCK: a schema object like this one, listed in ./index.ts (which registers it and
 * offers it in pages and global blocks); a projection in app/lib/sanity/fragments.ts; a component
 * registered in app/components/blocks/index.ts. docs/pages.md ("Adding a block") walks through an example.
 */
export const textBlock = defineType({
  name: 'textBlock',
  title: 'Text',
  type: 'object',
  icon: TextIcon,
  fields: [
    defineField({
      name: 'content',
      type: 'richText',
      validation: (rule) => rule.required().min(1),
    }),
  ],
  preview: {
    select: {content: 'content'},
    prepare: ({content}) => {
      const firstBlock = (content ?? []).find((block: {_type: string}) => block._type === 'block') as
        {style?: string; children?: {text?: string}[]} | undefined
      const text = firstBlock?.children?.map((child) => child.text).join('') ?? ''
      return {
        title: text || 'Empty text block',
        subtitle: firstBlock?.style === 'h1' ? 'Text (hero)' : 'Text',
      }
    },
  },
})
