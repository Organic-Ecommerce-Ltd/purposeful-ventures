import {defineField, defineType} from 'sanity'
import {validateWebAddress} from '../../linkRule'

export const socialLink = defineType({
  name: 'socialLink',
  title: 'Social link',
  type: 'object',
  fields: [
    defineField({
      name: 'label',
      type: 'string',
      description: 'For example Instagram, LinkedIn, YouTube.',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'url',
      type: 'url',
      validation: (rule) => rule.required().custom(validateWebAddress),
    }),
  ],
  preview: {select: {title: 'label', subtitle: 'url'}},
})
