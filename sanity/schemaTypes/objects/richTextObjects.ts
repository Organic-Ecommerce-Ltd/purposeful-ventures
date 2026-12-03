import {defineArrayMember, defineField, defineType} from 'sanity'
import {BUTTON_STYLES, studioList} from '../../richTextOptions'
import {requireLink} from './link'

/**
 * Buttons: a link with a label, in a button style. Rich text offers a group of them between paragraphs;
 * blocks get theirs through rich text too. Rendered by app/components/Buttons.tsx.
 */

export const button = defineType({
  name: 'button',
  title: 'Button',
  type: 'object',
  fields: [
    defineField({name: 'label', type: 'string', validation: (rule) => rule.required()}),
    defineField({name: 'link', type: 'link', validation: (rule) => rule.custom(requireLink)}),
    defineField({
      name: 'style',
      type: 'string',
      options: {list: studioList(BUTTON_STYLES), layout: 'radio', direction: 'horizontal'},
      initialValue: 'primary',
    }),
  ],
  preview: {
    select: {title: 'label', style: 'style'},
    prepare: ({title, style}) => ({title, subtitle: `Button (${style ?? 'primary'})`}),
  },
})

/** Buttons side by side, each with its own style: between paragraphs in rich text, or as a block's own field. */
export const buttonGroup = defineType({
  name: 'buttonGroup',
  title: 'Buttons',
  type: 'object',
  fields: [
    defineField({
      name: 'buttons',
      type: 'array',
      of: [defineArrayMember({type: 'button'})],
      // The wireframes' "up to two buttons": a primary and a secondary action.
      validation: (rule) => rule.required().min(1).max(2),
    }),
  ],
  preview: {
    select: {first: 'buttons.0.label', second: 'buttons.1.label', third: 'buttons.2.label'},
    prepare: ({first, second, third}) => ({
      title: [first, second, third].filter(Boolean).join(' · ') || 'No buttons yet',
      subtitle: 'Buttons',
    }),
  },
})
