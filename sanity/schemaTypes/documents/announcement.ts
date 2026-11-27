import {BellIcon} from '@sanity/icons/Bell'
import {defineField, defineType} from 'sanity'
import {tagsField} from '../objects/tags'
import {postSlugField} from '../slug'

/** An announcement: a page of its own at /insights/announcements/<slug>, listed by content feeds, newest first. */
export const announcement = defineType({
  name: 'announcement',
  title: 'Announcement',
  type: 'document',
  icon: BellIcon,
  fields: [
    defineField({name: 'title', type: 'string', validation: (rule) => rule.required()}),
    postSlugField,
    defineField({name: 'date', type: 'date', validation: (rule) => rule.required()}),
    defineField({name: 'summary', type: 'text', rows: 3}),
    defineField({name: 'media', type: 'media'}),
    tagsField,
    defineField({name: 'pageBuilder', title: 'Page content', type: 'pageBuilder'}),
    defineField({name: 'seo', type: 'seo'}),
  ],
  orderings: [{title: 'Newest first', name: 'dateDesc', by: [{field: 'date', direction: 'desc'}]}],
  preview: {select: {title: 'title', subtitle: 'date', media: 'media.image.desktopImage'}},
})
