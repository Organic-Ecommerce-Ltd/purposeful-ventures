import {describe, expect, it} from 'vitest'
import {responsiveImageFragment, shareImageFragment} from '../app/lib/sanity/fragments'
import {fakeClient, groq} from './support/groq'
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

/** Runs the desktop Vimeo field's custom rule with a validation context. */
function vimeoRule(value: string, context: {path: unknown[]; document: unknown}) {
  let custom: ((value: unknown, context: unknown) => unknown) | undefined
  const rule = {
    custom: (fn: typeof custom) => {
      custom = fn
      return rule
    },
  }
  ;(field(responsiveVideo, 'desktopVimeo').validation as (rule: unknown) => unknown)(rule)
  return custom?.(value, context)
}

const fieldsOf = (type: unknown) => (type as TypeDefinition).fields
const fieldNames = (type: unknown) => fieldsOf(type).map((field) => field.name)
const field = (type: unknown, name: string) => {
  const found = fieldsOf(type).find((candidate) => candidate.name === name)
  if (!found) throw new Error(`No field ${name}`)
  return found
}
const hiddenAt = (type: unknown, name: string, path: unknown[], document: unknown = {}) => {
  const hidden = field(type, name).hidden
  return typeof hidden === 'function' ? hidden({path: [...path, name], parent: {}, document}) : Boolean(hidden)
}

/** Runs the custom rule on the desktop image's alt text, with the image it sits on as its parent. */
async function altRule(
  image: {asset?: unknown} | undefined,
  alt?: string,
  where: {path?: unknown[]; document?: unknown} = {},
) {
  const altField = field(field(responsiveImage, 'desktopImage'), 'alt')
  let custom: ((value: unknown, context: unknown) => unknown) | undefined
  const rule = {
    custom: (fn: typeof custom) => {
      custom = fn
      return rule
    },
  }
  ;(altField.validation as (rule: unknown) => unknown)(rule)
  return custom?.(alt, {parent: image, path: where.path ?? [], document: where.document ?? {}})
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

describe('fields an editor can’t see', () => {
  const image = {asset: {_ref: 'image-a-10x10-png'}}
  const page = (media: object) => ({_id: 'p', _type: 'page', pageBuilder: [{_type: 'textMedia', _key: 'b1', media}]})
  const at = ['pageBuilder', {_key: 'b1'}, 'media']

  it('don’t stop a page publishing: an image left behind after switching to video', async () => {
    const document = page({_type: 'media', kind: 'video', image: {desktopImage: image}})
    const where = {path: [...at, 'image', 'desktopImage', 'alt'], document}
    expect(await altRule(image, undefined, where)).toBe(true)
    // While it is the kind shown, the alt text is required as usual.
    const shown = page({_type: 'media', kind: 'image', image: {desktopImage: image}})
    expect(await altRule(image, undefined, {...where, document: shown})).toMatch(/Alternative text is required/)
  })

  it('don’t stop a page publishing: a video link left behind after switching to image', () => {
    const document = page({_type: 'media', kind: 'image', video: {desktopVimeo: 'https://vimeo.com/1'}})
    const context = {path: [...at, 'video', 'desktopVimeo'], document}
    expect(vimeoRule('https://vimeo.com/1', context)).toBe(true)
    const shown = page({_type: 'media', kind: 'video', video: {desktopVimeo: 'https://vimeo.com/1'}})
    expect(vimeoRule('https://vimeo.com/1', {...context, document: shown})).toMatch(/file link/)
  })
})

describe('switches that do nothing where they are', () => {
  it('Fit Image, Caption and Lazy Load are hidden on a video’s overlay image, which always fills and has no caption', () => {
    const path = ['pageBuilder', {_key: 'b1'}, 'media', 'video', 'overlayImage']
    expect(hiddenAt(responsiveImage, 'fitImage', path)).toBe(true)
    expect(hiddenAt(responsiveImage, 'caption', path)).toBe(true)
    expect(hiddenAt(responsiveImage, 'lazyLoad', path)).toBe(true)
  })

  it('Fit Image is hidden on logos, which always sit whole, and in the hero, which always fills', () => {
    expect(hiddenAt(responsiveImage, 'fitImage', ['logo'])).toBe(true)
    const document = {_type: 'page', pageBuilder: [{_type: 'hero', _key: 'h1', media: {_type: 'media', kind: 'image'}}]}
    expect(hiddenAt(responsiveImage, 'fitImage', ['pageBuilder', {_key: 'h1'}, 'media', 'image'], document)).toBe(true)
    const textMedia = {_type: 'page', pageBuilder: [{_type: 'textMedia', _key: 'h1', media: {_type: 'media'}}]}
    expect(hiddenAt(responsiveImage, 'fitImage', ['pageBuilder', {_key: 'h1'}, 'media', 'image'], textMedia)).toBe(
      false,
    )
  })
})

describe('alt text from the media library, unless the block has its own', () => {
  const asset = {
    _id: 'image-lib-800x600-jpg',
    _type: 'sanity.imageAsset',
    altText: 'Alt text from the library',
    metadata: {dimensions: {width: 800, height: 600}},
  }
  const withAlt = (alt?: string) => ({
    _id: 'p',
    _type: 'person',
    photo: {
      _type: 'responsiveImage',
      desktopImage: {_type: 'image', asset: {_type: 'reference', _ref: asset._id}, ...(alt === undefined ? {} : {alt})},
    },
  })
  const altOf = (query: string, doc: object) =>
    groq<string | null>([asset, doc as never], `*[_id == "p"][0].photo{ ${query} }.alt`)

  it.each([
    ['the site’s images', responsiveImageFragment],
    ['share images', shareImageFragment],
  ])('%s use the library’s alt text when the block has none', async (_, fragment) => {
    expect(await altOf(fragment, withAlt())).toBe('Alt text from the library')
    expect(await altOf(fragment, withAlt(''))).toBe('Alt text from the library')
  })

  it.each([
    ['the site’s images', responsiveImageFragment],
    ['share images', shareImageFragment],
  ])('%s use the block’s own alt text over the library’s', async (_, fragment) => {
    expect(await altOf(fragment, withAlt('Alt text written in the block'))).toBe('Alt text written in the block')
  })

  it('doesn’t ask for alt text in the block when the library has it', async () => {
    const image = {asset: {_ref: asset._id}}
    const client = fakeClient([asset])
    const context = {parent: image, path: [], document: {}, getClient: () => client}
    let custom: ((value: unknown, context: unknown) => unknown) | undefined
    const rule = {
      custom: (fn: typeof custom) => {
        custom = fn
        return rule
      },
    }
    ;(field(field(responsiveImage, 'desktopImage'), 'alt').validation as (rule: unknown) => unknown)(rule)
    expect(await custom?.(undefined, context)).toBe(true)
    const noLibraryAlt = fakeClient([{...asset, altText: undefined} as never])
    expect(await custom?.(undefined, {...context, getClient: () => noLibraryAlt})).toMatch(
      /Alternative text is required/,
    )
  })
})
