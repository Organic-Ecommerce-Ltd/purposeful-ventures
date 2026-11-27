import {describe, expect, it} from 'vitest'
import {SITEMAP_QUERY} from '../app/lib/sanity/queries'
import schema from '../schema.json'
import {DOCUMENT_HREF_GROQ, LINKABLE_TYPES} from '../sanity/pagePaths'
import {schemaTypes} from '../sanity/schemaTypes'
import {link} from '../sanity/schemaTypes/objects/link'
import {groq} from './support/groq'
import {locate} from './support/locations'

/**
 * A document type with a slug is a document with a page of its own, so it has to be wired in everywhere
 * a URL is needed. Forgetting one place fails silently (a link that renders as plain text, a page missing
 * from the sitemap), so this checks every such type in the schema, including ones added later.
 * docs/pages.md ("Adding a document type with its own URL") lists the places.
 */

/** Types that have a slug but deliberately no page of their own. None today. */
const NO_PAGE_OF_THEIR_OWN: string[] = []

type SchemaType = {name: string; type: string; attributes?: Record<string, unknown>}
const withPages = (schema as SchemaType[])
  .filter((type) => type.type === 'document' && type.attributes?.slug && !NO_PAGE_OF_THEIR_OWN.includes(type.name))
  .map((type) => type.name)

type Field = {name: string; to?: Array<{type: string}>}
/** The document types the `link` type's "Page or post" can point at. */
const linkTargets = (link.fields as unknown as Field[])
  .find((field) => field.name === 'internal')
  ?.to?.map((target) => target.type)

const sample = (type: string) => ({
  _id: 'sample',
  _type: type,
  _updatedAt: '2026-01-01T00:00:00Z',
  slug: {current: 'sample'},
})

describe('every document type with a page of its own', () => {
  it('includes pages and posts', () => {
    expect(withPages).toEqual(expect.arrayContaining(['page', 'post']))
  })

  it.each(withPages)('%s: the path rule gives it a URL (sanity/pagePaths.ts)', async (type) => {
    const path = await groq<string | null>(
      [sample(type)],
      `*[_id == "sample"][0]{ "path": ${DOCUMENT_HREF_GROQ} }.path`,
    )
    expect(path).toMatch(/^\/(.+\/)?sample$/)
  })

  it.each(withPages)('%s: the sitemap lists it (SITEMAP_QUERY)', async (type) => {
    const entries = await groq<Array<{path: string}>>([sample(type)], SITEMAP_QUERY)
    expect(entries.map((entry) => entry.path)).toEqual([expect.stringMatching(/\/sample$/)])
  })

  it.each(withPages)('%s: links can point to it (LINKABLE_TYPES in sanity/pagePaths.ts)', (type) => {
    expect(LINKABLE_TYPES).toContain(type)
    expect(linkTargets).toContain(type)
  })

  it.each(withPages)('%s: Presentation knows where it is shown (sanity/presentation/resolve.ts)', async (type) => {
    const {state} = await locate([sample(type)], {id: 'sample', type})
    expect(state?.locations?.map((location) => location.href)).toContainEqual(expect.stringMatching(/\/sample$/))
  })
})

describe('images and media', () => {
  type Field = {name: string; type?: string; options?: {list?: Array<{value: string}>}}
  const types = schemaTypes as Array<{name: string; fields?: Field[]}>
  const fieldOf = (typeName: string, fieldName: string) =>
    types.find((type) => type.name === typeName)?.fields?.find((field) => field.name === fieldName)

  it('have one image type: no imageWithAlt, and no shapes for editors', () => {
    const names = types.map((type) => type.name)
    expect(names).toContain('responsiveImage')
    expect(names).not.toContain('imageWithAlt')
    expect(names).not.toContain('imageDisplay')
  })

  it('offer media as an image or a video, nothing else', () => {
    expect(fieldOf('media', 'kind')?.options?.list?.map((option) => option.value)).toEqual(['image', 'video'])
    expect(fieldOf('media', 'image')?.type).toBe('responsiveImage')
    expect(fieldOf('media', 'video')?.type).toBe('responsiveVideo')
  })

  it('show media’s image and video open, never folded away', () => {
    for (const name of ['image', 'video']) {
      expect((fieldOf('media', name) as {options?: {collapsible?: boolean}})?.options?.collapsible, name).toBe(false)
    }
  })

  it('use the responsive image for post images, photos, logos and share images', () => {
    expect(fieldOf('post', 'mainImage')?.type).toBe('responsiveImage')
    expect(fieldOf('person', 'photo')?.type).toBe('responsiveImage')
    expect(fieldOf('organisation', 'logo')?.type).toBe('responsiveImage')
    expect(fieldOf('seo', 'image')?.type).toBe('responsiveImage')
  })
})
