import {ImageIcon} from '@sanity/icons/Image'
import {defineField, defineType} from 'sanity'

/** A share image is never shown on the page: it has no use for a phone version, a caption, fit or lazy loading. */
const isShareImage = ({path}: {path: readonly unknown[]}) => path[0] === 'seo'

/**
 * THE image type: every image on the site, on its own (post images, photos, logos, share images) or inside
 * `media`. A desktop image with its alt text, an optional image for phones, a caption, and two switches. The
 * site reads it with `responsiveImageFragment` (app/lib/sanity/fragments.ts) and draws it with <SanityImage>,
 * which applies Fit and Lazy load.
 */
export const responsiveImage = defineType({
  name: 'responsiveImage',
  title: 'Image',
  type: 'object',
  icon: ImageIcon,
  fields: [
    defineField({
      name: 'desktopImage',
      title: 'Desktop Image',
      type: 'image',
      options: {hotspot: true, collapsible: false},
      fields: [
        defineField({
          name: 'alt',
          title: 'Alternative text',
          type: 'string',
          description:
            'Describe what the image shows, in a sentence. Used by search engines and screen readers, and it describes the mobile image too. Avoid "image of...".',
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
      ],
    }),
    defineField({
      name: 'mobileImage',
      title: 'Mobile Image',
      type: 'image',
      description:
        'Add a separate mobile image if needed. Shown on phones (screens under 768px wide); the alternative text above describes both.',
      options: {hotspot: true},
      hidden: isShareImage,
    }),
    defineField({
      name: 'caption',
      title: 'Caption',
      type: 'string',
      description: 'Optional. Shown under the image.',
      hidden: isShareImage,
    }),
    defineField({
      name: 'fitImage',
      title: 'Fit Image',
      type: 'boolean',
      initialValue: true,
      description:
        'On: fills the shape the layout gives it, cropped around the focal point. Off: the whole image, inside that shape. Only matters where the layout fixes a shape, such as cards.',
      hidden: isShareImage,
    }),
    defineField({
      name: 'lazyLoad',
      title: 'Lazy Load Image',
      type: 'boolean',
      initialValue: true,
      description: 'Turn off for an image near the top of the page, so it loads straight away.',
      hidden: isShareImage,
    }),
  ],
  preview: {
    select: {media: 'desktopImage', alt: 'desktopImage.alt', caption: 'caption'},
    prepare: ({media, alt, caption}) => ({title: alt || 'Image', subtitle: caption, media}),
  },
})
