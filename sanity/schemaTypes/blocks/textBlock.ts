import {TextIcon} from '@sanity/icons/Text'
import {defineField, defineType} from 'sanity'
import {TEXT_WIDTHS, studioList} from '../../richTextOptions'
import {contentField, firstText, settingsField} from './shared'

/**
 * B03 Rich text: the text editor, narrow or wide. To add a block like it, see docs/pages.md ("Adding a block").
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
