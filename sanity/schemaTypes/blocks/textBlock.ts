import {TextIcon} from '@sanity/icons/Text'
import {defineField, defineType} from 'sanity'
import {TEXT_WIDTHS, studioList} from '../../richTextOptions'
import {contentField, firstText, settingsField} from './shared'

/**
 * B03 Rich text: the workhorse block. The text editor, narrow or wide; any component can sit in the text.
 *
 * ADDING A NEW BLOCK: a schema object like this one, listed in ./index.ts (which registers it and offers it in
 * pages and global blocks); a projection in app/lib/sanity/fragments.ts; a component registered in
 * app/components/blocks/index.ts; its words in BLOCK_TEXT (app/lib/search/records.ts). docs/pages.md
 * ("Adding a block") walks through an example.
 */
export const textBlock = defineType({
  name: 'textBlock',
  title: 'Rich text',
  type: 'object',
  icon: TextIcon,
  fields: [
    {...contentField(), validation: (rule) => rule.required().min(1)},
    defineField({
      name: 'width',
      type: 'string',
      options: {list: studioList(TEXT_WIDTHS), layout: 'radio', direction: 'horizontal'},
      initialValue: 'narrow',
    }),
    settingsField,
  ],
  preview: {
    select: {content: 'content'},
    prepare: ({content}) => ({title: firstText(content) || 'Empty text block', subtitle: 'Rich text'}),
  },
})
