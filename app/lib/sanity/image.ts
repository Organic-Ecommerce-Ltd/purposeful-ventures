import {stegaClean} from '@sanity/client/stega'
import {createImageUrlBuilder, type SanityImageSource} from '@sanity/image-url'
import {findOption, IMAGE_FITS, IMAGE_RATIOS, pickOption, type ImageFit} from '../../../sanity/richTextOptions'
import {BREAKPOINTS, CONTENT_WIDTH, GUTTER, PROSE_WIDTH, type Breakpoint} from '../layout'
import {getPublicEnv} from '../../../sanity/env'

// Image URLs need only the project and dataset. Building them from a Sanity client instead would put the
// whole client into every visitor's JavaScript.
const {projectId, dataset} = getPublicEnv()
const builder = createImageUrlBuilder({projectId, dataset})

export const urlFor = (source: SanityImageSource) => builder.image(source)

/**
 * The shape `imageFragment` (app/lib/sanity/fragments.ts) returns for an `imageWithAlt`.
 * Structural on purpose: every generated query type that includes the fragment fits it.
 */
export interface SanityImageData {
  asset?: {
    _id: string
    metadata?: {
      lqip?: string | null
      dimensions?: {width: number; height: number} | null
    } | null
  } | null
  alt?: string | null
  caption?: string | null
  hotspot?: {x: number; y: number; width: number; height: number} | null
  crop?: {top: number; bottom: number; left: number; right: number} | null
  /** The editor's version for phones, with its own crop and hotspot: shown below MOBILE_IMAGE_UNTIL. */
  mobile?: Pick<SanityImageData, 'asset' | 'hotspot' | 'crop'> | null
  /** The editor's Fit Image: off shows the whole image inside its shape (`contain`). Unset is on. */
  fitImage?: boolean | null
  /** The editor's Lazy Load Image: off loads it straight away. Unset is on. */
  lazyLoad?: boolean | null
}

// ---------------------------------------------------------------------------------------------
// Layout: how wide an image is displayed, so `sizes` is right without thinking about it
// ---------------------------------------------------------------------------------------------

/**
 * The browser picks a file from `srcset` using `sizes`: how wide the image will be on screen. Get it
 * wrong and it downloads a file far bigger than needed (or a blurry one). These presets describe this
 * site's layout, so components can say what the image IS ("half the container") instead of writing
 * media queries. Every number comes from app/lib/layout.ts, where the container and the text column
 * are defined, so a preset can't disagree with the page it describes.
 */

/**
 * `sizes` for an image that is at most `width` px wide, `columns` across from `md` up (stacked, one per
 * row, below it). It is `width` once the page is wide enough for the container to stop growing; before
 * that it is a share of the viewport less the gutters.
 */
function sizesFor({width, columns = 1}: {width: number; columns?: number}) {
  const widest = Math.ceil(width) // a pixel generous, never short
  const share = (gutter: number) =>
    columns === 1 ? `calc(100vw - ${2 * gutter}px)` : `calc((100vw - ${2 * gutter}px) / ${columns})`
  return [
    `(min-width: ${Math.round(width * columns) + 2 * GUTTER.md}px) ${widest}px`,
    `(min-width: ${BREAKPOINTS.md}px) ${share(GUTTER.md)}`,
    `calc(100vw - ${2 * GUTTER.base}px)`,
  ].join(', ')
}

export const IMAGE_LAYOUTS = {
  /** Edge to edge. */
  full: '100vw',
  /** The full content width of the page container. */
  container: sizesFor({width: CONTENT_WIDTH}),
  /** A text column (the `prose` width), never wider than the container. */
  prose: sizesFor({width: PROSE_WIDTH}),
  /** Two across from md up. */
  half: sizesFor({width: CONTENT_WIDTH / 2, columns: 2}),
  /** Three across from md up. */
  third: sizesFor({width: CONTENT_WIDTH / 3, columns: 3}),
  /** Four across from md up. */
  quarter: sizesFor({width: CONTENT_WIDTH / 4, columns: 4}),
} as const satisfies Record<string, string>

/** A named layout, or an exact CSS pixel width for fixed-size images (avatars, logos). */
export type ImageLayout = keyof typeof IMAGE_LAYOUTS | {width: number}

export function resolveSizes(layout: ImageLayout): string {
  return typeof layout === 'string' ? IMAGE_LAYOUTS[layout] : `${layout.width}px`
}

/** The largest file any image offers, in px. */
export const LARGEST_IMAGE = 2560

/** Screens up to this many device pixels per CSS pixel get a sharp image; beyond it, a slightly soft one. */
const SHARP_UP_TO_DENSITY = 2

/**
 * Where a layout's srcset stops: twice the widest it is ever shown (in CSS px), for sharp screens. Column
 * layouts are widest either in their column on the widest page, or stacked full width just below `md`.
 * A block that knows better (an image in a narrower box than its layout says) passes `maxWidth` instead.
 */
export function layoutMaxWidth(layout: ImageLayout): number {
  const stackedWidest = BREAKPOINTS.md - 1 - 2 * GUTTER.base
  const widest =
    typeof layout !== 'string'
      ? layout.width
      : {
          full: LARGEST_IMAGE,
          container: CONTENT_WIDTH,
          prose: Math.max(stackedWidest, PROSE_WIDTH),
          half: Math.max(stackedWidest, CONTENT_WIDTH / 2),
          third: Math.max(stackedWidest, CONTENT_WIDTH / 3),
          quarter: Math.max(stackedWidest, CONTENT_WIDTH / 4),
        }[layout]
  return Math.min(LARGEST_IMAGE, Math.ceil(widest * SHARP_UP_TO_DENSITY))
}

// ---------------------------------------------------------------------------------------------
// Art direction: which image, cropped to what shape, at each screen size
// ---------------------------------------------------------------------------------------------

/**
 * Below this breakpoint an image's mobile version, when the editor set one, is shown instead: phones
 * get a crop made for a tall screen. `md` is where this site's layouts change from stacked to columns.
 */
export const MOBILE_IMAGE_UNTIL = 'md' satisfies Breakpoint

type ScreenSize = 'base' | Breakpoint
const SCREEN_SIZES: ScreenSize[] = ['base', 'sm', 'md', 'lg', 'xl']
const minWidth = (size: ScreenSize) => (size === 'base' ? 0 : BREAKPOINTS[size])

/**
 * One ratio (width / height), or one per breakpoint: `{base: 1, md: 16 / 9}`. Each applies from its
 * breakpoint up; `null` goes back to the image's own shape from there up.
 */
export type AspectRatio = number | ({base?: number | null} & Partial<Record<Breakpoint, number | null>>)

export type {ImageFit}

/** How an image is shown from one screen size up, until the next frame takes over. */
export interface ImageFrame {
  from: ScreenSize
  /** The image itself, or its mobile version. */
  image: SanityImageData
  /** Width / height, on screen. */
  ratio: number
  /** Cropped to `ratio` around the hotspot. Otherwise `ratio` is the image's own shape, as the editor cropped it. */
  forced: boolean
}

/**
 * How an image is shown at each screen size, smallest first, one frame per change: a single frame
 * means it is shown the same everywhere. The editor's mobile version is shown below MOBILE_IMAGE_UNTIL.
 * `aspectRatio` crops whichever image is showing, around its own hotspot; without it, each keeps the
 * shape the editor cropped it to. Empty when there is nothing to show.
 */
export function imageFrames(image: SanityImageData, aspectRatio?: AspectRatio): ImageFrame[] {
  const mainSize = croppedSize(image)
  if (!image.asset || !mainSize) return []
  const mobileSize = image.mobile ? croppedSize(image.mobile) : null
  const mobile = image.mobile?.asset && mobileSize ? {image: image.mobile, size: mobileSize} : null
  const given: Partial<Record<ScreenSize, number | null>> =
    typeof aspectRatio === 'number' ? {base: aspectRatio} : (aspectRatio ?? {})

  const frames: ImageFrame[] = []
  let asked: number | undefined
  for (const from of SCREEN_SIZES) {
    if (given[from] !== undefined) asked = given[from] ?? undefined
    const shown = mobile && minWidth(from) < BREAKPOINTS[MOBILE_IMAGE_UNTIL] ? mobile : {image, size: mainSize}
    const ratio = asked ?? shown.size.width / shown.size.height
    const previous = frames.at(-1)
    if (previous?.image === shown.image && previous.ratio === ratio) continue
    frames.push({from, image: shown.image, ratio, forced: asked !== undefined})
  }
  return frames
}

/** The frame showing at a screen size. */
export function frameAt(frames: ImageFrame[], size: ScreenSize): ImageFrame {
  return frames.filter((frame) => minWidth(frame.from) <= minWidth(size)).at(-1) ?? frames[0]
}

/** The screens a frame is shown on, as a media query: from its breakpoint up to the next frame's. */
export function frameMedia(frames: ImageFrame[], index: number): string | undefined {
  const from = minWidth(frames[index].from)
  const next = frames[index + 1]
  const conditions = [
    from ? `(min-width: ${from}px)` : null,
    next ? `(max-width: ${minWidth(next.from) - 0.02}px)` : null,
  ].filter(Boolean)
  return conditions.length ? conditions.join(' and ') : undefined
}

// ---------------------------------------------------------------------------------------------
// Sizes
// ---------------------------------------------------------------------------------------------

/** Size of the image after the editor's crop, in pixels. Null when metadata wasn't queried. */
export function croppedSize(image: SanityImageData): {width: number; height: number} | null {
  const dimensions = image.asset?.metadata?.dimensions
  if (!dimensions) return null
  const {top = 0, bottom = 0, left = 0, right = 0} = image.crop ?? {}
  return {
    width: Math.max(1, Math.round(dimensions.width * (1 - left - right))),
    height: Math.max(1, Math.round(dimensions.height * (1 - top - bottom))),
  }
}

/** Candidate widths for `srcset`: dense at small sizes, where most traffic is. */
const WIDTHS = [320, 480, 640, 768, 960, 1280, 1600, 2000, 2560]

export interface ImageSources {
  src: string
  srcSet: string
  /** Intrinsic size of the largest candidate: the `width`/`height` attributes. */
  width: number
  height: number
}

/**
 * Adds a descriptive filename to a Sanity image URL, which Sanity supports as a trailing
 * `/name.jpg` (it only names the file if someone saves it; the image is unchanged). Search engines
 * read the filename, and `science-lab-pupils.jpg` says more than `a1b2c3-2400x1600.jpg`.
 */
export function withFilename(url: string, filename: string | undefined): string {
  if (!filename) return url
  const [path, query] = url.split('?')
  const extension = path.match(/\.([a-z0-9]+)$/i)?.[1]
  if (!extension) return url
  return `${path}/${filename}.${extension}${query ? `?${query}` : ''}`
}

interface BuildOptions {
  /** Width / height. Crops to this ratio around the hotspot. Defaults to the image's own ratio. */
  aspectRatio?: number
  /** Largest width to offer, in px. */
  maxWidth?: number
  /** JPEG/WebP/AVIF quality, 1 to 100. Sanity's default is 75. */
  quality?: number
  /** A URL-safe descriptive name for the image file (see `withFilename`). */
  filename?: string
}

/**
 * Builds `src` + `srcset` on Sanity's image CDN. It never offers a width larger than the
 * original (no upscaling) and always sets `auto=format`, so the CDN serves AVIF or WebP to
 * the browsers that accept them.
 */
export function buildSources(image: SanityImageData, options: BuildOptions = {}): ImageSources | null {
  const natural = croppedSize(image)
  if (!image.asset || !natural) return null

  const ratio = options.aspectRatio ?? natural.width / natural.height
  // With a forced ratio the usable width is limited by whichever side runs out first.
  const usableWidth = options.aspectRatio ? Math.min(natural.width, Math.floor(natural.height * ratio)) : natural.width
  const limit = Math.min(usableWidth, options.maxWidth ?? LARGEST_IMAGE)

  const widths = WIDTHS.filter((width) => width < limit)
  widths.push(limit)

  const urlAt = (width: number) => {
    let request = urlFor(image).width(width).auto('format')
    if (options.quality) request = request.quality(options.quality)
    // Only a forced ratio needs a height (and a hotspot-aware crop); otherwise the CDN keeps the ratio.
    const url = options.aspectRatio
      ? request
          .height(Math.round(width / ratio))
          .fit('crop')
          .url()
      : request.url()
    return withFilename(url, options.filename)
  }

  const largest = widths[widths.length - 1]
  // `src` is only the fallback for browsers without srcset support: a middling size.
  const fallbackWidth = widths.find((width) => width >= 1024) ?? largest

  return {
    src: urlAt(fallbackWidth),
    srcSet: widths.map((width) => `${urlAt(width)} ${width}w`).join(', '),
    width: largest,
    height: Math.round(largest / ratio),
  }
}

/** The editor's hotspot as a CSS `object-position`, so CSS-cropped images (`object-cover`) stay on the subject. */
export function focalPoint(image: SanityImageData): string | undefined {
  const {hotspot} = image
  if (!hotspot) return undefined
  const pct = (value: number) => `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`
  return `${pct(hotspot.x)} ${pct(hotspot.y)}`
}

/**
 * Image URLs for structured data (JSON-LD). Google asks for several crops of the same image, 16:9, 4:3
 * and 1:1, each at least ~1200px wide where the original allows, as plain JPEGs a crawler can read.
 */
export function structuredDataImages(image: SanityImageData | null | undefined, filename?: string): string[] {
  const natural = image ? croppedSize(image) : null
  if (!image?.asset || !natural) return []

  return (
    [
      [16, 9],
      [4, 3],
      [1, 1],
    ] as const
  ).map(([w, h]) => {
    const ratio = w / h
    // Never ask for more than the original has, in either direction.
    const width = Math.min(1200, natural.width, Math.floor(natural.height * ratio))
    const url = urlFor(image)
      .width(width)
      .height(Math.round(width / ratio))
      .fit('crop')
      .format('jpg')
      .quality(80)
      .url()
    return withFilename(url, filename)
  })
}

/** A 1200 × 630 JPEG for Open Graph and X cards. Crawlers want an absolute URL and a plain format. */
export function socialImage(image: SanityImageData | null | undefined) {
  if (!image?.asset) return undefined
  return {
    url: urlFor(image).width(1200).height(630).fit('crop').format('jpg').quality(80).url(),
    width: 1200,
    height: 630,
    alt: image.alt ?? undefined,
  }
}

// ---------------------------------------------------------------------------------------------
// An editor's choices: the `imageDisplay` type
// ---------------------------------------------------------------------------------------------

/** An `imageDisplay` (sanity/schemaTypes/objects/imageDisplay.ts) as `imageDisplayFragment` returns it. */
export interface ImageDisplayValue {
  aspectRatio?: string | null
  mobileAspectRatio?: string | null
  fit?: string | null
}

/** `16:9` -> 16 / 9. Undefined for `original` (the image's own shape), and anything not on the list. */
function ratioOf(value: string | null | undefined): number | undefined {
  const ratio = findOption(IMAGE_RATIOS, value ? stegaClean(value) : value)
  if (!ratio || ratio === 'original') return undefined
  const [width, height] = ratio.split(':').map(Number)
  return width / height
}

/**
 * <SanityImage> props from an editor's choices, so a block passes them straight on:
 * `<SanityImage image={block.image} layout="half" {...imageDisplayProps(block.imageDisplay)} />`.
 */
export function imageDisplayProps(display: ImageDisplayValue | null | undefined): {
  aspectRatio?: AspectRatio
  fit: ImageFit
} {
  const fit = pickOption(IMAGE_FITS, display?.fit ? stegaClean(display.fit) : display?.fit, 'cover')
  const ratio = ratioOf(display?.aspectRatio)
  const onPhones = ratioOf(display?.mobileAspectRatio)
  if (onPhones === undefined) return {aspectRatio: ratio, fit}
  // A different shape on phones; from MOBILE_IMAGE_UNTIL up, the chosen shape or the image's own (null).
  return {aspectRatio: {base: onPhones, [MOBILE_IMAGE_UNTIL]: ratio ?? null}, fit}
}
