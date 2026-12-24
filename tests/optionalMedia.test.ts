import {describe, expect, it} from 'vitest'
import {documentCardFragment} from '../app/lib/sanity/fragments'
import {hasMedia} from '../app/lib/richtext'
import {validateMedia} from '../sanity/schemaTypes/objects/media'
import {renderBlock, richText} from './support/blocks'
import {groq} from './support/groq'
import {fresh, publishErrors} from './support/studio'

const image = {_type: 'responsiveImage', desktopImage: {_type: 'image', alt: 'x', asset: {_ref: 'image-a-10x10-png'}}}
const asset = {_id: 'image-a-10x10-png', _type: 'sanity.imageAsset'}
const base = {title: 'Title', slug: {_type: 'slug', current: 'title'}, date: '2026-12-24'}

/** An announcement holding one block, as the Studio adds it, with these fields filled in. */
const withBlock = async (type: string, fields: Record<string, unknown> = {}) => ({
  _id: 'a',
  _type: 'announcement',
  ...base,
  pageBuilder: [{...(await fresh(type)), _type: type, _key: 'k', ...fields}],
})
const mediaErrors = async (document: Parameters<typeof publishErrors>[0]) =>
  (await publishErrors(document, [asset])).filter((error) => /media|content/.test(error))

describe('a media field nobody has filled in', () => {
  it('starts with a kind and switches, which is why it can’t just be missing', async () => {
    expect(await fresh('media')).toMatchObject({kind: 'image', image: {fitImage: true}})
  })

  it.each(['announcement', 'caseStudy'])('doesn’t stop a new %s publishing', async (type) => {
    const document = {_id: 'a', _type: type, ...(await fresh(type)), ...base}
    expect(document).toHaveProperty('media.kind', 'image')
    expect(await publishErrors(document)).toEqual([])
  })

  it('doesn’t stop blocks where media is optional', async () => {
    const media = await fresh('media')
    const quote = {_type: 'quoteItem', _key: 'i', quote: 'x'}
    expect(await mediaErrors(await withBlock('quotes', {items: [quote]}))).toEqual([])
    expect(await mediaErrors(await withBlock('stats'))).toEqual([])
    expect(await mediaErrors(await withBlock('hero'))).toEqual([])
    const milestone = {_type: 'timelineItem', _key: 'i', year: '2026', media}
    expect(await mediaErrors(await withBlock('timeline', {items: [milestone]}))).toEqual([])
    const card = {_type: 'card', _key: 'i', title: 'x', media}
    expect(await mediaErrors(await withBlock('cardGrid', {items: [card]}))).toEqual([])
  })

  it('does where a block is nothing without it', async () => {
    const wanted = [expect.stringContaining('Choose a desktop image.')]
    expect(await mediaErrors(await withBlock('textMedia'))).toEqual(wanted)
    expect(await mediaErrors(await withBlock('hero', {variant: 'split'}))).toEqual(wanted)
    expect(await mediaErrors(await withBlock('hero', {variant: 'media'}))).toEqual(wanted)
    const media = {...(await fresh('media')), _type: 'media', _key: 'm'}
    expect(await mediaErrors(await withBlock('textBlock', {content: [media]}))).toEqual(wanted)
  })

  it('is fine once it has an image', async () => {
    const media = {_type: 'media', kind: 'image', image}
    expect(await mediaErrors(await withBlock('textMedia', {media}))).toEqual([])
    expect(await mediaErrors(await withBlock('hero', {variant: 'split', media}))).toEqual([])
  })
})

describe('a media field somebody has started', () => {
  it('needs its desktop image, so a mobile image or a caption isn’t dropped without a word', () => {
    const mobileImage = image.desktopImage
    expect(validateMedia({kind: 'image', image: {mobileImage}})).toMatch(/desktop image/)
    expect(validateMedia({kind: 'image', image: {caption: 'Pupils'}})).toMatch(/desktop image/)
    expect(validateMedia({kind: 'image', image: {caption: '  '}})).toBe(true)
  })

  it('needs its video once Video is chosen', () => {
    expect(validateMedia({kind: 'video'})).toMatch(/desktop video/)
    expect(validateMedia({kind: 'video', video: {desktopVimeo: 'https://player.vimeo.com/x'}})).toBe(true)
  })
})

describe('on the site, an empty media', () => {
  const empty = {kind: 'image', image: {asset: null, fitImage: true, lazyLoad: true}, video: {desktop: null}}
  const quote = {_key: 'q', quote: 'It changed everything', name: 'Sam'}

  it('counts as none', () => {
    expect(hasMedia(empty)).toBe(false)
    expect(hasMedia(null)).toBe(false)
    expect(hasMedia({kind: 'image', image: {asset: {_id: 'image-a-10x10-png'}}} as never)).toBe(true)
    expect(hasMedia({kind: 'video', video: {desktop: 'https://example.com/a.mp4'}})).toBe(true)
    expect(hasMedia({kind: 'video', image: {asset: {_id: 'image-a-10x10-png'}}} as never)).toBe(false)
  })

  it.each([
    ['quotes', {_type: 'quotes', items: [quote]}],
    ['stats', {_type: 'stats', items: [{_key: 's', number: '12', label: 'schools', source: 'us'}]}],
    ['timeline', {_type: 'timeline', items: [{_key: 't', year: '2026', title: 'Started'}]}],
    ['split hero', {_type: 'hero', variant: 'split', content: richText(['Welcome', 'h1'])}],
    ['media hero', {_type: 'hero', variant: 'media', content: richText(['Welcome', 'h1'])}],
    ['card grid', {_type: 'cardGrid', items: [{_key: 'c', title: 'A card'}]}],
    ['content feed', {_type: 'contentFeed', candidates: [{_id: 'a', _type: 'announcement', title: 'News'}]}],
    ['featured stories', {_type: 'featuredStories', candidates: ['a', 'b'].map((_id) => ({_id, _type: 'caseStudy'}))}],
  ])('leaves a %s as if it had no media', (_, block) => {
    const add = (value: Record<string, unknown>) => ({...value, media: empty})
    const lists = Object.fromEntries(
      Object.entries(block)
        .filter(([, value]) => Array.isArray(value) && value !== (block as {content?: unknown}).content)
        .map(([name, value]) => [name, (value as Array<Record<string, unknown>>).map(add)]),
    )
    expect(renderBlock({...add(block), ...lists})).toBe(renderBlock(block))
  })

  it.each([
    ['', {}],
    [', even with a video left behind', {video: {desktopVimeo: 'https://player.vimeo.com/x'}}],
  ])('leaves a card to show its document’s hero instead%s', async (_, leftBehind) => {
    const story = {
      _id: 's',
      _type: 'caseStudy',
      media: {...(await fresh('media')), ...leftBehind},
      pageBuilder: [{_type: 'hero', _key: 'h', media: {_type: 'media', kind: 'image', image}}],
    }
    const card = await groq<{media: {image: {asset: {_id: string}}}}>(
      [story, asset],
      `*[_id == "s"][0]{ ${documentCardFragment} }`,
    )
    expect(card.media.image.asset?._id).toBe(asset._id)
  })
})
