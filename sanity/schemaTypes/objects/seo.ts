import {SearchIcon} from '@sanity/icons/Search'
import {defineField, defineType} from 'sanity'

export const seo = defineType({
  name: 'seo',
  title: 'SEO',
  type: 'object',
  icon: SearchIcon,
  fields: [
    defineField({
      name: 'title',
      title: 'SEO title',
      type: 'string',
      description: 'Shown in browser tabs and search results. Defaults to the document title.',
      validation: (rule) => rule.max(70).warning('Titles over ~60 characters are usually truncated.'),
    }),
    defineField({
      name: 'description',
      title: 'Meta description',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.max(160).warning('Descriptions over ~155 characters are usually truncated.'),
    }),
    defineField({
      name: 'image',
      title: 'Social share image',
      type: 'responsiveImage',
      description:
        'Shown when the page is shared (Open Graph / X cards). 1200 × 630 works best. Posts fall back to their main image.',
    }),
    defineField({
      name: 'noIndex',
      title: 'Hide from search engines and site search',
      type: 'boolean',
      description:
        'Asks Google and other search engines not to list this page, and leaves it out of the sitemap and the site’s own search. Anyone with the address can still open it, and links to it still work. Pages under it are not hidden.',
      initialValue: false,
    }),
  ],
})
