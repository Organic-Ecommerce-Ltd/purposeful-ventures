import {UsersIcon} from '@sanity/icons/Users'
import {defineField, defineType} from 'sanity'
import {ORGANISATION_TYPES, VISIBILITIES, studioList} from '../../richTextOptions'
import {tagsField} from '../objects/tags'

/**
 * A funder, partner or portfolio organisation: what logo walls and case studies show. Only "listed" organisations
 * are ever named; "anonymised" ones are counted, never named (Visibility rules, F7 and F20).
 */
export const organisation = defineType({
  name: 'organisation',
  title: 'Organisation',
  type: 'document',
  icon: UsersIcon,
  fields: [
    defineField({name: 'title', title: 'Name', type: 'string', validation: (rule) => rule.required()}),
    defineField({name: 'logo', type: 'responsiveImage'}),
    defineField({name: 'website', type: 'url'}),
    defineField({
      name: 'organisationType',
      title: 'Type',
      type: 'string',
      options: {list: studioList(ORGANISATION_TYPES), layout: 'radio', direction: 'horizontal'},
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'visibility',
      type: 'string',
      options: {list: studioList(VISIBILITIES), layout: 'radio'},
      initialValue: 'listed',
      validation: (rule) => rule.required(),
    }),
    tagsField,
  ],
  preview: {select: {title: 'title', subtitle: 'organisationType', media: 'logo.desktopImage'}},
})
