import {ThLargeIcon} from '@sanity/icons/ThLarge'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {GRID_COLUMNS, studioList} from '../../richTextOptions'
import {requireLink} from './link'

/**
 * One card: where it goes, and optionally its own title, text and media. Without them it shows the linked
 * page's (or case study's ...) title and summary. Plain text on purpose, so a card grid can sit inside rich text
 * without rich text nesting inside rich text.
 */
export const card = defineType({
  name: 'card',
  title: 'Card',
  type: 'object',
  fields: [
    defineField({name: 'link', type: 'link', validation: (rule) => rule.custom(requireLink)}),
    defineField({name: 'title', type: 'string', description: 'Optional. Leave empty to use the linked page’s title.'}),
    defineField({
      name: 'text',
      type: 'text',
      rows: 3,
      description: 'Optional. Leave empty to use the linked page’s summary.',
    }),
    defineField({name: 'media', type: 'media', description: 'Optional image or icon.'}),
  ],
  preview: {
    select: {title: 'title', linked: 'link.internal.title', url: 'link.url', media: 'media.image.desktopImage'},
    prepare: ({title, linked, url, media}) => ({title: title || linked || url || 'Card', media}),
  },
})

/** The fields of a card grid, shared by the card grid block and the card grid in rich text. */
export const cardsFields = [
  defineField({
    name: 'columns',
    type: 'string',
    options: {list: studioList(GRID_COLUMNS), layout: 'radio', direction: 'horizontal'},
    initialValue: '3',
  }),
  defineField({
    name: 'items',
    title: 'Cards',
    type: 'array',
    of: [defineArrayMember({type: 'card'})],
    validation: (rule) => rule.min(1),
  }),
]

/** A card grid between paragraphs. */
export const cards = defineType({
  name: 'cards',
  title: 'Card grid',
  type: 'object',
  icon: ThLargeIcon,
  fields: cardsFields,
  preview: {
    select: {items: 'items', columns: 'columns'},
    prepare: ({items, columns}) => ({
      title: `${items?.length ?? 0} cards`,
      subtitle: `Card grid, ${columns ?? 3} columns`,
    }),
  },
})
