import {getExtension} from '@sanity/asset-utils'
import {PlayIcon} from '@sanity/icons/Play'
import {defineField, defineType, type ValidationContext} from 'sanity'
import {isInHiddenMediaPart} from './whereInDocument'

const VIDEO_EXTENSIONS = new Set(['mp4', 'm4v'])

/** A video upload must be an MP4 or M4V: the formats every browser plays in a plain `<video>`. */
export function validateVideoFile(value: FileValue | undefined): true | string {
  const ref = value?.asset?._ref
  if (!ref) return true
  let extension: string
  try {
    extension = getExtension(ref)
  } catch {
    // Not a file reference we can read: nothing to say about its format.
    return true
  }
  return VIDEO_EXTENSIONS.has(extension.toLowerCase()) ? true : 'Video must be an MP4 or M4V file.'
}

/**
 * A Vimeo link must be Vimeo's file link (from a video's settings, under Video file links), which plays in a
 * plain `<video>` like an upload. A vimeo.com page address only works in Vimeo's own player.
 */
export function validateVimeoFileLink(value: string | undefined): true | string {
  if (!value) return true
  const message = 'Use Vimeo’s file link (in the video’s settings, under Video file links), not the page address.'
  let url: URL
  try {
    url = new URL(value.trim())
  } catch {
    return message
  }
  const isFileLink =
    url.protocol === 'https:' &&
    url.hostname === 'player.vimeo.com' &&
    (url.pathname.startsWith('/progressive_redirect/') || url.pathname.startsWith('/external/'))
  return isFileLink ? true : message
}

type FileValue = {asset?: {_ref?: string}}

/** Left behind in a media switched to Image: the editor can't see it to fix it. */
const isHidden = (context: ValidationContext) => isInHiddenMediaPart(context.path, context.document)

type VideoValue = {
  desktopVimeo?: string
  desktopVideo?: FileValue
  mobileVimeo?: string
  mobileVideo?: FileValue
}

/**
 * A video for desktop and, optionally, one for phones: each a Vimeo file link or an MP4/M4V upload. It plays like
 * a moving image (muted, looping, with a pause control), the overlay image showing until it plays. Inside
 * `media`, which requires the desktop source; the site plays it with <ResponsiveVideo>.
 */
export const responsiveVideo = defineType({
  icon: PlayIcon,
  name: 'responsiveVideo',
  title: 'Desktop & Mobile Videos',
  type: 'object',
  options: {collapsible: true},
  fields: [
    defineField({
      name: 'desktopVimeo',
      title: 'Desktop Vimeo',
      type: 'url',
      description: 'Vimeo’s file link for the video, or upload a file below.',
      validation: (rule) =>
        rule.custom((value: string | undefined, context) => (isHidden(context) ? true : validateVimeoFileLink(value))),
    }),
    defineField({
      name: 'desktopVideo',
      title: 'Desktop Video File',
      type: 'file',
      options: {accept: 'video/mp4,.m4v'},
      validation: (rule) =>
        rule.custom((value, context) => (isHidden(context) ? true : validateVideoFile(value as FileValue | undefined))),
    }),
    defineField({
      name: 'mobileVimeo',
      title: 'Mobile Vimeo',
      type: 'url',
      description: 'Optional. Played on phones (screens under 768px wide) instead.',
      validation: (rule) =>
        rule.custom((value: string | undefined, context) => (isHidden(context) ? true : validateVimeoFileLink(value))),
    }),
    defineField({
      name: 'mobileVideo',
      title: 'Mobile Video File',
      type: 'file',
      options: {accept: 'video/mp4,.m4v'},
      validation: (rule) =>
        rule.custom((value, context) => (isHidden(context) ? true : validateVideoFile(value as FileValue | undefined))),
    }),
    defineField({
      name: 'overlayImage',
      title: 'Overlay Image',
      type: 'responsiveImage',
      description:
        'Shown until the video plays, and instead of it for anyone who prefers less motion. Its alternative text names the video.',
    }),
  ],
  validation: (rule) =>
    rule.custom((value, context) => {
      const video = value as VideoValue | undefined
      if (!video || isHidden(context)) return true
      const both = (link?: string, file?: FileValue) => Boolean(link && file?.asset)
      return both(video.desktopVimeo, video.desktopVideo) || both(video.mobileVimeo, video.mobileVideo)
        ? {message: 'Both a link and a file: the file plays.', level: 'warning'}
        : true
    }),
  preview: {
    select: {media: 'overlayImage.desktopImage', alt: 'overlayImage.desktopImage.alt'},
    prepare: ({media, alt}) => ({title: alt || 'Video', subtitle: 'Video', media}),
  },
})
