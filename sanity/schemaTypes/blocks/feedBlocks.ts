import {DocumentsIcon} from '@sanity/icons/Documents'
import {StarIcon} from '@sanity/icons/Star'
import {UsersIcon} from '@sanity/icons/Users'
import {ImagesIcon} from '@sanity/icons/Images'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {
  FEED_LAYOUTS,
  FEED_SORTS,
  FEED_TYPES,
  ORGANISATION_TYPES,
  PEOPLE_GROUPS,
  SOURCES,
  studioList,
} from '../../richTextOptions'
import {contentField, firstText, settingsField} from './shared'

/**
 * The blocks that list content (B05, B06, B07, B13). Automatic ones fill themselves from the page's tags, so
 * editors don't hand-pick lists unless they choose to.
 */

type Parent = {source?: string} | undefined
const isChosen = ({parent}: {parent?: unknown}) => (parent as Parent)?.source === 'chosen'
const isAutomatic = ({parent}: {parent?: unknown}) => !isChosen({parent})

const radio = (options: readonly {title: string; value: string}[]) => ({
  list: studioList(options),
  layout: 'radio' as const,
  direction: 'horizontal' as const,
})

const sourceField = defineField({name: 'source', type: 'string', options: radio(SOURCES), initialValue: 'auto'})
const filtersField = defineField({
  name: 'filters',
  title: 'Only with these tags',
  type: 'array',
  of: [defineArrayMember({type: 'reference', to: [{type: 'tag'}]})],
  description: 'Leave empty to use the page’s own tags.',
  hidden: isChosen,
})
const limitField = defineField({
  name: 'limit',
  type: 'number',
  initialValue: 6,
  validation: (rule) => rule.min(1).max(24).integer(),
})
const viewAllField = defineField({name: 'viewAll', title: 'View all link', type: 'linkWithLabel'})

const preview = (subtitle: string) => ({
  select: {content: 'content'},
  prepare: ({content}: {content?: Parameters<typeof firstText>[0]}) => ({
    title: firstText(content) || subtitle,
    subtitle,
  }),
})

/** B05 Content feed: case studies, announcements, reports, organisations or posts, as a grid or a list. */
export const contentFeed = defineType({
  name: 'contentFeed',
  title: 'Content feed',
  type: 'object',
  icon: DocumentsIcon,
  fields: [
    contentField('Optional eyebrow and heading.'),
    defineField({
      name: 'docType',
      title: 'Show',
      type: 'string',
      options: {list: studioList(FEED_TYPES)},
      initialValue: 'caseStudy',
      validation: (rule) => rule.required(),
    }),
    defineField({name: 'layout', type: 'string', options: radio(FEED_LAYOUTS), initialValue: 'grid'}),
    sourceField,
    filtersField,
    defineField({name: 'sort', type: 'string', options: radio(FEED_SORTS), initialValue: 'newest', hidden: isChosen}),
    {...limitField, hidden: isChosen},
    defineField({
      name: 'items',
      title: 'Chosen',
      type: 'array',
      of: [defineArrayMember({type: 'reference', to: FEED_TYPES.map((type) => ({type: type.value}))})],
      hidden: isAutomatic,
    }),
    viewAllField,
    settingsField,
  ],
  preview: preview('Content feed'),
})

/** B06 Featured stories: one large case study and up to three smaller ones. */
export const featuredStories = defineType({
  name: 'featuredStories',
  title: 'Featured stories',
  type: 'object',
  icon: StarIcon,
  fields: [
    contentField('Optional eyebrow and heading.'),
    {...sourceField, description: 'Automatic picks the newest case study from each portfolio.'},
    defineField({name: 'featured', type: 'reference', to: [{type: 'caseStudy'}], hidden: isAutomatic}),
    defineField({
      name: 'more',
      title: 'More stories',
      type: 'array',
      of: [defineArrayMember({type: 'reference', to: [{type: 'caseStudy'}]})],
      validation: (rule) => rule.max(3).unique(),
      hidden: isAutomatic,
    }),
    viewAllField,
    settingsField,
  ],
  preview: preview('Featured stories'),
})

/** B07 Logo wall: supporters' logos. Only listed organisations are named; anonymised ones are counted. */
export const logoWall = defineType({
  name: 'logoWall',
  title: 'Logo wall',
  type: 'object',
  icon: ImagesIcon,
  fields: [
    contentField('Optional eyebrow, heading and a line naming the confidence funders place in us.'),
    sourceField,
    defineField({
      name: 'organisationType',
      title: 'Type',
      type: 'string',
      options: {list: studioList(ORGANISATION_TYPES)},
      hidden: isChosen,
    }),
    filtersField,
    defineField({
      name: 'items',
      title: 'Chosen',
      type: 'array',
      of: [defineArrayMember({type: 'reference', to: [{type: 'organisation'}]})],
      hidden: isAutomatic,
    }),
    defineField({name: 'showFilters', title: 'Show filters', type: 'boolean', initialValue: false}),
    {...limitField, initialValue: 12, validation: (rule) => rule.min(1).max(200).integer()},
    defineField({name: 'link', type: 'linkWithLabel'}),
    settingsField,
  ],
  preview: preview('Logo wall'),
})

/** B13 People grid: a team, with optional filter chips. Only people who have opted in are shown. */
export const peopleGrid = defineType({
  name: 'peopleGrid',
  title: 'People grid',
  type: 'object',
  icon: UsersIcon,
  fields: [
    contentField('Optional eyebrow and heading.'),
    defineField({
      name: 'groups',
      title: 'Teams',
      type: 'array',
      of: [{type: 'string'}],
      options: {list: studioList(PEOPLE_GROUPS), layout: 'grid'},
      description: 'Leave empty for everyone.',
    }),
    defineField({name: 'showFilter', title: 'Show team filter', type: 'boolean', initialValue: false}),
    defineField({
      name: 'portfolio',
      title: 'Only this portfolio',
      type: 'reference',
      to: [{type: 'tag'}],
      options: {filter: 'group == "portfolio"'},
    }),
    settingsField,
  ],
  preview: preview('People grid'),
})
