import {CommentIcon} from '@sanity/icons/Comment'
import {defineType} from 'sanity'
import {quoteFields} from '../objects/quote'
import {tagsField} from '../objects/tags'

/** A quote kept once and picked by any quotes block. */
export const testimonial = defineType({
  name: 'testimonial',
  title: 'Testimonial',
  type: 'document',
  icon: CommentIcon,
  fields: [...quoteFields, tagsField],
  preview: {select: {title: 'quote', subtitle: 'name'}},
})
