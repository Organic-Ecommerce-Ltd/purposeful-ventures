import {stegaClean} from '@sanity/client/stega'
import {type CSSProperties, useEffect, useRef, useState} from 'react'
import {BREAKPOINTS} from '~/lib/layout'
import type {VideoValue} from '~/lib/richtext'
import {
  type AspectRatio,
  croppedSize,
  type ImageLayout,
  MOBILE_IMAGE_UNTIL,
  type SanityImageData,
} from '~/lib/sanity/image'
import {SanityImage} from './SanityImage'

interface ResponsiveVideoProps {
  /** As `responsiveVideoFragment` returns it. Renders nothing without a video to play. */
  video: VideoValue | null | undefined
  /** How wide it shows, for the overlay image's `sizes`. */
  layout?: ImageLayout
  /** A shape the block fixes. Without it, the overlay image's shape, or else the video's own. */
  aspectRatio?: AspectRatio
  /** Fill the parent (which must be positioned and sized). */
  fill?: boolean
  className?: string
}

/** Phones get the mobile video below the point where phones get mobile images. */
const PHONES = `(max-width: ${BREAKPOINTS[MOBILE_IMAGE_UNTIL] - 1}px)`

const clean = (value: string | null | undefined) => (value ? stegaClean(value).trim() : '')

/**
 * The box takes the overlay image's shape on phones and on larger screens, as the image itself would. Literal so
 * Tailwind sees it.
 */
const PHONE_SHAPE_CLASSES = 'aspect-(--ratio-phone) md:aspect-(--ratio)'

/** Width / height of an image as the editor cropped it. */
const shapeOf = (image: SanityImageData | null | undefined) => {
  const size = image?.asset ? croppedSize(image) : null
  return size ? size.width / size.height : undefined
}

/** One number for a CSS aspect ratio: a block's shape for larger screens, if it gives one per breakpoint. */
const ratioNumber = (ratio: AspectRatio | undefined) =>
  typeof ratio === 'number' ? ratio : (ratio?.[MOBILE_IMAGE_UNTIL] ?? ratio?.base ?? undefined)

/**
 * A video that plays like a moving image: muted, looping and inline, starting once it can unless the visitor
 * prefers less motion, with a Play/Pause control (WCAG 2.2.2). Phones get the mobile video and larger screens the
 * desktop one, and only that file downloads; with one video, it plays everywhere. The overlay image shows until
 * the video plays, and stays for anyone who prefers less motion.
 */
export function ResponsiveVideo({
  video,
  layout = 'full',
  aspectRatio,
  fill = false,
  className = '',
}: ResponsiveVideoProps) {
  const element = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)

  const play = () =>
    element.current?.play().then(
      () => setPlaying(true),
      () => setPlaying(false),
    )

  useEffect(() => {
    if (!element.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    play()
  }, [])

  const desktop = clean(video?.desktop)
  const mobile = clean(video?.mobile)
  if (!desktop && !mobile) return null

  const toggle = () => {
    if (!element.current) return
    if (element.current.paused) play()
    else {
      element.current.pause()
      setPlaying(false)
    }
  }

  const overlay = video?.overlayImage?.asset ? video.overlayImage : null
  const fixed = ratioNumber(aspectRatio)
  const ratio = fixed ?? shapeOf(overlay)
  // Where the block fixes no shape, phones get the mobile overlay's shape, as they get the mobile video.
  const phoneRatio = fixed === undefined && desktop && mobile ? shapeOf(overlay?.mobile as SanityImageData) : undefined
  const shape =
    fill || !ratio
      ? {}
      : phoneRatio && phoneRatio !== ratio
        ? {className: PHONE_SHAPE_CLASSES, style: {'--ratio-phone': phoneRatio, '--ratio': ratio} as CSSProperties}
        : {style: {aspectRatio: ratio}}
  const label = clean(overlay?.alt) || 'Video'

  return (
    <div
      className={`overflow-hidden bg-surface ${fill ? 'absolute inset-0 size-full' : 'relative'} ${shape.className ?? ''} ${className}`
        .replace(/\s+/g, ' ')
        .trim()}
      style={shape.style}
    >
      <video
        ref={element}
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={label}
        className={ratio || fill ? 'absolute inset-0 size-full object-cover' : 'block h-auto w-full'}
      >
        {desktop && mobile ? <source media={PHONES} src={mobile} type="video/mp4" /> : null}
        <source src={desktop || mobile} type="video/mp4" />
      </video>
      {overlay ? (
        <div
          aria-hidden={playing}
          className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${playing ? 'opacity-0' : ''}`}
        >
          <SanityImage image={overlay} layout={layout} fill caption={false} fit="cover" />
        </div>
      ) : null}
      <button
        type="button"
        onClick={toggle}
        className="absolute bottom-3 right-3 bg-foreground/80 px-3 py-1.5 text-sm font-semibold text-background hover:bg-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
      >
        {playing ? 'Pause' : 'Play'}
        <span className="sr-only"> {label}</span>
      </button>
    </div>
  )
}
