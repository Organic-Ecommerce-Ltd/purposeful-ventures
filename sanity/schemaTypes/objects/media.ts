import {ImageIcon} from '@sanity/icons/Image'
import {defineField, defineType} from 'sanity'
import {MEDIA_KINDS, studioList} from '../../richTextOptions'

type MediaValue = {
  kind?: string
  image?: {desktopImage?: {asset?: unknown}; mobileImage?: {asset?: unknown}; caption?: string}
  video?: {desktopVimeo?: string; desktopVideo?: {asset?: unknown}}
}
const kindOf = (parent: unknown) => (parent as MediaValue | undefined)?.kind ?? 'image'

/**
 * Untouched media counts as empty: the Studio fills in its kind and switches by itself. A field's own validation
 * replaces the type's, so a block that needs media passes `required`.
 */
export function validateMedia(value: unknown, {required = false}: {required?: boolean} = {}): true | string {
  const media = value as MediaValue | undefined
  if (kindOf(media) === 'video') {
    return media?.video?.desktopVimeo || media?.video?.desktopVideo?.asset
      ? true
      : 'Add a desktop video: a Vimeo file link or a file.'
  }
  const {desktopImage, mobileImage, caption} = media?.image ?? {}
  if (desktopImage?.asset) return true
  return required || mobileImage?.asset || caption?.trim() ? 'Choose a desktop image.' : true
}

/**
 * The one image-or-video slot, for every block and rich text. Rendered by app/components/Media.tsx; query it with
 * `mediaFragment`.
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
  validation: (rule) => rule.custom((value) => validateMedia(value)),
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
