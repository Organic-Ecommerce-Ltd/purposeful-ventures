import {LinkIcon} from '@sanity/icons/Link'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {LINK_HELP, LINK_TYPES, validateAnchor, validateLink, validatePhone, type LinkType} from '../../linkRule'
import {LINKABLE_TYPES} from '../../pagePaths'
import {LINK_STYLES, studioList} from '../../richTextOptions'

/**
 * THE LINK: where something goes, and nothing about how it looks. Menus, buttons, calls to action,
 * redirects and links in rich text all use it, and dress it up themselves: a button adds a label and a
 * button style, a link in text adds underline or bold (`linkAnnotation` below), a menu item adds a label.
 *
 * Editors choose what it points to (LINK_TYPES in ../../linkRule.ts):
 *  - a page or post, by reference, so it follows the page when it moves, optionally to a section of it
 *  - a web address, a path on this site, or #a-section of this page
 *  - an email address (with an optional subject) or a phone number, written as people write them
 *  - a file to download
 * The site resolves it with `linkFragment` (app/lib/sanity/fragments.ts) and renders it with
 * <SmartLink link={...}> (app/components/SmartLink.tsx).
 */

/** A link as stored. */
export type LinkValue =
  | {
      linkType?: LinkType | string
      internal?: {_ref?: string}
      url?: string
      email?: string
      phone?: string
      file?: {asset?: {_ref?: string}}
    }
  | undefined

/** True when the link points somewhere. For validation where a link is required. */
export function isLinkComplete(link: LinkValue): boolean {
  switch (link?.linkType ?? 'internal') {
    case 'internal':
      return Boolean(link?.internal?._ref)
    case 'url':
      return Boolean(link?.url)
    case 'email':
      return Boolean(link?.email)
    case 'phone':
      return Boolean(link?.phone)
    case 'file':
      return Boolean(link?.file?.asset?._ref)
    default:
      return false
  }
}

/** For a Studio `rule.custom(...)` on a field that must link somewhere. */
export const requireLink = (value: unknown) =>
  isLinkComplete(value as LinkValue) ? true : 'Choose where this links to.'

/** Shows a field only for some kinds of link. */
const onlyFor =
  (...types: LinkType[]) =>
  ({parent}: {parent?: {linkType?: string}}) =>
    !types.includes((parent?.linkType ?? 'internal') as LinkType)

const linkFields = [
  defineField({
    name: 'linkType',
    title: 'Link to',
    type: 'string',
    options: {list: LINK_TYPES.map(({title, value}) => ({title, value})), layout: 'radio', direction: 'horizontal'},
    initialValue: 'internal',
  }),
  defineField({
    name: 'internal',
    title: 'Page or post',
    type: 'reference',
    to: LINKABLE_TYPES.map((type) => ({type})),
    options: {disableNew: true},
    hidden: onlyFor('internal'),
  }),
  defineField({
    name: 'anchor',
    title: 'Section (optional)',
    type: 'string',
    description:
      'Jump to a heading on that page: its id, the part of the address after #. A heading “Our team” is our-team.',
    validation: (rule) => rule.custom(validateAnchor),
    hidden: onlyFor('internal'),
  }),
  defineField({
    name: 'url',
    title: 'Address',
    type: 'string',
    description: `Use ${LINK_HELP}`,
    validation: (rule) => rule.custom(validateLink),
    hidden: onlyFor('url'),
  }),
  defineField({
    name: 'email',
    title: 'Email address',
    type: 'string',
    validation: (rule) => rule.email(),
    hidden: onlyFor('email'),
  }),
  defineField({
    name: 'subject',
    title: 'Subject (optional)',
    type: 'string',
    description: 'Filled in for the visitor when their email opens.',
    hidden: onlyFor('email'),
  }),
  defineField({
    name: 'phone',
    title: 'Phone number',
    type: 'string',
    description: 'As people write it, such as +44 20 7946 0000.',
    validation: (rule) => rule.custom(validatePhone),
    hidden: onlyFor('phone'),
  }),
  defineField({
    name: 'file',
    title: 'File',
    type: 'file',
    description: 'Visitors download it, with its original file name.',
    hidden: onlyFor('file'),
  }),
  defineField({
    name: 'newTab',
    title: 'Open in a new tab',
    type: 'boolean',
    initialValue: false,
    hidden: onlyFor('url', 'file'),
  }),
]

/** Fields a preview selects to describe a link, under `prefix` (such as `link.`). */
export const linkPreviewSelection = (prefix = '') => ({
  linkType: `${prefix}linkType`,
  internalTitle: `${prefix}internal.title`,
  url: `${prefix}url`,
  email: `${prefix}email`,
  phone: `${prefix}phone`,
  fileName: `${prefix}file.asset.originalFilename`,
})

/** A line describing where a link goes, for previews: the page's title, the address, the number... */
export function describeLink(selection: Record<string, unknown>): string {
  const pick = (key: string) => (typeof selection[key] === 'string' ? (selection[key] as string) : undefined)
  switch (pick('linkType') ?? 'internal') {
    case 'internal':
      return pick('internalTitle') ?? 'No page chosen'
    case 'url':
      return pick('url') ?? 'No address'
    case 'email':
      return pick('email') ?? 'No email address'
    case 'phone':
      return pick('phone') ?? 'No phone number'
    case 'file':
      return pick('fileName') ?? 'No file'
    default:
      return ''
  }
}

export const link = defineType({
  name: 'link',
  title: 'Link',
  type: 'object',
  icon: LinkIcon,
  fields: linkFields,
  preview: {
    select: linkPreviewSelection(),
    prepare: (selection) => ({
      title: describeLink(selection),
      subtitle: LINK_TYPES.find((type) => type.value === (selection.linkType ?? 'internal'))?.title,
    }),
  },
})

/** A visible label plus a link. Used for menu items in a dropdown, the header CTA and the footer CTA. */
export const linkWithLabel = defineType({
  name: 'linkWithLabel',
  title: 'Link with label',
  type: 'object',
  icon: LinkIcon,
  fields: [
    defineField({name: 'label', type: 'string', validation: (rule) => rule.required()}),
    defineField({name: 'link', type: 'link', validation: (rule) => rule.custom(requireLink)}),
  ],
  preview: {
    select: {title: 'label', ...linkPreviewSelection('link.')},
    prepare: ({title, ...selection}) => ({title, subtitle: describeLink(selection)}),
  },
})

/**
 * A link on words in rich text: the link's own fields, plus how it looks in the text. Used by every
 * rich text in the schema (../richText.ts, and the callout body in richTextObjects.ts).
 */
export const linkAnnotation = defineArrayMember({
  name: 'link',
  title: 'Link',
  type: 'object',
  icon: LinkIcon,
  fields: [
    ...linkFields,
    defineField({
      name: 'style',
      title: 'Looks',
      type: 'string',
      options: {list: studioList(LINK_STYLES), layout: 'radio', direction: 'horizontal'},
      initialValue: 'underline',
    }),
  ],
  validation: (rule) => rule.custom(requireLink),
})
