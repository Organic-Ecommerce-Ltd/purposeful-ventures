/**
 * Moves media and images to the responsive types (docs/superpowers/specs/2026-11-27-responsive-media-design.md):
 *
 *  - every `imageWithAlt` (post images, photos, logos, share images, images in media) becomes a `responsiveImage`:
 *    the image and its alt text to `desktopImage`, its phone version to `mobileImage`, its caption kept
 *  - a `media` image takes the media's caption, and its shape's fit as Fit Image (contain is off); the shape goes
 *  - a looping video becomes a video: its file plays on desktop, its image is the overlay; its caption and title go
 *  - a YouTube or Vimeo video in rich text becomes an embed, which rich text has too; anywhere else there is
 *    nowhere for it, so it goes. An image left on it is never shown: the Studio hid it, so nobody chose it.
 *
 * Everything dropped is listed in the notes, which the migration prints. Pure, so it is tested on its own
 * (tests/migrations.test.ts), and running it twice changes nothing.
 */

// Content Lake data: loosely shaped, so it is read defensively.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type JsonObject = {[key: string]: any}
type Json = unknown

const isObject = (value: Json): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** An object without its undefined values, so nothing empty is written. */
const compact = (object: JsonObject): JsonObject =>
  Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined))

/** Left out of its object or array. */
const REMOVE = Symbol('remove')

/** An `imageWithAlt` (or anything shaped like one) as a `responsiveImage`. Undefined when there is no image. */
export function toResponsiveImage(image: Json, extra: {caption?: string; fit?: string} = {}): JsonObject | undefined {
  if (!isObject(image)) return undefined
  if (image._type === 'responsiveImage') return image
  const mobile = isObject(image.mobile) && image.mobile.asset ? image.mobile : undefined
  return compact({
    _type: 'responsiveImage',
    desktopImage: compact({
      _type: 'image',
      asset: image.asset,
      alt: image.alt,
      hotspot: image.hotspot,
      crop: image.crop,
    }),
    mobileImage: mobile
      ? compact({_type: 'image', asset: mobile.asset, hotspot: mobile.hotspot, crop: mobile.crop})
      : undefined,
    caption: extra.caption ?? image.caption,
    fitImage: extra.fit !== 'contain',
    lazyLoad: true,
  })
}

interface Context {
  docId: string
  notes: string[]
}

function migrateMedia(media: JsonObject, path: string, inArray: boolean, context: Context): Json | typeof REMOVE {
  const kind = media.kind ?? 'image'
  const key = media._key === undefined ? {} : {_key: media._key}
  const note = (what: string) => context.notes.push(`${context.docId} ${path}: ${what}`)

  if (kind === 'image') {
    if (isObject(media.image) && media.image._type === 'responsiveImage') return media
    const fit = isObject(media.display) ? media.display.fit : undefined
    return compact({
      _type: 'media',
      ...key,
      kind: 'image',
      image: toResponsiveImage(media.image, {caption: media.caption, fit}),
    })
  }

  if (kind === 'loop') {
    if (media.caption) note(`a looping video’s caption was dropped (“${media.caption}”)`)
    if (media.title) note(`a looping video’s title was dropped (“${media.title}”)`)
    return {
      _type: 'media',
      ...key,
      kind: 'video',
      video: compact({
        _type: 'responsiveVideo',
        desktopVideo: isObject(media.video) && media.video.asset ? media.video : undefined,
        overlayImage: toResponsiveImage(media.image),
      }),
    }
  }

  if (kind === 'embed') {
    if (inArray) {
      if (media.caption) note(`an embedded video’s caption was dropped (“${media.caption}”)`)
      return compact({_type: 'embedSource', ...key, provider: 'video', url: media.url, title: media.title || 'Video'})
    }
    note(`an embedded video (${media.url ?? 'no link'}) was removed: media no longer embeds YouTube or Vimeo`)
    return REMOVE
  }

  return media
}

function walk(value: Json, path: string, inArray: boolean, context: Context): Json | typeof REMOVE {
  if (Array.isArray(value)) {
    return value
      .map((item, index) => {
        const label = isObject(item) && item._key ? `[_key=="${item._key}"]` : `[${index}]`
        return walk(item, `${path}${label}`, true, context)
      })
      .filter((item) => item !== REMOVE)
  }
  if (!isObject(value)) return value
  if (value._type === 'media') return migrateMedia(value, path, inArray, context)
  if (value._type === 'imageWithAlt') return toResponsiveImage(value)
  const out: JsonObject = {}
  for (const [field, child] of Object.entries(value)) {
    const migrated = walk(child, path ? `${path}.${field}` : field, false, context)
    if (migrated !== REMOVE) out[field] = migrated
  }
  return out
}

/** A document, migrated, and what was dropped from it. */
export function migrateDocument<T extends JsonObject>(doc: T): {doc: T; notes: string[]} {
  const context: Context = {docId: String(doc._id ?? '?'), notes: []}
  return {doc: walk(doc, '', false, context) as T, notes: context.notes}
}
