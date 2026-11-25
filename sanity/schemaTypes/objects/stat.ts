import {BarChartIcon} from '@sanity/icons/BarChart'
import {defineField, defineType} from 'sanity'

/** A figure with its label and source (the wireframes' stat atom). Rendered by app/components/Stat.tsx. */
export const stat = defineType({
  name: 'stat',
  title: 'Stat',
  type: 'object',
  icon: BarChartIcon,
  fields: [
    defineField({
      name: 'number',
      type: 'string',
      description: 'As it should read: "120+", "£4m", "93%".',
      validation: (rule) => rule.required(),
    }),
    defineField({name: 'label', type: 'string', description: 'A few words.', validation: (rule) => rule.required()}),
    defineField({
      name: 'source',
      type: 'string',
      description: 'Where the figure comes from, and when: "Annual report, 2025". Required.',
      validation: (rule) => rule.required(),
    }),
  ],
  preview: {
    select: {number: 'number', label: 'label'},
    prepare: ({number, label}) => ({title: [number, label].filter(Boolean).join(' ') || 'Stat'}),
  },
})
