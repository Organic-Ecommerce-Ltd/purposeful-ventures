import {TagIcon} from '@sanity/icons/Tag'
import {defineField, defineType} from 'sanity'
import {TAG_GROUPS, studioList} from '../../richTextOptions'

/** A tag: a portfolio, a level of support, a pillar ... Pages and content documents carry them; feeds match them. */
export const tag = defineType({
  name: 'tag',
  title: 'Tag',
  type: 'document',
  icon: TagIcon,
  fields: [
    defineField({name: 'title', type: 'string', validation: (rule) => rule.required()}),
    defineField({
      name: 'group',
      type: 'string',
      options: {list: studioList(TAG_GROUPS), layout: 'radio'},
      validation: (rule) => rule.required(),
    }),
  ],
  orderings: [
    {
      title: 'Group, then title',
      name: 'group',
      by: [
        {field: 'group', direction: 'asc'},
        {field: 'title', direction: 'asc'},
      ],
    },
  ],
  preview: {
    select: {title: 'title', group: 'group'},
    prepare: ({title, group}) => ({title, subtitle: TAG_GROUPS.find((option) => option.value === group)?.title}),
  },
})
