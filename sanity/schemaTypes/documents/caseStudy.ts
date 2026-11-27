import {CaseIcon} from '@sanity/icons/Case'
import {defineField, defineType} from 'sanity'
import {tagsField} from '../objects/tags'
import {postSlugField} from '../slug'

/**
 * A case study: a page of its own at /our-work/case-studies/<slug>, and what featured stories, card grids and
 * content feeds show. Its fixed fields come first; its story is a page builder, like any page. The designed
 * templates (standard and funder version) come later.
 */
export const caseStudy = defineType({
  name: 'caseStudy',
  title: 'Case study',
  type: 'document',
  icon: CaseIcon,
  fields: [
    defineField({name: 'title', type: 'string', validation: (rule) => rule.required()}),
    postSlugField,
    defineField({name: 'date', type: 'date', description: 'When it was published. Feeds sort by it.'}),
    defineField({name: 'summary', type: 'text', rows: 3, description: 'One or two sentences, for cards and feeds.'}),
    defineField({name: 'media', type: 'media', description: 'The main image, for cards and featured stories.'}),
    defineField({name: 'organisation', title: 'Partner organisation', type: 'reference', to: [{type: 'organisation'}]}),
    defineField({
      name: 'quote',
      title: 'Pull quote',
      type: 'text',
      rows: 3,
      description: 'From the partner organisation, summing up the change. Shown on the featured story.',
    }),
    defineField({name: 'outcome', title: 'Outcome', type: 'string', description: 'One line, for smaller cards.'}),
    defineField({
      name: 'funderVersion',
      title: 'Funder version',
      type: 'boolean',
      description: 'The version written for funders.',
      initialValue: false,
    }),
    tagsField,
    defineField({name: 'pageBuilder', title: 'Story', type: 'pageBuilder'}),
    defineField({name: 'seo', type: 'seo'}),
  ],
  orderings: [{title: 'Newest first', name: 'dateDesc', by: [{field: 'date', direction: 'desc'}]}],
  preview: {select: {title: 'title', subtitle: 'outcome', media: 'media.image.desktopImage'}},
})
