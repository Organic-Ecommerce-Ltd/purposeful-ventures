import {DocumentPdfIcon} from '@sanity/icons/DocumentPdf'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {tagsField} from '../objects/tags'

/** A report: a PDF, listed by content feeds with its file type and size. It has no page of its own. */
export const report = defineType({
  name: 'report',
  title: 'Report',
  type: 'document',
  icon: DocumentPdfIcon,
  fields: [
    defineField({name: 'title', type: 'string', validation: (rule) => rule.required()}),
    defineField({name: 'date', type: 'date', validation: (rule) => rule.required()}),
    defineField({name: 'summary', type: 'text', rows: 3}),
    defineField({
      name: 'file',
      title: 'PDF',
      type: 'file',
      options: {accept: 'application/pdf'},
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'legacyPaths',
      title: 'Old addresses',
      type: 'array',
      of: [defineArrayMember({type: 'string'})],
      description: 'Where this report used to live on the old site (F21), so those links keep working.',
    }),
    tagsField,
  ],
  orderings: [{title: 'Newest first', name: 'dateDesc', by: [{field: 'date', direction: 'desc'}]}],
  preview: {select: {title: 'title', subtitle: 'date'}},
})
