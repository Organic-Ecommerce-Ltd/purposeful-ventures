import {stegaClean} from '@sanity/client/stega'
import {MEDIA_KINDS, findOption} from '../../sanity/richTextOptions'
import type {MediaValue} from '~/lib/richtext'
import type {AspectRatio, ImageFit, ImageLayout} from '~/lib/sanity/image'
import {ResponsiveVideo} from './ResponsiveVideo'
import {SanityImage} from './SanityImage'

interface MediaProps {
  /** As `mediaFragment` returns it. Renders nothing without one. */
  media: MediaValue | null | undefined
  /** How wide it shows, for the image's `sizes`, and where its srcset stops unless `maxWidth` says. */
  layout: ImageLayout
  /** Where the image's srcset stops, in px, when the block knows it is narrower than `layout` says. */
  maxWidth?: number
  /** A shape the block fixes (hero 4:3, card 3:2). Without it, the image keeps the shape the editor cropped it to. */
  aspectRatio?: AspectRatio
  /** Hard-codes contain or cover for a block that needs one (the hero: cover). Without it, the editor's Fit applies. */
  fit?: ImageFit
  /** Fill the parent (which must be positioned and sized), cropped around the focal point, whatever its shape. */
  fill?: boolean
  /** The LCP image: load it first. */
  priority?: boolean
  /** Show the caption under it (default). */
  caption?: boolean
  className?: string
}

/**
 * THE media component: an image or a video, from the `media` type, each with its own version for phones. Every
 * block's image slot and media between paragraphs render through it. Anything else (an unknown kind, or media
 * from before the responsive types that hasn't been migrated) renders nothing.
 */
export function Media({
  media,
  layout,
  maxWidth,
  aspectRatio,
  fit,
  fill = false,
  priority = false,
  caption = true,
  className = '',
}: MediaProps) {
  if (!media) return null
  const kind = findOption(MEDIA_KINDS, media.kind ? stegaClean(media.kind) : 'image')
  if (kind === 'video') {
    return (
      <ResponsiveVideo
        video={media.video}
        layout={layout}
        aspectRatio={aspectRatio}
        fill={fill}
        className={className}
      />
    )
  }
  if (kind !== 'image') return null

  const captionText = caption ? media.image?.caption : undefined
  return (
    <SanityImage
      image={media.image}
      layout={layout}
      maxWidth={maxWidth}
      aspectRatio={fill ? undefined : aspectRatio}
      fill={fill}
      fit={fit}
      priority={priority}
      caption={captionText ?? false}
      figureClassName={className}
      className={`w-full ${captionText ? '' : className}`.trim()}
    />
  )
}
