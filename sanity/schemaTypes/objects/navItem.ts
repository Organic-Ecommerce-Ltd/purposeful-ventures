import {MenuIcon} from '@sanity/icons/Menu'
import {defineArrayMember, defineField, defineType} from 'sanity'
import {describeLink, isLinkComplete, linkPreviewSelection} from './link'

/**
 * A top-level header navigation item. Give it a link, or give it children to
 * turn it into a dropdown (the parent then only toggles the dropdown).
 */
export const navItem = defineType({
  name: 'navItem',
  title: 'Navigation item',
  type: 'object',
  icon: MenuIcon,
  fields: [
    defineField({name: 'label', type: 'string', validation: (rule) => rule.required()}),
    defineField({
      name: 'link',
      type: 'link',
      description: 'Leave empty when this item has dropdown items below.',
      validation: (rule) =>
        rule.custom((value, context) => {
          const children = (context.parent as {children?: unknown[]} | undefined)?.children
          if (children?.length) return true
          return isLinkComplete(value as Parameters<typeof isLinkComplete>[0])
            ? true
            : 'Add a link, or add dropdown items.'
        }),
    }),
    defineField({
      name: 'children',
      title: 'Dropdown items',
      type: 'array',
      of: [defineArrayMember({type: 'linkWithLabel'})],
    }),
  ],
  preview: {
    select: {title: 'label', children: 'children', ...linkPreviewSelection('link.')},
    prepare: ({title, children, ...link}) => ({
      title,
      subtitle: children?.length ? `Dropdown (${children.length})` : describeLink(link),
    }),
  },
})
