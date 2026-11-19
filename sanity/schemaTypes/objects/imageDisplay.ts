import {CropIcon} from '@sanity/icons/Crop'
import {defineField, defineType} from 'sanity'
import {IMAGE_FITS, IMAGE_RATIOS, studioList} from '../../richTextOptions'

/**
 * How an image is shown: its shape, on phones and larger screens, and whether it fills the shape or
 * sits inside it. Separate from the image on purpose: a block that wants editors to choose puts a field
 * of this type next to its image; one that knows the shape it needs doesn't. The site turns it into
 * <SanityImage> props with `imageDisplayProps` (app/lib/sanity/image.ts).
 */
export const imageDisplay = defineType({
  name: 'imageDisplay',
  title: 'Image display',
  type: 'object',
  icon: CropIcon,
  options: {collapsible: true, collapsed: true},
  fields: [
    defineField({
      name: 'aspectRatio',
      title: 'Shape',
      type: 'string',
      options: {list: studioList(IMAGE_RATIOS)},
      initialValue: 'original',
    }),
    defineField({
      name: 'mobileAspectRatio',
      title: 'Shape on phones (optional)',
      type: 'string',
      description: 'A different shape on screens under 768px wide. Leave empty to use the shape above.',
      options: {list: studioList(IMAGE_RATIOS)},
    }),
    defineField({
      name: 'fit',
      title: 'Fit',
      type: 'string',
      options: {list: studioList(IMAGE_FITS), layout: 'radio'},
      initialValue: 'cover',
      // Only a chosen shape can be filled or fitted into.
      hidden: ({parent}) =>
        (parent?.aspectRatio ?? 'original') === 'original' && (parent?.mobileAspectRatio ?? 'original') === 'original',
    }),
  ],
  preview: {
    select: {aspectRatio: 'aspectRatio', fit: 'fit'},
    prepare: ({aspectRatio, fit}) => ({
      title: IMAGE_RATIOS.find((ratio) => ratio.value === (aspectRatio ?? 'original'))?.title,
      subtitle: fit === 'contain' ? 'Contain' : 'Cover',
    }),
  },
})
