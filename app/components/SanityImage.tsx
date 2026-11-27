import {stegaClean} from '@sanity/client/stega'
import type {ComponentProps, CSSProperties, ReactNode} from 'react'
import {preload} from 'react-dom'
import {BREAKPOINTS} from '~/lib/layout'
import {slugify} from '../../sanity/slugify'
import {useDraftMode} from '~/lib/sanity/draftMode'
import {
  buildSources,
  focalPoint,
  frameAt,
  frameMedia,
  imageFrames,
  layoutMaxWidth,
  resolveSizes,
  type AspectRatio,
  type ImageFit,
  type ImageLayout,
  type SanityImageData,
} from '~/lib/sanity/image'

type NativeImgProps = Omit<
  ComponentProps<'img'>,
  'src' | 'srcSet' | 'sizes' | 'alt' | 'width' | 'height' | 'loading' | 'fetchPriority' | 'children'
>

/**
 * Say how wide the image is displayed: `layout` for this site's common cases (it fills in `sizes`),
 * or `sizes` for anything else. One of the two is required: without it the browser assumes the image
 * is full width and downloads a larger file than it needs.
 */
type SizeProps =
  | {
      /** `full`, `container`, `prose`, `half`, `third`, `quarter`, or `{width: 96}` for a fixed size. */
      layout: ImageLayout
      sizes?: never
    }
  | {
      /** A CSS `sizes` value, e.g. `(min-width: 1024px) 50vw, 100vw`. */
      sizes: string
      layout?: never
    }

type SanityImageProps = NativeImgProps &
  SizeProps & {
    /** A `responsiveImage` as returned by `responsiveImageFragment`. Renders nothing if there is no image. */
    image: SanityImageData | null | undefined

    /**
     * Crop to a width / height ratio around the editor's hotspot. A single number, or one per
     * breakpoint for different crops on different screens ("art direction"):
     * `{base: 1, md: 16 / 9}` is square on mobile and widescreen from `md` up.
     * Defaults to the image's own shape, as the editor cropped it. Below `md`, an image with a mobile
     * version shows that instead (cropped to the ratio too, around its own hotspot, if one is given).
     */
    aspectRatio?: AspectRatio

    /**
     * How the image fills its shape (`aspectRatio`, or the parent with `fill`). `cover` fills it, cropped
     * around the hotspot. `contain` shows the whole image inside it, uncropped: for logos, products and
     * diagrams. Pass it only where the block fixes one; otherwise the editor's Fit Image decides (on: cover).
     */
    fit?: ImageFit

    /**
     * Fill the parent instead of sizing itself: the parent must be `relative` and have a size (an
     * aspect ratio, or a height). For cards, covers and backgrounds. The image is cropped with CSS
     * and kept on the subject using the hotspot.
     */
    fill?: boolean

    /**
     * Use for the one image that is the Largest Contentful Paint element (usually the hero).
     * Loads eagerly, at high priority, and is preloaded in <head> (each crop for the screens that
     * show it). Leave off for everything else.
     */
    priority?: boolean

    /** Purely decorative images get `alt=""` so screen readers skip them. */
    decorative?: boolean

    /** Overrides the alt text from Sanity. */
    alt?: string

    /**
     * Caption. Defaults to the image's own `caption` field; pass `false` to hide it. A caption
     * turns the image into a `<figure>` with a `<figcaption>`.
     */
    caption?: ReactNode | false

    /** Classes for the `<figure>`, when there is a caption. */
    figureClassName?: string

    /**
     * Where the srcset stops: the widest file to offer, in px. Defaults to what `layout` needs
     * (`layoutMaxWidth`: twice its widest on screen). Pass it when the image sits in a narrower box than
     * its layout says, or to cap a very large one. Never more than the image itself.
     */
    maxWidth?: number

    /** Compression quality, 1 to 100. Sanity's default (75) is right for most images. */
    quality?: number

    /**
     * The descriptive filename in the image URL, which search engines read. Defaults to the alt text
     * ("pupils in a science lab" -> pupils-in-a-science-lab.jpg). Pass your own, or `false` to keep
     * the plain Sanity URL (e.g. to keep URLs stable when alt text is edited).
     */
    filename?: string | false

    /** Show the blurred preview (LQIP) while the image loads. */
    placeholder?: boolean

    /**
     * Show the editor's mobile version, if there is one, on phones. Turn it off for small images in a
     * fixed shape (card thumbnails): a version cropped for a tall screen suits them worse than the main one.
     */
    mobileVersion?: boolean
  }

/** The five CSS variables an art-directed image's aspect ratio is driven by. Literal so Tailwind sees them. */
const ART_DIRECTION_CLASSES =
  'aspect-(--ar-base) sm:aspect-(--ar-sm) md:aspect-(--ar-md) lg:aspect-(--ar-lg) xl:aspect-(--ar-xl)'

/**
 * An image with a mobile version switches its focal point and blurred placeholder where the version
 * switches (MOBILE_IMAGE_UNTIL, `md`). Literal so Tailwind sees them.
 */
const MOBILE_VERSION_CLASSES =
  'object-(--focus-mobile) md:object-(--focus) bg-(image:--lqip-mobile) md:bg-(image:--lqip)'

/**
 * An image that is fast, search-friendly and composable:
 *
 *  - responsive `srcset` + `sizes` on Sanity's image CDN, never upscaled, AVIF/WebP via `auto=format`
 *  - real `width`/`height` and `aspect-ratio`, so the page doesn't shift while it loads (CLS)
 *  - lazy below the fold; `priority` for the LCP image (eager, high priority, preloaded)
 *  - `layout` presets, so `sizes` is right without hand-writing media queries
 *  - hotspot-aware cropping, and different crops per breakpoint (`<picture>`) with no layout shift
 *  - the editor's mobile version, with its own crop and hotspot, on phones (only that file is downloaded)
 *  - `fill` mode for cards and backgrounds, with the hotspot as the focal point
 *  - `fit="contain"` to show the whole image inside its shape (logos, products), uncropped
 *  - captions as a proper `<figure>`
 *  - a blurred LQIP placeholder
 *  - a descriptive filename in the URL (from the alt text), which search engines read
 *  - alt text from the schema: clean for visitors, and click-to-edit in draft mode (Presentation finds
 *    images by the stega in their alt text)
 *
 * It renders just the image (or the figure), so it composes: put it inside a card, a hero, a
 * rich-text column, anywhere. Extra props (className, `data-sanity`, ...) go to the `<img>`.
 */
export function SanityImage({
  image,
  layout,
  sizes: sizesProp,
  aspectRatio,
  fill = false,
  priority = false,
  decorative = false,
  alt,
  caption,
  figureClassName,
  maxWidth,
  quality,
  filename,
  placeholder = true,
  mobileVersion = true,
  fit: fitProp,
  className,
  style,
  ...rest
}: SanityImageProps) {
  const draftMode = useDraftMode()
  const shown = image && !mobileVersion ? {...image, mobile: null} : image
  const frames = shown ? imageFrames(shown, aspectRatio) : []
  if (!image || !shown || !frames.length) return null
  // The block's fit, if it fixes one; otherwise the editor's Fit Image (off is contain).
  const fit: ImageFit = fitProp ?? (image.fitImage === false ? 'contain' : 'cover')
  // The editor's Lazy Load Image off loads it straight away; `priority` also preloads it at high priority.
  const eager = priority || image.lazyLoad === false

  const sizes = sizesProp ?? resolveSizes(layout as ImageLayout)

  const altText = decorative ? '' : stegaClean(alt ?? image.alt ?? '')
  if (!decorative && !altText && import.meta.env.DEV) {
    console.warn(`<SanityImage> has no alt text (${image.asset?._id}). Add it in the Studio, or pass \`decorative\`.`)
  }

  const fileName = filename === false ? undefined : slugify(filename ?? altText, 60) || undefined
  // In draft mode the alt text keeps its stega: it is how Presentation finds an image, so clicking one opens
  // it in the Studio. Visitors' content has no stega to keep (app/lib/sanity/content.ts cleans it).
  const altAttribute = draftMode && !decorative ? (alt ?? image.alt ?? '') : altText

  // Each frame's files. The smallest screens' are the <img>; larger screens' are <source>s.
  const files = frames.flatMap((frame) => {
    const sources = buildSources(frame.image, {
      // `contain` shows the whole image, so the file isn't cropped: only its box takes the shape.
      aspectRatio: frame.forced && fit === 'cover' ? frame.ratio : undefined,
      maxWidth: maxWidth ?? (layout ? layoutMaxWidth(layout) : undefined),
      quality,
      filename: fileName,
    })
    return sources ? [{frame, sources}] : []
  })
  if (files.length !== frames.length) return null
  const base = files[0].sources
  const artDirected = files.length > 1

  if (priority) {
    // Emits <link rel="preload" as="image"> in <head> during server rendering, so the browser starts the
    // download before it has parsed the <img>: one per crop, each only for the screens that show it.
    files.forEach(({sources}, index) =>
      preload(sources.src, {
        as: 'image',
        imageSrcSet: sources.srcSet,
        imageSizes: sizes,
        fetchPriority: 'high',
        media: frameMedia(frames, index),
      }),
    )
  }

  // Where a mobile version takes over, the focal point and placeholder switch with it (CSS variables).
  const switches = Boolean(shown.mobile) && frames[0].image === shown.mobile
  const lqipOf = (shownImage: SanityImageData) => {
    const lqip = placeholder ? shownImage.asset?.metadata?.lqip : null
    return lqip ? `url("${stegaClean(lqip)}")` : undefined
  }
  // The focal point only matters when the image is cropped to fill its shape.
  const focusOf = (shownImage: SanityImageData) => (fit === 'cover' ? focalPoint(shownImage) : undefined)
  const objectPosition = focusOf(image)

  const imgStyle: CSSProperties = {
    ...(fill
      ? null
      : artDirected
        ? ({
            '--ar-base': frameAt(frames, 'base').ratio,
            '--ar-sm': frameAt(frames, 'sm').ratio,
            '--ar-md': frameAt(frames, 'md').ratio,
            '--ar-lg': frameAt(frames, 'lg').ratio,
            '--ar-xl': frameAt(frames, 'xl').ratio,
          } as CSSProperties)
        : {aspectRatio: fit === 'contain' && frames[0].forced ? frames[0].ratio : `${base.width} / ${base.height}`}),
    ...(switches
      ? ({
          '--focus-mobile': focusOf(frames[0].image) ?? '50% 50%',
          '--focus': objectPosition ?? '50% 50%',
          '--lqip-mobile': lqipOf(frames[0].image) ?? 'none',
          '--lqip': lqipOf(image) ?? 'none',
        } as CSSProperties)
      : {
          ...(objectPosition ? {objectPosition} : null),
          ...(lqipOf(image) ? {backgroundImage: lqipOf(image)} : null),
        }),
    ...(lqipOf(image) || (switches && lqipOf(frames[0].image))
      ? {backgroundSize: fit, backgroundPosition: 'center', backgroundRepeat: 'no-repeat'}
      : null),
    ...style,
  }

  const fitClass = fit === 'contain' ? 'object-contain' : 'object-cover'
  const sizing = fill
    ? `absolute inset-0 size-full ${fitClass}`
    : `h-auto max-w-full ${artDirected ? ART_DIRECTION_CLASSES : ''} ${fit === 'contain' ? fitClass : ''}`

  const img = (
    <img
      {...rest}
      src={base.src}
      srcSet={base.srcSet}
      sizes={sizes}
      width={base.width}
      height={base.height}
      alt={altAttribute}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding="async"
      className={`${sizing} ${switches ? MOBILE_VERSION_CLASSES : ''} ${className ?? ''}`}
      style={imgStyle}
    />
  )

  const picture = artDirected ? (
    // `contents` keeps <picture> out of the layout, so it behaves exactly like the bare <img>.
    // Larger screens first: the browser takes the first <source> that matches.
    <picture className="contents">
      {files
        .slice(1)
        .reverse()
        .map(({frame, sources}) => (
          <source
            key={frame.from}
            media={`(min-width: ${BREAKPOINTS[frame.from as keyof typeof BREAKPOINTS]}px)`}
            srcSet={sources.srcSet}
            sizes={sizes}
            width={sources.width}
            height={sources.height}
          />
        ))}
      {img}
    </picture>
  ) : (
    img
  )

  const captionContent = caption === false ? null : (caption ?? image.caption)
  if (!captionContent || fill) return picture

  return (
    <figure className={figureClassName}>
      {picture}
      <figcaption className="mt-3 text-sm opacity-70">{captionContent}</figcaption>
    </figure>
  )
}
