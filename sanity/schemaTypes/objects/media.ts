import {ImageIcon} from '@sanity/icons/Image'
import {defineField, defineType} from 'sanity'
import {MEDIA_KINDS, studioList} from '../../richTextOptions'

type MediaValue = {
  kind?: string
  image?: {desktopImage?: {asset?: unknown}}
  video?: {desktopVimeo?: string; desktopVideo?: {asset?: unknown}}
}
const kindOf = (parent: unknown) => (parent as MediaValue | undefined)?.kind ?? 'image'

/**
 * THE image and video component: every image or video slot in every block, and media between paragraphs in
 * rich text. An image (`responsiveImage`) or a video (`responsiveVideo`), each with its own version for phones.
 * Rendered by app/components/Media.tsx; query it with `mediaFragment`.
 */
export const media = defineType({
  name: 'media',
  title: 'Media',
  type: 'object',
  icon: ImageIcon,
  fields: [
    defineField({
      name: 'kind',
      title: 'Kind',
      type: 'string',
      options: {list: studioList(MEDIA_KINDS), layout: 'radio', direction: 'horizontal'},
      initialValue: 'image',
    }),
    defineField({
      name: 'image',
      title: 'Image',
      type: 'responsiveImage',
      // Always open: it is the only thing in the media besides the choice of kind.
      options: {collapsible: false},
      hidden: ({parent}) => kindOf(parent) !== 'image',
    }),
    defineField({
      name: 'video',
      title: 'Video',
      type: 'responsiveVideo',
      // Always open: it is the only thing in the media besides the choice of kind.
      options: {collapsible: false},
      hidden: ({parent}) => kindOf(parent) !== 'video',
    }),
  ],
  validation: (rule) =>
    rule.custom((value) => {
      const media = value as MediaValue | undefined
      if (!media) return true
      const kind = media.kind ?? 'image'
      if (kind === 'image' && !media.image?.desktopImage?.asset) return 'Choose an image.'
      if (kind === 'video' && !media.video?.desktopVimeo && !media.video?.desktopVideo?.asset) {
        return 'Add a desktop video: a Vimeo file link or a file.'
      }
      return true
    }),
  preview: {
    select: {
      kind: 'kind',
      image: 'image.desktopImage',
      alt: 'image.desktopImage.alt',
      overlay: 'video.overlayImage.desktopImage',
      overlayAlt: 'video.overlayImage.desktopImage.alt',
    },
    prepare: ({kind, image, alt, overlay, overlayAlt}) => {
      const isVideo = kind === 'video'
      return {
        title: (isVideo ? overlayAlt : alt) || 'Media',
        subtitle: MEDIA_KINDS.find((option) => option.value === (kind ?? 'image'))?.title,
        media: isVideo ? overlay : image,
      }
    },
  },
})
