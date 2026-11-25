import {ImageIcon} from '@sanity/icons/Image'
import {defineField, defineType} from 'sanity'
import {MEDIA_KINDS, studioList} from '../../richTextOptions'
import {parseVideo} from '../../video'

type MediaValue = {kind?: string; image?: {asset?: unknown}; video?: {asset?: unknown}; url?: string}
const kindOf = (parent: unknown) => (parent as MediaValue | undefined)?.kind ?? 'image'

/**
 * THE image and video component: every image or video slot in every block, and media between paragraphs in
 * rich text. An image, a looping video (muted, with a pause control, its image as the poster), or a YouTube or
 * Vimeo video. Rendered by app/components/Media.tsx; query it with `mediaFragment`.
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
      type: 'imageWithAlt',
      description: 'For a looping video, the still shown before it plays and to anyone who prefers less motion.',
      hidden: ({parent}) => kindOf(parent) === 'embed',
    }),
    defineField({
      name: 'video',
      title: 'Video file',
      type: 'file',
      options: {accept: 'video/mp4,video/webm'},
      description: 'A short MP4, without sound: it loops, muted.',
      hidden: ({parent}) => kindOf(parent) !== 'loop',
    }),
    defineField({
      name: 'url',
      title: 'YouTube or Vimeo link',
      type: 'url',
      hidden: ({parent}) => kindOf(parent) !== 'embed',
      validation: (rule) =>
        rule.custom((value) =>
          !value || parseVideo(value) ? true : 'Use a YouTube or Vimeo link, e.g. https://www.youtube.com/watch?v=...',
        ),
    }),
    defineField({
      name: 'title',
      title: 'Video title',
      type: 'string',
      description: 'Describes the video for screen readers.',
      hidden: ({parent}) => kindOf(parent) === 'image',
    }),
    defineField({name: 'caption', type: 'string', description: 'Optional. Shown under the media.'}),
    defineField({name: 'display', title: 'Shape', type: 'imageDisplay'}),
  ],
  validation: (rule) =>
    rule.custom((value) => {
      const media = value as MediaValue | undefined
      if (!media) return true
      const kind = media.kind ?? 'image'
      if (kind === 'image' && !media.image?.asset) return 'Choose an image.'
      if (kind === 'loop' && !media.video?.asset) return 'Upload a video file.'
      if (kind === 'loop' && !media.image?.asset) return 'Choose an image to show before the video plays.'
      if (kind === 'embed' && !media.url) return 'Add a YouTube or Vimeo link.'
      return true
    }),
  preview: {
    select: {kind: 'kind', image: 'image', alt: 'image.alt', title: 'title', url: 'url'},
    prepare: ({kind, image, alt, title, url}) => ({
      title: (kind === 'image' ? alt : title) || (kind === 'embed' ? url : undefined) || 'Media',
      subtitle: MEDIA_KINDS.find((option) => option.value === (kind ?? 'image'))?.title,
      media: image,
    }),
  },
})
