import {ImageIcon} from '@sanity/icons/Image'
import {defineField, defineType} from 'sanity'

/**
 * The image type to use everywhere on this site (post images, social share images, and any
 * future image blocks). Alt text is required: it is what search engines and screen readers
 * read, and the frontend's <SanityImage> relies on it.
 */
export const imageWithAlt = defineType({
  name: 'imageWithAlt',
  title: 'Image',
  type: 'image',
  icon: ImageIcon,
  options: {hotspot: true},
  fields: [
    defineField({
      name: 'alt',
      title: 'Alternative text',
      type: 'string',
      description:
        'Describe what the image shows, in a sentence. Used by search engines and screen readers. Avoid "image of...".',
      validation: (rule) =>
        rule.custom((alt, context) => {
          const hasImage = Boolean((context.parent as {asset?: unknown} | undefined)?.asset)
          if (!hasImage) return true
          if (!alt?.trim()) return 'Alternative text is required when an image is set.'
          return alt.length > 125
            ? {message: 'Alt text over ~125 characters is often cut off by screen readers.', level: 'warning'}
            : true
        }),
    }),
    defineField({
      name: 'caption',
      title: 'Caption',
      type: 'string',
      description: 'Optional. Shown under the image.',
    }),
    defineField({
      name: 'mobile',
      title: 'Mobile version',
      type: 'image',
      options: {hotspot: true},
      fieldset: 'mobile',
      description:
        'Optional. Shown on phones instead (screens under 768px wide), so a wide picture can be cropped for a tall screen. Choose the same image and crop it differently, or a different shot of the same subject: the alternative text describes both.',
      // A share image is never shown on the site, so it has no use for one.
      hidden: ({path}) => path[0] === 'seo',
    }),
  ],
  fieldsets: [{name: 'mobile', title: 'Mobile version', options: {collapsible: true, collapsed: true}}],
})
