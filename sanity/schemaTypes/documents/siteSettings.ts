import {CogIcon} from '@sanity/icons/Cog'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {SITE_NAME, SITE_SETTINGS_TYPE} from '../../siteConfig'

/** A singleton (see SINGLETON_TYPES in siteConfig.ts): the desk structure and document actions keep it to one. */
export const siteSettings = defineType({
  name: SITE_SETTINGS_TYPE,
  title: 'Site settings',
  type: 'document',
  icon: CogIcon,
  groups: [
    {name: 'general', title: 'General', default: true},
    {name: 'header', title: 'Header'},
    {name: 'footer', title: 'Footer'},
  ],
  fields: [
    defineField({
      name: 'title',
      title: 'Site title',
      type: 'string',
      group: 'general',
      description: 'Shown as the logo text and appended to page titles.',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'headerNav',
      title: 'Header navigation',
      type: 'array',
      group: 'header',
      of: [defineArrayMember({type: 'navItem'})],
    }),
    defineField({
      name: 'headerCta',
      title: 'Header call to action',
      type: 'linkWithLabel',
      group: 'header',
    }),
    defineField({
      name: 'footer',
      type: 'object',
      group: 'footer',
      options: {collapsible: false},
      fields: [
        defineField({
          name: 'ctaHeading',
          title: 'Closing call to action: heading',
          type: 'string',
        }),
        defineField({
          name: 'ctaLink',
          title: 'Closing call to action: link',
          type: 'linkWithLabel',
        }),
        defineField({
          name: 'locations',
          title: 'Locations',
          type: 'array',
          of: [defineArrayMember({type: 'string'})],
          description: 'Shown as one line, separated by dots.',
        }),
        defineField({
          name: 'socialLinks',
          title: 'Social links',
          type: 'array',
          of: [defineArrayMember({type: 'socialLink'})],
        }),
        defineField({
          name: 'copyright',
          title: 'Copyright text',
          type: 'string',
          description: `Shown after "© {current year}",e.g. "${SITE_NAME}. All rights reserved."`,
        }),
        defineField({
          name: 'privacyPage',
          title: 'Privacy policy page',
          type: 'reference',
          to: [{type: 'page'}],
        }),
      ],
    }),
  ],
  preview: {select: {title: 'title'}, prepare: ({title}) => ({title: title ?? 'Site settings'})},
})
