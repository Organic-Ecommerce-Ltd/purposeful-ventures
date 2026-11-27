import {ImageIcon} from '@sanity/icons/Image'
import {defineField, defineType} from 'sanity'
import {isInHiddenMediaPart, isInsideType} from './whereInDocument'

type Where = {path: readonly unknown[]; document?: unknown}

/** A share image is never shown on the page: it has no use for a phone version, a caption, fit or lazy loading. */
const isShareImage = ({path}: Where) => path[0] === 'seo'

/** A video's overlay image always fills the video and has no caption. */
const isOverlay = ({path}: Where) => path.includes('overlayImage')

/**
 * Where the block decides the fit, Fit Image would do nothing: a logo always sits whole, and the hero and a video's
 * overlay always fill.
 */
const blockDecidesFit = (where: Where) =>
  isShareImage(where) ||
  isOverlay(where) ||
  where.path[0] === 'logo' ||
  isInsideType(where.path, where.document, 'hero')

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
              // Left behind in the half of a media its kind hides: the editor can't see it to fix it.
              if (isInHiddenMediaPart(context.path, context.document)) return true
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
      hidden: (where) => isShareImage(where) || isOverlay(where),
    }),
    defineField({
      name: 'fitImage',
      title: 'Fit Image',
      type: 'boolean',
      initialValue: true,
      description:
        'On: fills the shape the layout gives it, cropped around the focal point. Off: the whole image, inside that shape. Only matters where the layout fixes a shape, such as cards.',
      hidden: blockDecidesFit,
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
