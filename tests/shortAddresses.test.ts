import type {SanityClient} from 'sanity'
import {describe, expect, it} from 'vitest'
import {redirectTarget} from '../app/lib/redirects.server'
import {createContentLoader} from '../app/lib/sanity/content'
import {REDIRECT_QUERY} from '../app/lib/sanity/queries'
import {redirectId} from '../sanity/redirects'
import {
  ADDRESSES_QUERY,
  addAddress,
  checkNewAddress,
  removeAddress,
  toAddresses,
  type AddressRow,
} from '../sanity/shortAddresses'
import {groq} from './support/groq'
import {memorySource, type Document} from './support/memorySource'
import {page, pages} from './support/pageDataset'

const toPage = (id: string, extra: Record<string, unknown> = {}) => ({
  _type: 'link',
  linkType: 'internal',
  internal: {_type: 'reference', _ref: id},
  ...extra,
})

const redirect = (id: string, from: string, to: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  _id: id,
  _type: 'redirect',
  from,
  to,
  permanent: true,
  ...extra,
})

const post = (id: string, slug: string): Document => ({_id: id, _type: 'post', title: id, slug: {current: slug}})

/** A Studio client over a dataset held in memory, which applies creates and deletes to it. */
function memoryClient(initial: readonly Document[]) {
  const dataset = [...initial]
  const client = {
    dataset,
    withConfig: () => client,
    fetch: (query: string, params?: Record<string, unknown>) => groq(dataset, query, params),
    create: async (document: Document) => {
      if (dataset.some((existing) => existing._id === document._id)) throw new Error('Document already exists')
      dataset.push(document)
      return document
    },
    transaction: () => {
      const ids: string[] = []
      const transaction = {
        delete: (id: string) => {
          ids.push(id)
          return transaction
        },
        commit: async () => {
          for (const id of ids) {
            const at = dataset.findIndex((document) => document._id === id)
            if (at >= 0) dataset.splice(at, 1)
          }
        },
      }
      return transaction
    },
  }
  return client as unknown as SanityClient & {dataset: Document[]}
}

const listFor = async (dataset: readonly Document[], id: string) =>
  toAddresses(await groq<AddressRow[]>(dataset, ADDRESSES_QUERY, {id}))

describe('the addresses that lead to a page', () => {
  const dataset: Document[] = [
    ...pages,
    redirect('r-give', '/give', toPage('a')),
    redirect('r-old', '/old-a', toPage('a'), {origin: 'moved'}),
    redirect('r-team', '/join', toPage('a', {anchor: 'team'}), {permanent: false}),
    // A draft of a live one: its values win.
    redirect('drafts.r-give', '/donate', toPage('a')),
    // Only a draft: not live yet.
    redirect('drafts.r-new', '/new', toPage('a')),
    // In a release: not listed.
    redirect('versions.rel.r-later', '/later', toPage('a')),
    // Elsewhere.
    redirect('r-other', '/other', toPage('b')),
    redirect('r-url', '/out', {_type: 'link', linkType: 'url', url: 'https://example.com'}),
  ]

  it('lists each redirect to it once, drafts winning, A to Z', async () => {
    expect(await listFor(dataset, 'a')).toEqual([
      {id: 'r-give', from: '/donate', permanent: true, origin: null, anchor: null, live: true, draft: true},
      {id: 'r-team', from: '/join', permanent: false, origin: null, anchor: 'team', live: true, draft: false},
      {id: 'r-new', from: '/new', permanent: true, origin: null, anchor: null, live: false, draft: true},
      {id: 'r-old', from: '/old-a', permanent: true, origin: 'moved', anchor: null, live: true, draft: false},
    ])
  })

  it('is empty for a page nothing leads to', async () => {
    expect(await listFor(dataset, 'x')).toEqual([])
    expect(toAddresses(null)).toEqual([])
  })
})

describe('a new address', () => {
  const dataset: Document[] = [
    ...pages,
    post('p1', 'hello'),
    redirect('r-give', '/give', toPage('a')),
    redirect('drafts.r-soon', '/soon', toPage('a')),
  ]
  const client = memoryClient(dataset)

  it('is stored as requests are matched', async () => {
    expect(await checkNewAddress(client, ' /Give-Now/ ')).toEqual({path: '/Give-Now'})
  })

  it.each([
    ['give', 'a path on this site'],
    ['/', 'homepage'],
    ['/blog', 'blog itself'],
    ['/studio', 'belongs to the app'],
    ['/give', 'already leads somewhere'],
    ['/give/', 'already leads somewhere'],
    ['/soon', 'already leads somewhere'],
    ['/a', 'A page lives at /a'],
    ['/a/b/c', 'A page lives at /a/b/c'],
    ['/blog/hello', 'A post lives at /blog/hello'],
  ])('refuses %j', async (value, reason) => {
    const checked = await checkNewAddress(client, value)
    expect(checked.path).toBeUndefined()
    expect(checked.problem).toContain(reason)
  })

  it('may be under a page or the blog, where nothing lives', async () => {
    expect(await checkNewAddress(client, '/a/donate')).toEqual({path: '/a/donate'})
    expect(await checkNewAddress(client, '/blog/gone')).toEqual({path: '/blog/gone'})
  })
})

describe('adding and removing an address', () => {
  it('adds a published redirect to the page, which the site then serves, and removes it again', async () => {
    const client = memoryClient([...pages, page('give-page', 'giving')])
    await addAddress(client, {path: '/give', id: 'give-page', permanent: false})

    expect(client.dataset.find((document) => document._type === 'redirect')).toEqual({
      _id: redirectId('/give'),
      _type: 'redirect',
      from: '/give',
      to: toPage('give-page'),
      permanent: false,
    })
    expect(await listFor(client.dataset, 'give-page')).toMatchObject([{from: '/give', live: true, permanent: false}])

    // What the site does with a request for /give.
    const content = createContentLoader(memorySource(client.dataset))
    const found = await content.loadPublished(REDIRECT_QUERY, {path: '/give'})
    expect(redirectTarget(found, new URL('https://example.org/give'))).toEqual({to: '/giving', status: 302})

    // A second editor adding the same address meanwhile is refused rather than overwritten.
    await expect(addAddress(client, {path: '/give', id: 'a', permanent: true})).rejects.toThrow()

    await removeAddress(client, redirectId('/give'))
    expect(await listFor(client.dataset, 'give-page')).toEqual([])
  })

  it('removes a draft along with the published redirect', async () => {
    const client = memoryClient([
      ...pages,
      redirect('r1', '/x1', toPage('a')),
      redirect('drafts.r1', '/x2', toPage('a')),
    ])
    await removeAddress(client, 'r1')
    expect(client.dataset.some((document) => document._type === 'redirect')).toBe(false)
  })
})
