import {ComposeIcon} from '@sanity/icons/Compose'
import {defineField, defineType} from 'sanity'
import {tagsField} from '../objects/tags'
import {postSlugField} from '../slug'

export const post = defineType({
  name: 'post',
  title: 'Post',
  type: 'document',
  icon: ComposeIcon,
  fields: [
    defineField({name: 'title', type: 'string', validation: (rule) => rule.required()}),
    postSlugField,
    defineField({
      name: 'publishedAt',
      title: 'Published at',
      type: 'datetime',
      initialValue: () => new Date().toISOString(),
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'excerpt',
      type: 'text',
      rows: 3,
      description: 'Shown on the blog index and used as the default meta description.',
      validation: (rule) => rule.max(240),
    }),
    defineField({
      name: 'mainImage',
      title: 'Main image',
      type: 'responsiveImage',
      description: 'Shown at the top of the post and on the blog index. Also the default share image.',
    }),
    defineField({name: 'body', type: 'richText'}),
    tagsField,
    defineField({name: 'seo', type: 'seo'}),
  ],
  orderings: [
    {
      title: 'Newest first',
      name: 'publishedAtDesc',
      by: [{field: 'publishedAt', direction: 'desc'}],
    },
  ],
  preview: {
    select: {title: 'title', publishedAt: 'publishedAt', media: 'mainImage.desktopImage'},
    prepare: ({title, publishedAt, media}) => ({
      title,
      subtitle: publishedAt ? new Date(publishedAt).toLocaleDateString('en-GB') : 'Unpublished',
      media,
    }),
  },
})
