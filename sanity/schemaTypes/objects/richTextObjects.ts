import {defineArrayMember, defineField, defineType} from 'sanity'
import {BUTTON_STYLES, CALLOUT_TONES, DIVIDER_STYLES, VIDEO_ASPECTS, studioList} from '../../richTextOptions'
import {parseVideo} from '../../video'
import {linkAnnotation, requireLink} from './link'

/**
 * Objects that can sit between paragraphs in rich text, besides images: a callout, buttons, a video,
 * a pull quote and a divider. Each is rendered in app/components/RichText.tsx.
 */

/** A small rich text for inside a callout: paragraphs, bullets, bold, italic, links. No headings or images. */
const calloutBody = defineArrayMember({
  type: 'block',
  styles: [{title: 'Normal', value: 'normal'}],
  lists: [{title: 'Bullet', value: 'bullet'}],
  marks: {
    decorators: [
      {title: 'Bold', value: 'strong'},
      {title: 'Italic', value: 'em'},
    ],
    annotations: [linkAnnotation],
  },
})

export const callout = defineType({
  name: 'callout',
  title: 'Callout',
  type: 'object',
  fields: [
    defineField({
      name: 'tone',
      type: 'string',
      options: {list: studioList(CALLOUT_TONES), layout: 'radio', direction: 'horizontal'},
      initialValue: 'info',
    }),
    defineField({name: 'title', type: 'string', description: 'Optional heading for the callout.'}),
    defineField({
      name: 'body',
      type: 'array',
      of: [calloutBody],
      validation: (rule) => rule.required().min(1),
    }),
  ],
  preview: {
    select: {title: 'title', tone: 'tone'},
    prepare: ({title, tone}) => ({title: title || 'Callout', subtitle: `Callout (${tone ?? 'info'})`}),
  },
})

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

/**
 * Buttons side by side (wrapping onto more lines on small screens), each with its own style: a primary
 * and a secondary call to action, say. Rich text offers it between paragraphs; a block that wants
 * buttons gives itself a field of this type.
 */
export const buttonGroup = defineType({
  name: 'buttonGroup',
  title: 'Buttons',
  type: 'object',
  fields: [
    defineField({
      name: 'buttons',
      type: 'array',
      of: [defineArrayMember({type: 'button'})],
      validation: (rule) => rule.required().min(1),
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

export const video = defineType({
  name: 'video',
  title: 'Video',
  type: 'object',
  fields: [
    defineField({
      name: 'url',
      title: 'YouTube or Vimeo link',
      type: 'url',
      validation: (rule) =>
        rule
          .required()
          .custom((value) =>
            !value || parseVideo(value)
              ? true
              : 'Use a YouTube or Vimeo link, e.g. https://www.youtube.com/watch?v=...',
          ),
    }),
    defineField({
      name: 'title',
      type: 'string',
      description: 'Describes the video for screen readers (it names the embed). Required.',
      validation: (rule) => rule.required(),
    }),
    defineField({name: 'caption', type: 'string'}),
    defineField({
      name: 'aspect',
      title: 'Shape',
      type: 'string',
      options: {list: studioList(VIDEO_ASPECTS), layout: 'radio', direction: 'horizontal'},
      initialValue: '16:9',
    }),
  ],
  preview: {select: {title: 'title', subtitle: 'url'}},
})

export const pullQuote = defineType({
  name: 'pullQuote',
  title: 'Pull quote',
  type: 'object',
  fields: [
    defineField({name: 'quote', type: 'text', rows: 3, validation: (rule) => rule.required()}),
    defineField({name: 'attribution', type: 'string', description: 'Who said it.'}),
    defineField({name: 'role', type: 'string', description: 'Their role or organisation.'}),
  ],
  preview: {select: {title: 'quote', subtitle: 'attribution'}},
})

export const divider = defineType({
  name: 'divider',
  title: 'Divider',
  type: 'object',
  fields: [
    defineField({
      name: 'style',
      type: 'string',
      options: {list: studioList(DIVIDER_STYLES), layout: 'radio', direction: 'horizontal'},
      initialValue: 'line',
    }),
  ],
  preview: {select: {style: 'style'}, prepare: ({style}) => ({title: 'Divider', subtitle: style ?? 'line'})},
})
