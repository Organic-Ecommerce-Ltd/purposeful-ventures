import {stegaClean} from '@sanity/client/stega'
import {useEffect, useRef, useState} from 'react'
import {MEDIA_KINDS, pickOption} from '../../sanity/richTextOptions'
import type {MediaValue} from '~/lib/richtext'
import {type AspectRatio, type ImageFit, type ImageLayout, imageDisplayProps, urlFor} from '~/lib/sanity/image'
import {SanityImage} from './SanityImage'
import {VideoEmbed} from './VideoEmbed'

interface MediaProps {
  /** As `mediaFragment` returns it. Renders nothing without one. */
  media: MediaValue | null | undefined
  /** How wide it shows, for the image's `sizes`, and where its srcset stops unless `maxWidth` says. */
  layout: ImageLayout
  /** Where the image's srcset stops, in px, when the block knows it is narrower than `layout` says. */
  maxWidth?: number
  /** A shape the block fixes (hero 4:3, person 1:1). Without it, the editor's choice (`display`) applies. */
  aspectRatio?: AspectRatio
  /** Hard-codes contain or cover for a block that needs one (the hero: cover). Without it, the editor's choice applies. */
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
 * THE media component: an image, a looping video, or a YouTube or Vimeo video, from the `media` type. Every
 * block's image slot and media between paragraphs render through it.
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
  const kind = pickOption(MEDIA_KINDS, media.kind ? stegaClean(media.kind) : media.kind, 'image')
  const display = imageDisplayProps(media.display)
  const shape = aspectRatio ?? display.aspectRatio
  const captionText = caption ? media.caption : undefined

  if (kind === 'embed') {
    return <VideoEmbed url={media.url} title={media.title} caption={captionText} className={className} />
  }
  if (kind === 'loop' && media.video?.url) {
    return <LoopingVideo media={media} aspectRatio={shape} fill={fill} caption={captionText} className={className} />
  }
  return (
    <SanityImage
      image={media.image}
      layout={layout}
      maxWidth={maxWidth}
      aspectRatio={fill ? undefined : shape}
      fill={fill}
      fit={fit ?? display.fit}
      priority={priority}
      caption={captionText}
      figureClassName={className}
      className={`w-full ${captionText ? '' : className}`.trim()}
    />
  )
}

/** One number for a `style` aspect ratio: the phone shape wins below md only in images, so a video uses its main shape. */
const ratioNumber = (ratio: AspectRatio | undefined) =>
  typeof ratio === 'number' ? ratio : (ratio?.md ?? ratio?.base ?? undefined)

/**
 * A short video that loops, muted, like a moving image. It starts once it can play and nobody has asked for less
 * motion, and has a pause control (WCAG 2.2.2). Its image is the poster.
 */
function LoopingVideo({
  media,
  aspectRatio,
  fill,
  caption,
  className,
}: {
  media: MediaValue
  aspectRatio?: AspectRatio
  fill: boolean
  caption?: string | null
  className: string
}) {
  const video = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const element = video.current
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    element.play().then(
      () => setPlaying(true),
      () => setPlaying(false),
    )
  }, [])

  const toggle = () => {
    const element = video.current
    if (!element) return
    if (element.paused)
      element.play().then(
        () => setPlaying(true),
        () => setPlaying(false),
      )
    else {
      element.pause()
      setPlaying(false)
    }
  }

  const ratio = ratioNumber(aspectRatio)
  const poster = media.image?.asset ? urlFor(media.image).width(1600).auto('format').url() : undefined
  const label = media.title ? stegaClean(media.title) : 'video'

  return (
    <figure className={fill ? `absolute inset-0 ${className}` : className}>
      <div
        className={`relative overflow-hidden bg-surface ${fill ? 'size-full' : ''}`}
        style={ratio && !fill ? {aspectRatio: ratio} : undefined}
      >
        <video
          ref={video}
          src={stegaClean(media.video?.url ?? '')}
          poster={poster}
          muted
          loop
          playsInline
          preload="metadata"
          aria-label={label}
          className="size-full object-cover"
        />
        <button
          type="button"
          onClick={toggle}
          className="absolute bottom-3 right-3 bg-foreground/80 px-3 py-1.5 text-sm font-semibold text-background hover:bg-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          {playing ? 'Pause' : 'Play'}
          <span className="sr-only"> {label}</span>
        </button>
      </div>
      {caption ? <figcaption className="mt-3 type-small text-muted">{caption}</figcaption> : null}
    </figure>
  )
}
