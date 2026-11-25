import {BulbOutlineIcon} from '@sanity/icons/BulbOutline'
import {ClockIcon} from '@sanity/icons/Clock'
import {CodeBlockIcon} from '@sanity/icons/CodeBlock'
import {CommentIcon} from '@sanity/icons/Comment'
import {ImageIcon} from '@sanity/icons/Image'
import {InfoOutlineIcon} from '@sanity/icons/InfoOutline'
import {BarChartIcon} from '@sanity/icons/BarChart'
import {ThLargeIcon} from '@sanity/icons/ThLarge'
import {ChevronDownIcon} from '@sanity/icons/ChevronDown'
import {RocketIcon} from '@sanity/icons/Rocket'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {
  HERO_VARIANTS,
  MEDIA_POSITIONS,
  NOTICE_TONES,
  SPLIT_RATIOS,
  VERTICAL_ALIGNS,
  studioList,
} from '../../richTextOptions'
import {cardsFields} from '../objects/cards'
import {embedFields} from '../objects/embedSource'
import {quoteFields} from '../objects/quote'
import {contentField, firstText, settingsField} from './shared'

/**
 * The layout blocks from the wireframes (B01, B02, B04, B08 to B12, B14, B15). Each is a layout with slots: its
 * text is `content` (the one text editor), its images `media` (the one media component), and plain fields only
 * for data a layout depends on. Rendered by the components in app/components/blocks/.
 */

const radio = (options: readonly {title: string; value: string}[]) => ({
  list: studioList(options),
  layout: 'radio' as const,
  direction: 'horizontal' as const,
})

const preview = (subtitle: string) => ({
  select: {content: 'content'},
  prepare: ({content}: {content?: Parameters<typeof firstText>[0]}) => ({
    title: firstText(content) || subtitle,
    subtitle,
  }),
})

/** B01 Hero: the top of every page. Its heading is the page's `<h1>`; without one, the page title is. */
export const hero = defineType({
  name: 'hero',
  title: 'Hero',
  type: 'object',
  icon: RocketIcon,
  fields: [
    defineField({name: 'variant', type: 'string', options: radio(HERO_VARIANTS), initialValue: 'text'}),
    contentField(
      'Eyebrow, heading, a sentence on what this page answers, and up to two buttons. Leave the heading out to use the page title.',
    ),
    defineField({
      name: 'media',
      type: 'media',
      hidden: ({parent}) =>
        (parent as {variant?: string} | undefined)?.variant === 'text' ||
        !(parent as {variant?: string} | undefined)?.variant,
      validation: (rule) =>
        rule.custom((value, context) => {
          const variant = (context.parent as {variant?: string} | undefined)?.variant ?? 'text'
          return variant !== 'text' && !value ? 'The split and media heroes need media.' : true
        }),
    }),
    settingsField,
  ],
  preview: preview('Hero'),
})

/** B02 Text and media: text beside an image or video, either way round. */
export const textMedia = defineType({
  name: 'textMedia',
  title: 'Text and media',
  type: 'object',
  icon: ImageIcon,
  fields: [
    contentField(),
    defineField({name: 'media', type: 'media', validation: (rule) => rule.required()}),
    defineField({
      name: 'mediaPosition',
      title: 'Media on the',
      type: 'string',
      options: radio(MEDIA_POSITIONS),
      initialValue: 'right',
    }),
    defineField({name: 'ratio', type: 'string', options: radio(SPLIT_RATIOS), initialValue: '50-50'}),
    defineField({
      name: 'verticalAlign',
      title: 'Line up',
      type: 'string',
      options: radio(VERTICAL_ALIGNS),
      initialValue: 'center',
    }),
    settingsField,
  ],
  preview: preview('Text and media'),
})

/** B04 Card grid: tiles and cards linking to pages, case studies or addresses. */
export const cardGrid = defineType({
  name: 'cardGrid',
  title: 'Card grid',
  type: 'object',
  icon: ThLargeIcon,
  fields: [contentField('Optional eyebrow, heading and standfirst.'), ...cardsFields, settingsField],
  preview: preview('Card grid'),
})

/** B08 Quotes: one quote, or several with previous and next (never auto-rotating). */
export const quotes = defineType({
  name: 'quotes',
  title: 'Quotes',
  type: 'object',
  icon: CommentIcon,
  fields: [
    contentField('Optional heading.'),
    defineField({
      name: 'items',
      title: 'Quotes',
      type: 'array',
      of: [
        defineArrayMember({type: 'reference', title: 'Testimonial', to: [{type: 'testimonial'}]}),
        defineArrayMember({
          type: 'object',
          name: 'quoteItem',
          title: 'Written here',
          fields: quoteFields,
          preview: {select: {title: 'quote', subtitle: 'name'}},
        }),
      ],
      validation: (rule) => rule.min(1),
    }),
    defineField({name: 'media', type: 'media', description: 'Optional. Shown beside a single quote.'}),
    settingsField,
  ],
  preview: {
    select: {quote: 'items.0.quote', count: 'items'},
    prepare: ({quote, count}) => ({title: quote || 'Quotes', subtitle: `Quotes (${count?.length ?? 0})`}),
  },
})

/** B09 Stats: figures with their sources, and an optional infographic. */
export const stats = defineType({
  name: 'stats',
  title: 'Stats',
  type: 'object',
  icon: BarChartIcon,
  fields: [
    contentField('Optional eyebrow, heading and standfirst.'),
    defineField({
      name: 'items',
      title: 'Stats',
      type: 'array',
      of: [defineArrayMember({type: 'stat'})],
      validation: (rule) => rule.min(1),
    }),
    defineField({name: 'media', type: 'media', description: 'Optional infographic or image.'}),
    settingsField,
  ],
  preview: preview('Stats'),
})

/** B10 Call to action banner: the clear next step every page ends with. */
export const ctaBanner = defineType({
  name: 'ctaBanner',
  title: 'Call to action banner',
  type: 'object',
  icon: BulbOutlineIcon,
  fields: [contentField('A short heading, one line on why to act now, and up to two buttons.'), settingsField],
  preview: preview('Call to action banner'),
})

/** B11 Accordion: questions or sections that open in place. Their answers stay in the page, for search. */
export const accordion = defineType({
  name: 'accordion',
  title: 'Accordion',
  type: 'object',
  icon: ChevronDownIcon,
  fields: [
    contentField('Optional eyebrow, heading and standfirst.'),
    defineField({
      name: 'items',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'accordionItem',
          fields: [defineField({name: 'title', type: 'string', validation: (rule) => rule.required()}), contentField()],
          preview: {select: {title: 'title'}},
        }),
      ],
      validation: (rule) => rule.min(1),
    }),
    settingsField,
  ],
  preview: preview('Accordion'),
})

/** B12 Timeline: milestones, vertical and all visible (bespoke to About us, but a normal block). */
export const timeline = defineType({
  name: 'timeline',
  title: 'Timeline',
  type: 'object',
  icon: ClockIcon,
  fields: [
    contentField('Optional eyebrow, heading and standfirst.'),
    defineField({
      name: 'items',
      title: 'Milestones',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          name: 'timelineItem',
          fields: [
            defineField({name: 'year', type: 'string', validation: (rule) => rule.required()}),
            defineField({name: 'title', type: 'string'}),
            contentField(),
            defineField({name: 'media', type: 'media'}),
          ],
          preview: {select: {title: 'title', subtitle: 'year'}},
        }),
      ],
      validation: (rule) => rule.min(1),
    }),
    settingsField,
  ],
  preview: preview('Timeline'),
})

/** B14 Embed: a Teamtailor jobs list, a video, or another page in a frame. */
export const embed = defineType({
  name: 'embed',
  title: 'Embed',
  type: 'object',
  icon: CodeBlockIcon,
  fields: [contentField('Optional heading.'), ...embedFields, settingsField],
  preview: {select: {title: 'title', subtitle: 'provider'}},
})

/** B15 Notice: a boxed message, such as the agreed line on funding rounds. */
export const notice = defineType({
  name: 'notice',
  title: 'Notice',
  type: 'object',
  icon: InfoOutlineIcon,
  fields: [
    defineField({name: 'label', type: 'string', description: 'For example "Important".'}),
    defineField({name: 'tone', type: 'string', options: radio(NOTICE_TONES), initialValue: 'info'}),
    {...contentField(), validation: (rule) => rule.required().min(1)},
    settingsField,
  ],
  preview: {
    select: {label: 'label', content: 'content'},
    prepare: ({label, content}) => ({title: firstText(content) || 'Notice', subtitle: label || 'Notice'}),
  },
})
