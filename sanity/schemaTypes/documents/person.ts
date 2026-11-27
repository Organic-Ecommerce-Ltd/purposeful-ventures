import {UserIcon} from '@sanity/icons/User'
import {defineField, defineType} from 'sanity'
import {PEOPLE_GROUPS, studioList} from '../../richTextOptions'
import {tagsField} from '../objects/tags'

/** A person in a team: what people grids show. Only people who have opted in are shown. */
export const person = defineType({
  name: 'person',
  title: 'Person',
  type: 'document',
  icon: UserIcon,
  fields: [
    defineField({name: 'title', title: 'Full name', type: 'string', validation: (rule) => rule.required()}),
    defineField({name: 'role', type: 'string'}),
    defineField({name: 'photo', type: 'responsiveImage'}),
    defineField({
      name: 'groups',
      title: 'Teams',
      type: 'array',
      of: [{type: 'string'}],
      options: {list: studioList(PEOPLE_GROUPS), layout: 'grid'},
    }),
    defineField({name: 'bio', type: 'text', rows: 4}),
    defineField({
      name: 'optIn',
      title: 'Shown on the site',
      type: 'boolean',
      description: 'Only people who have agreed to be on the site are shown.',
      initialValue: false,
    }),
    defineField({name: 'order', type: 'number', description: 'Optional. Lower numbers come first.'}),
    tagsField,
  ],
  orderings: [
    {
      title: 'Order, then name',
      name: 'order',
      by: [
        {field: 'order', direction: 'asc'},
        {field: 'title', direction: 'asc'},
      ],
    },
  ],
  preview: {select: {title: 'title', subtitle: 'role', media: 'photo.desktopImage'}},
})
