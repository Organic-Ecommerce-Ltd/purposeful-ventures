import {describe, expect, it} from 'vitest'
import {responsiveImage} from '../sanity/schemaTypes/objects/responsiveImage'
import {responsiveVideo, validateVideoFile, validateVimeoFileLink} from '../sanity/schemaTypes/objects/responsiveVideo'

/** A file asset id has a 40-character hash: `getExtension` reads nothing else. */
const HASH = 'a'.repeat(40)

// Schema definitions are loosely typed: read them as plain objects.
type Field = {
  name: string
  type?: string
  initialValue?: unknown
  hidden?: unknown
  fields?: Field[]
  validation?: unknown
}
type TypeDefinition = {fields: Field[]}

const fieldsOf = (type: unknown) => (type as TypeDefinition).fields
const fieldNames = (type: unknown) => fieldsOf(type).map((field) => field.name)
const field = (type: unknown, name: string) => {
  const found = fieldsOf(type).find((candidate) => candidate.name === name)
  if (!found) throw new Error(`No field ${name}`)
  return found
}
const hiddenAt = (type: unknown, name: string, path: unknown[]) => {
  const hidden = field(type, name).hidden
  return typeof hidden === 'function' ? hidden({path: [...path, name], parent: {}, document: {}}) : Boolean(hidden)
}

/** Runs the custom rule on the desktop image's alt text, with the image it sits on as its parent. */
async function altRule(image: {asset?: unknown} | undefined, alt?: string) {
  const altField = field(field(responsiveImage, 'desktopImage'), 'alt')
  let custom: ((value: unknown, context: unknown) => unknown) | undefined
  const rule = {
    custom: (fn: typeof custom) => {
      custom = fn
      return rule
    },
  }
  ;(altField.validation as (rule: unknown) => unknown)(rule)
  return custom?.(alt, {parent: image})
}

describe('a responsive image', () => {
  it('has the owner’s fields, with Fit and Lazy load on by default', () => {
    expect(fieldNames(responsiveImage)).toEqual(['desktopImage', 'mobileImage', 'caption', 'fitImage', 'lazyLoad'])
    expect(field(responsiveImage, 'fitImage').initialValue).toBe(true)
    expect(field(responsiveImage, 'lazyLoad').initialValue).toBe(true)
  })

  it('needs alt text once a desktop image is chosen', async () => {
    expect(await altRule({asset: {_ref: 'image-a-10x10-png'}})).toMatch(/Alternative text is required/)
    expect(await altRule({asset: {_ref: 'image-a-10x10-png'}}, 'Pupils in a lab')).toBe(true)
    expect(await altRule(undefined)).toBe(true)
  })

  it('shows a share image only what a share image uses', () => {
    for (const name of ['mobileImage', 'caption', 'fitImage', 'lazyLoad']) {
      expect(hiddenAt(responsiveImage, name, ['seo', 'image']), name).toBe(true)
    }
    expect(hiddenAt(responsiveImage, 'mobileImage', ['pageBuilder', {_key: 'k'}, 'media', 'image'])).toBe(false)
    expect(hiddenAt(responsiveImage, 'desktopImage', ['seo', 'image'])).toBe(false)
  })
})

describe('a responsive video', () => {
  it('has the owner’s fields', () => {
    expect(fieldNames(responsiveVideo)).toEqual([
      'desktopVimeo',
      'desktopVideo',
      'mobileVimeo',
      'mobileVideo',
      'overlayImage',
    ])
    expect(field(responsiveVideo, 'overlayImage').type).toBe('responsiveImage')
  })

  it('takes MP4 and M4V files only', () => {
    expect(validateVideoFile({asset: {_ref: `file-${HASH}-mp4`}})).toBe(true)
    expect(validateVideoFile({asset: {_ref: `file-${HASH}-m4v`}})).toBe(true)
    expect(validateVideoFile({asset: {_ref: `file-${HASH}-mov`}})).toBe('Video must be an MP4 or M4V file.')
    expect(validateVideoFile(undefined)).toBe(true)
    // A malformed reference is the Studio's problem, not a reason to throw.
    expect(validateVideoFile({asset: {_ref: 'not-an-id'}})).toBe(true)
  })

  it('takes Vimeo’s file links, not its page links', () => {
    expect(
      validateVimeoFileLink(
        'https://player.vimeo.com/progressive_redirect/playback/1063136860/rendition/720p/file.mp4?loc=external&signature=x',
      ),
    ).toBe(true)
    expect(validateVimeoFileLink('https://player.vimeo.com/external/123.hd.mp4?s=abc')).toBe(true)
    expect(validateVimeoFileLink('https://vimeo.com/1063136860')).toMatch(/file link/)
    expect(validateVimeoFileLink('http://player.vimeo.com/external/123.hd.mp4')).toMatch(/file link/)
    expect(validateVimeoFileLink(undefined)).toBe(true)
  })
})
