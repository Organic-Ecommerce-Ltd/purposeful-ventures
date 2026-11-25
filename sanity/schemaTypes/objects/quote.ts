import {BlockquoteIcon} from '@sanity/icons/Blockquote'
import {defineField, defineType} from 'sanity'

/** The fields of a quote, shared by the `quote` component and a testimonial written in a quotes block. */
export const quoteFields = [
  defineField({
    name: 'quote',
    type: 'text',
    rows: 3,
    description: 'Around thirty words, so it reads at a glance.',
    validation: (rule) => rule.required(),
  }),
  defineField({name: 'name', type: 'string', description: 'Who said it.'}),
  defineField({name: 'role', type: 'string'}),
  defineField({name: 'organisation', type: 'string'}),
]

/** A quote from a funder or partner (the wireframes' quote atom). Rendered by app/components/Quote.tsx. */
export const quote = defineType({
  name: 'quote',
  title: 'Quote',
  type: 'object',
  icon: BlockquoteIcon,
  fields: quoteFields,
  preview: {select: {title: 'quote', subtitle: 'name'}},
})
