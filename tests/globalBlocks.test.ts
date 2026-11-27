import {stegaClean} from '@sanity/client/stega'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router'
import {describe, expect, it, vi} from 'vitest'
import {PageBuilder} from '../app/components/PageBuilder'
import {createContentLoader, type DraftMode} from '../app/lib/sanity/content'
import {buildDataAttribute} from '../app/lib/sanity/dataAttribute'
import {DataAttributeProvider, DraftModeProvider} from '../app/lib/sanity/draftMode'
import {PAGE_QUERY, SITEMAP_QUERY} from '../app/lib/sanity/queries'
import {parsePagePath} from '../sanity/pagePaths'
import {schemaTypes} from '../sanity/schemaTypes'
import {fakeDocumentStore, locate, locationParams, watchLocations} from './support/locations'
import {memorySource, type Document} from './support/memorySource'
import {seed, seededPagePaths} from './support/seed'

const VISITOR: DraftMode = {enabled: false, perspective: 'published'}
const EDITOR: DraftMode = {enabled: true, perspective: 'drafts'}

// ---------------------------------------------------------------------------------------------
// Content, shaped the way the Studio stores it
// ---------------------------------------------------------------------------------------------

const paragraph = (key: string, text: string, link?: string) => ({
  _type: 'block',
  _key: key,
  style: 'normal',
  markDefs: link
    ? [{_type: 'link', _key: `${key}-link`, linkType: 'internal', internal: {_type: 'reference', _ref: link}}]
    : [],
  children: [{_type: 'span', _key: `${key}-span`, text, marks: link ? [`${key}-link`] : []}],
})
const textBlock = (key: string, text: string, link?: string) => ({
  _type: 'textBlock',
  _key: key,
  content: [paragraph(`${key}-p`, text, link)],
})
/** A global block placed on a page: what the page builder stores. */
const placed = (key: string, globalBlockId: string) => ({_type: 'reference', _key: key, _ref: globalBlockId})
const page = (slug: string, pageBuilder: unknown[]): Document => ({
  _id: `page-${slug}`,
  _type: 'page',
  title: slug,
  slug: {_type: 'slug', current: slug},
  pageBuilder,
})
const globalBlock = (id: string, title: string, block: unknown[]): Document => ({
  _id: id,
  _type: 'globalBlock',
  title,
  block,
})

/** "Talk to us", linking to the contact page: the global block most pages end with. */
const signOff = globalBlock('global-sign-off', 'Sign-off', [textBlock('sign-off-text', 'Talk to us', 'page-contact')])
const contact = page('contact', [textBlock('contact-text', 'Write to us.')])
const about = page('about', [
  textBlock('about-intro', 'We make websites.'),
  placed('about-sign-off', 'global-sign-off'),
])

async function loadPage(dataset: Document[], who: DraftMode, path: string) {
  const route = parsePagePath(path)
  if (route.kind !== 'page') throw new Error(`${path} should be a page path`)
  return (await createContentLoader(memorySource(dataset)).load(who, PAGE_QUERY, route.params)).initial.data
}

/** A page's blocks as the site renders them, for a visitor or for an editor in draft mode. */
async function renderPage(dataset: Document[], who: DraftMode, path: string) {
  const data = await loadPage(dataset, who, path)
  if (!data) throw new Error(`no page at ${path}`)
  const blocks = createElement(PageBuilder, {blocks: data.pageBuilder, documentId: data._id, documentType: 'page'})
  const tree = who.enabled
    ? createElement(
        DraftModeProvider,
        {value: true},
        createElement(DataAttributeProvider, {value: buildDataAttribute}, blocks),
      )
    : blocks
  return stegaClean(renderToStaticMarkup(createElement(MemoryRouter, null, tree)))
}

/** Each section of rendered blocks: its tone and its markup. */
const sections = (html: string) =>
  [...html.matchAll(/<section[^>]*data-tone="(\w+)"[^>]*>([\s\S]*?)<\/section>/g)].map(([, tone, inner]) => ({
    tone,
    inner,
  }))

/** Every `data-sanity` attribute, in order: what Presentation makes clickable, and what each click opens. */
const editable = (html: string) => [...html.matchAll(/data-sanity="([^"]*)"/g)].map(([, value]) => value)

/** The text of a global block placed on a page, as the page received it. */
function globalText(item: unknown) {
  const global = (item as {globalBlock?: {block?: {content?: Array<{children?: Array<{text: string}>}>}}}).globalBlock
  return global?.block?.content?.[0]?.children?.[0]?.text
}

/**
 * Global blocks: blocks made once under Global blocks in the Studio and placed on any number of pages. A page
 * holds only a reference, so a global block is edited in one place and every page that uses it follows.
 */

type Member = {type: string; name?: string; to?: Array<{type: string}>}
type TypeDefinition = {name: string; of?: Member[]; fields?: Array<{name: string; of?: Member[]}>}

const definition = (name: string) => schemaTypes.find((type) => type.name === name) as TypeDefinition | undefined
/** The `_type` the Studio gives an item of this kind: its name if it has one, else its type. */
const storedType = (member: Member) => member.name ?? member.type

describe('in the Studio', () => {
  const pageMembers = definition('pageBuilder')?.of ?? []
  const globalMembers = definition('globalBlock')?.fields?.find((field) => field.name === 'block')?.of ?? []

  it('a page places a global block as a plain reference, which is what the site’s query looks for', () => {
    const references = pageMembers.filter((member) => storedType(member) === 'reference')
    expect(references.map((member) => member.to)).toEqual([[{type: 'globalBlock'}]])
  })

  it('a global block can hold any block a page can have, except another global block', () => {
    const pageBlocks = pageMembers.filter((member) => member.type !== 'reference').map(storedType)
    expect(pageBlocks).toContain('textBlock')
    expect(globalMembers.map(storedType)).toEqual(pageBlocks)
  })
})

describe('in the Studio, a global block says where it is used', () => {
  it('listing every page it is placed on, once each, at its address', async () => {
    const twice = page('twice', [
      placed('t1', 'global-sign-off'),
      textBlock('t2', 'Between'),
      placed('t3', 'global-sign-off'),
    ])
    const without = page('without', [textBlock('w1', 'No global blocks here.')])
    // A page with no address yet can't be opened in Presentation, so it isn't listed.
    const noAddress = {
      _id: 'page-untitled',
      _type: 'page',
      title: 'Untitled',
      pageBuilder: [placed('u1', 'global-sign-off')],
    }

    const {state} = await locate([signOff, twice, noAddress, contact, without, about], {
      id: 'global-sign-off',
      type: 'globalBlock',
    })

    // In order of address, whatever order they come in.
    expect(state?.locations).toEqual([
      {title: 'about', href: '/about'},
      {title: 'twice', href: '/twice'},
    ])
    // A change to it changes all of them.
    expect(state?.tone).toBe('caution')
  })

  it('including a page it is placed on only in a draft, since Presentation shows drafts', async () => {
    const draftOnly = {...page('new', [placed('n1', 'global-sign-off')]), _id: 'drafts.page-new'}

    const {state} = await locate([signOff, draftOnly], {id: 'global-sign-off', type: 'globalBlock'})

    expect(state?.locations).toEqual([{title: 'new', href: '/new'}])
  })

  it('including a live page whose draft has taken it off, since visitors still see it there', async () => {
    const takenOff = {...page('about', [textBlock('about-intro', 'We make websites.')]), _id: 'drafts.page-about'}

    const {state} = await locate([signOff, about, takenOff], {id: 'global-sign-off', type: 'globalBlock'})

    expect(state?.locations).toEqual([{title: 'about', href: '/about'}])
  })

  it('whichever version of it is open', async () => {
    const {state} = await locate([signOff, about], {id: 'drafts.global-sign-off', type: 'globalBlock'})
    expect(state?.locations).toEqual([{title: 'about', href: '/about'}])
  })

  it('and adds a page as soon as the global block is placed on it', async () => {
    const store = fakeDocumentStore([signOff, contact])
    const {states, stop} = watchLocations(store, locationParams({id: 'global-sign-off', type: 'globalBlock'}))
    try {
      // Its first answer: on no page yet.
      await vi.waitFor(() => expect(states).toHaveLength(1))
      expect(states[0]?.locations ?? []).toEqual([])
      store.change(about)
      await vi.waitFor(() => expect(states.at(-1)?.locations).toEqual([{title: 'about', href: '/about'}]))
    } finally {
      stop()
    }
  })

  it('or that it isn’t on any page yet', async () => {
    const {state} = await locate([signOff, contact], {id: 'global-sign-off', type: 'globalBlock'})

    expect(state?.locations ?? []).toEqual([])
    expect(state?.message).toEqual(expect.any(String))
  })
})

describe('the page query', () => {
  it('gives a page the block a global block holds, in its place, read like any block', async () => {
    const data = await loadPage([contact, about, signOff], VISITOR, 'about')

    expect(data?.pageBuilder).toMatchObject([
      {_key: 'about-intro', _type: 'textBlock'},
      {
        _key: 'about-sign-off',
        _type: 'reference',
        globalBlock: {
          _id: 'global-sign-off',
          block: {
            _key: 'sign-off-text',
            _type: 'textBlock',
            // Its link is resolved to the page's address, as in a block on the page itself.
            content: [{markDefs: [{href: '/contact'}], children: [{text: 'Talk to us'}]}],
          },
        },
      },
    ])
  })

  it('sends visitors only what the page shows, so not the global block’s name', async () => {
    const data = await loadPage([contact, about, signOff], VISITOR, 'about')
    expect(JSON.stringify(data)).not.toContain('Sign-off')
  })

  it('shows visitors the published global block, and editors in draft mode its draft', async () => {
    const draft = {...signOff, _id: 'drafts.global-sign-off', block: [textBlock('sign-off-text', 'Call us')]}
    const dataset = [contact, about, signOff, draft]

    const visitor = await loadPage(dataset, VISITOR, 'about')
    const editor = await loadPage(dataset, EDITOR, 'about')

    expect(globalText(visitor?.pageBuilder?.[1])).toBe('Talk to us')
    expect(stegaClean(globalText(editor?.pageBuilder?.[1]))).toBe('Call us')
  })

  it('shows visitors nothing of a global block that isn’t published yet', async () => {
    const unpublished = {...signOff, _id: 'drafts.global-sign-off'}
    const dataset = [contact, about, unpublished]

    const visitor = await loadPage(dataset, VISITOR, 'about')
    const editor = await loadPage(dataset, EDITOR, 'about')

    expect(visitor?.pageBuilder?.[1]).toMatchObject({_key: 'about-sign-off', globalBlock: null})
    expect(stegaClean(globalText(editor?.pageBuilder?.[1]))).toBe('Talk to us')
  })
})

describe('on the page', () => {
  it('shows the global block’s block in its place, with its own section settings', async () => {
    const html = await renderPage([contact, about, signOff], VISITOR, 'about')

    const found = sections(html)
    expect(found.map((section) => section.tone)).toEqual(['light', 'light'])
    expect(found[0].inner).toContain('We make websites.')
    expect(found[1].inner).toMatch(/<a [^>]*href="\/contact"[^>]*>Talk to us<\/a>/)
  })

  it('in draft mode, drags with the page’s blocks, but its text is edited in the global block', async () => {
    const html = await renderPage([contact, about, signOff], EDITOR, 'about')

    expect(editable(html)).toEqual([
      'id=page-about;type=page;path=pageBuilder;base=%2Fstudio',
      'id=page-about;type=page;path=pageBuilder:about-intro;base=%2Fstudio',
      'id=page-about;type=page;path=pageBuilder:about-intro.content;base=%2Fstudio',
      // The global block's place on the page, which editors drag to move it...
      'id=page-about;type=page;path=pageBuilder:about-sign-off;base=%2Fstudio',
      // ...and its text, which opens the global block itself.
      'id=global-sign-off;type=globalBlock;path=block:sign-off-text.content;base=%2Fstudio',
    ])
  })

  // Where there is nothing to show, visitors see nothing and editors a notice, on the global block's place on
  // the page (so a click opens it there), that says why.
  const notice = (html: string) =>
    html.match(/<p data-sanity="id=page-about;type=page;path=pageBuilder:about-sign-off;[^"]*"[^>]*>([^<]*)<\/p>/)?.[1]

  it('when none is chosen yet: shows visitors nothing, and asks editors to choose one', async () => {
    const choosing = page('about', [
      textBlock('about-intro', 'We make websites.'),
      {_type: 'reference', _key: 'about-sign-off'},
    ])

    const visitor = await renderPage([choosing], VISITOR, 'about')
    const editor = await renderPage([choosing], EDITOR, 'about')

    expect(sections(visitor)).toHaveLength(1)
    expect(visitor).not.toContain('global block')
    expect(notice(editor)).toMatch(/^Choose a global block/)
  })

  it('when the one chosen can’t be shown: tells editors it isn’t published, rather than to choose one', async () => {
    // Presentation showing published content, with a global block that is still only a draft.
    const publishedView: DraftMode = {enabled: true, perspective: 'published'}
    const dataset = [contact, about, {...signOff, _id: 'drafts.global-sign-off'}]

    const visitor = await renderPage(dataset, VISITOR, 'about')
    const editor = await renderPage(dataset, publishedView, 'about')

    expect(sections(visitor)).toHaveLength(1)
    expect(notice(editor)).toMatch(/isn’t published/)
  })

  it('when the one chosen is empty: tells editors so', async () => {
    const empty = globalBlock('global-sign-off', 'Sign-off', [])

    const visitor = await renderPage([contact, about, empty], VISITOR, 'about')
    const editor = await renderPage([contact, about, empty], EDITOR, 'about')

    expect(sections(visitor)).toHaveLength(1)
    expect(notice(editor)).toMatch(/is empty/)
  })

  it('when its block is switched off: shows it on no page, and tells editors so', async () => {
    const off = globalBlock('global-sign-off', 'Sign-off', [
      {...textBlock('sign-off-text', 'Talk to us', 'page-contact'), enabled: false},
    ])

    const visitor = await renderPage([contact, about, off], VISITOR, 'about')
    const editor = await renderPage([contact, about, off], EDITOR, 'about')

    expect(sections(visitor)).toHaveLength(1)
    expect(visitor).not.toContain('Talk to us')
    expect(notice(editor)).toMatch(/switched off/)
  })
})

describe('a block switched off in the Studio', () => {
  const withOff = page('about', [
    textBlock('about-intro', 'We make websites.'),
    {...textBlock('about-offer', 'Black Friday: half price this week.'), enabled: false},
    {...textBlock('about-old', 'Blocks from before the switch count as on.'), enabled: undefined},
  ])

  it('stays on the page in the Studio but is left off the site, for visitors and editors alike', async () => {
    for (const who of [VISITOR, EDITOR]) {
      const html = await renderPage([contact, withOff], who, 'about')
      expect(html).not.toContain('Black Friday')
      expect(html).toContain('We make websites.')
      expect(html).toContain('Blocks from before the switch count as on.')
    }
  })

  it('in the Studio, every block can be marked evergreen or time-sensitive, and switched on and off', () => {
    const blocks = (definition('pageBuilder')?.of ?? []).filter((member) => member.type !== 'reference')
    for (const member of blocks) {
      const fields = (definition(storedType(member))?.fields ?? []).map((field) => field.name)
      expect(fields, storedType(member)).toEqual(expect.arrayContaining(['lifespan', 'enabled']))
    }
  })
})

describe('the placeholder content', () => {
  it('places a global block on more than one page, and each of them shows it', async () => {
    const shownOn = new Map<string, string[]>()
    for (const {path} of seededPagePaths()) {
      const data = await loadPage(seed, VISITOR, path === '/' ? '' : path)
      for (const item of data?.pageBuilder ?? []) {
        if (item._type !== 'reference') continue
        expect(item.globalBlock?.block, `${path}: a global block with nothing to show`).toBeTruthy()
        const id = item.globalBlock!._id
        shownOn.set(id, [...(shownOn.get(id) ?? []), path])
      }
    }

    expect(seed.filter((doc) => doc._type === 'globalBlock').map((doc) => doc._id)).toEqual([...shownOn.keys()])
    expect(Math.max(0, ...[...shownOn.values()].map((paths) => paths.length))).toBeGreaterThan(1)
  })
})

describe('the sitemap', () => {
  it('lists the images in a global block with each page it is placed on', async () => {
    const asset = {
      _id: 'image-team-1200x800-jpg',
      _type: 'sanity.imageAsset',
      url: 'https://cdn.sanity.io/images/p/d/team-1200x800.jpg',
    }
    const withImage = globalBlock('global-team', 'Team photo', [
      {
        _type: 'textBlock',
        _key: 'team-text',
        content: [
          {
            _type: 'media',
            _key: 'team-image',
            kind: 'image',
            image: {
              _type: 'responsiveImage',
              desktopImage: {_type: 'image', alt: 'The team', asset: {_type: 'reference', _ref: asset._id}},
            },
          },
        ],
      },
    ])
    const team = page('team', [placed('team-photo', 'global-team')])

    const entries = await createContentLoader(memorySource([asset, withImage, team, contact])).loadPublished(
      SITEMAP_QUERY,
    )
    // The image URLs among a page's `images`, which can nest and hold nulls: the sitemap route keeps only these.
    const urls = (path: string) =>
      (entries.find((entry) => entry.path === path)?.images as unknown[])
        .flat(2)
        .filter((url) => typeof url === 'string')

    expect(urls('/team')).toEqual([asset.url])
    expect(urls('/contact')).toEqual([])
  })
})
