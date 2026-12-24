import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import type {DocumentActionComponent} from 'sanity'
import {describe, expect, it, vi} from 'vitest'
import {redirectTarget} from '../app/lib/redirects.server'
import {createContentLoader} from '../app/lib/sanity/content'
import {REDIRECT_QUERY} from '../app/lib/sanity/queries'
import {redirectPath} from '../sanity/linkRule'
import {withRedirectsOnPublish} from '../sanity/actions'
import {createPublishWithRedirects, RedirectsMessage} from '../sanity/actions/publishWithRedirects'
import {
  createRedirects,
  describePlan,
  planPublishRedirects,
  publishWithRedirects,
  redirectDocuments,
  type ConfirmRequest,
} from '../sanity/actions/redirectsOnPublish'
import {redirectDocument, redirectId, checkFrom, movedPages, movedPost, planWrites} from '../sanity/redirects'
import {link} from '../sanity/schemaTypes/objects/link'
import {redirect} from '../sanity/schemaTypes/documents/redirect'
import {memorySource, type Document} from './support/memorySource'
import {recordingClient} from './support/groq'
import {page, pages} from './support/pageDataset'

const ref = (id: string) => ({_type: 'reference', _ref: id})

describe('the address a redirect starts from', () => {
  it('is stored decoded and without a trailing slash, as requests are matched', () => {
    expect(checkFrom('/About%20Us/')).toEqual({path: '/About Us'})
    expect(checkFrom('  /old-page  ')).toEqual({path: '/old-page'})
    expect(checkFrom('/blog/old-post')).toEqual({path: '/blog/old-post'})
  })

  it.each([
    ['about', 'a path on this site'],
    ['', 'a path on this site'],
    ['/a?page=2', 'a path on this site'],
    ['/a#team', 'a path on this site'],
    ['//evil.example', 'a path on this site'],
    ['/', 'homepage'],
    ['/blog', 'blog itself'],
    ['/studio/structure', 'belongs to the app'],
    ['/api/draft-mode/enable', 'belongs to the app'],
  ])('refuses %j', (value, reason) => {
    const checked = checkFrom(value)
    expect(checked.path).toBeUndefined()
    expect(checked.problem).toContain(reason)
  })
})

describe('a redirect’s id', () => {
  it('is the same for the same address, so making it twice changes nothing', () => {
    expect(redirectId('/old-page')).toBe(redirectId('/old-page'))
  })

  it('is a valid document id, and different for different addresses', () => {
    expect(redirectId('/a/b')).toMatch(/^redirect-[a-z0-9]+$/)
    expect(redirectId('/a-b')).not.toBe(redirectId('/a/b'))
    const ids = new Set(Array.from({length: 5000}, (_, i) => redirectId(`/section-${i % 50}/page-${i}`)))
    expect(ids.size).toBe(5000)
  })

  it('makes documents the Studio’s schema has fields for', () => {
    const made = redirectDocument({
      from: '/old',
      target: {kind: 'internal', id: 'page-x', anchor: 'team'},
      origin: 'moved',
    })
    const known = (fields: unknown) => (fields as Array<{name: string}>).map((field) => field.name)
    for (const key of Object.keys(made)) if (!key.startsWith('_')) expect(known(redirect.fields)).toContain(key)
    for (const key of Object.keys(made.to)) if (!key.startsWith('_')) expect(known(link.fields)).toContain(key)
    expect(made).toMatchObject({_type: 'redirect', permanent: true, origin: 'moved'})
    expect(made.to).toMatchObject({linkType: 'internal', internal: ref('page-x'), anchor: 'team'})
  })
})

describe('which redirects to write', () => {
  const wanted = (from: string, id: string) => ({from, target: {kind: 'internal' as const, id}, permanent: true})

  it('creates what is missing, leaves what is already right, and never overwrites an editor’s choice', () => {
    const plan = planWrites(
      [wanted('/new', 'p1'), wanted('/same', 'p2'), wanted('/other', 'p3'), wanted('/draft', 'p4')],
      [
        {_id: 'r1', from: '/same', ref: 'p2', permanent: true},
        {_id: 'r2', from: '/other', url: 'https://example.com/elsewhere', permanent: true},
        {_id: 'drafts.r3', from: '/draft', ref: 'p9'},
      ],
    )
    expect(plan.create.map((item) => item.from)).toEqual(['/new'])
    expect(plan.already.map((item) => item.from)).toEqual(['/same'])
    expect(plan.blocked.map(({wanted: item}) => item.from)).toEqual(['/other', '/draft'])
  })

  it('counts a temporary redirect to the same place as something else', () => {
    const plan = planWrites([wanted('/a', 'p1')], [{_id: 'r', from: '/a', ref: 'p1', permanent: false}])
    expect(plan.blocked).toHaveLength(1)
  })
})

describe('the addresses that change when a page moves', () => {
  const published = (ids: string[]) =>
    ids.map((_id) => {
      const parts: string[] = []
      for (let at: string | undefined = _id; at;) {
        const doc = pages.find((candidate) => candidate._id === at)
        if (!doc) break
        parts.unshift((doc.slug as {current: string}).current)
        at = (doc.parent as {_ref: string} | undefined)?._ref
      }
      return {_id, parts}
    })
  const chain = published(['a-b', 'a-b-c', 'a-b-c-d', 'a-b-c-d-e'])

  it('renaming a page moves it, and everything below it', () => {
    expect(movedPages({pages: chain, rootId: 'a-b', newParts: ['a', 'bee']})).toEqual([
      {id: 'a-b', from: '/a/b', to: '/a/bee'},
      {id: 'a-b-c', from: '/a/b/c', to: '/a/bee/c'},
      {id: 'a-b-c-d', from: '/a/b/c/d', to: '/a/bee/c/d'},
      {id: 'a-b-c-d-e', from: '/a/b/c/d/e', to: '/a/bee/c/d/e'},
    ])
  })

  it('moving it under another parent does the same', () => {
    expect(movedPages({pages: chain.slice(1), rootId: 'a-b-c', newParts: ['x', 'c']})).toEqual([
      {id: 'a-b-c', from: '/a/b/c', to: '/x/c'},
      {id: 'a-b-c-d', from: '/a/b/c/d', to: '/x/c/d'},
      {id: 'a-b-c-d-e', from: '/a/b/c/d/e', to: '/x/c/d/e'},
    ])
  })

  it('changes nothing when the place is the same', () => {
    expect(movedPages({pages: chain, rootId: 'a-b', newParts: ['a', 'b']})).toEqual([])
  })

  it('knows the homepage is `/`, and that its children are under /home', () => {
    const home = published(['home', 'home-team'])
    expect(movedPages({pages: home, rootId: 'home', newParts: ['welcome']})).toEqual([
      {id: 'home', from: '/', to: '/welcome'},
      {id: 'home-team', from: '/home/team', to: '/welcome/team'},
    ])
  })

  it('moves a post when its slug changes', () => {
    expect(movedPost({id: 'post-x', was: 'old', now: 'new'})).toEqual([
      {id: 'post-x', from: '/blog/old', to: '/blog/new'},
    ])
    expect(movedPost({id: 'post-x', was: 'same', now: 'same'})).toEqual([])
  })
})

const dataset: Document[] = [
  ...pages,
  {_id: 'post-p', _type: 'post', title: 'A post', slug: {_type: 'slug', current: 'a-post'}},
]
const slug = (current: string) => ({slug: {_type: 'slug', current}})
const parent = (id: string) => ({parent: ref(id)})

describe('what publishing changes', () => {
  const plan = (
    id: string,
    draft: Record<string, unknown> | null,
    publishedDoc?: Record<string, unknown> | null,
    data = dataset,
    type = 'page',
  ) => {
    const client = recordingClient(data)
    const found = data.find((doc) => doc._id === id)
    return planPublishRedirects({
      client,
      id,
      type,
      draft,
      published: publishedDoc === undefined ? (found ?? null) : publishedDoc,
    }).then((result) => ({result, client}))
  }

  it('is nothing for an ordinary edit, and costs no query', async () => {
    const {result, client} = await plan('a-b', {...slug('b'), ...parent('a'), title: 'Edited'})
    expect(result).toBeNull()
    expect(client.fetches()).toBe(0)
  })

  it('is nothing the first time a document is published', async () => {
    expect((await plan('a-b', {...slug('bee'), ...parent('a')}, null)).result).toBeNull()
  })

  it('finds a renamed page, and its children, and redirects each old address to the same page', async () => {
    const {result} = await plan('a-b', {...slug('bee'), ...parent('a')})
    expect(result?.moved.map(({from, to}) => `${from} → ${to}`)).toEqual([
      '/a/b → /a/bee',
      '/a/b/c → /a/bee/c',
      '/a/b/c/d → /a/bee/c/d',
      '/a/b/c/d/e → /a/bee/c/d/e',
    ])
    expect(result?.writes.create.map((item) => [item.from, item.target])).toEqual([
      ['/a/b', {kind: 'internal', id: 'a-b'}],
      ['/a/b/c', {kind: 'internal', id: 'a-b-c'}],
      ['/a/b/c/d', {kind: 'internal', id: 'a-b-c-d'}],
      ['/a/b/c/d/e', {kind: 'internal', id: 'a-b-c-d-e'}],
    ])
  })

  it('finds a page moved under another parent', async () => {
    const {result} = await plan('x-c', {...slug('c'), ...parent('a-b')})
    expect(result?.moved).toEqual([{id: 'x-c', from: '/x/c', to: '/a/b/c'}])
  })

  it('finds a page moved to the top level', async () => {
    const {result} = await plan('x-c', slug('c'))
    expect(result?.moved).toEqual([{id: 'x-c', from: '/x/c', to: '/c'}])
  })

  it('reports the homepage’s move, but cannot redirect from `/`', async () => {
    const {result} = await plan('home', slug('welcome'))
    expect(result?.moved.map(({from}) => from)).toEqual(['/', '/home/team'])
    expect(result?.writes.create.map((item) => item.from)).toEqual(['/home/team'])
  })

  it('finds a renamed post', async () => {
    const {result} = await plan('post-p', slug('a-better-title'), undefined, dataset, 'post')
    expect(result?.moved).toEqual([{id: 'post-p', from: '/blog/a-post', to: '/blog/a-better-title'}])
  })

  it('is nothing for any other kind of document', async () => {
    expect((await plan('post-p', slug('x'), undefined, dataset, 'siteSettings')).result).toBeNull()
  })

  it('leaves a redirect an editor made alone, and notes one that is already right', async () => {
    const data = [
      ...dataset,
      {_id: 'r-mine', _type: 'redirect', from: '/a/b', to: {_type: 'link', linkType: 'url', url: '/somewhere-else'}},
      {
        _id: 'r-auto',
        _type: 'redirect',
        from: '/a/b/c',
        to: {_type: 'link', linkType: 'internal', internal: ref('a-b-c')},
        permanent: true,
      },
    ]
    const {result} = await plan('a-b', {...slug('bee'), ...parent('a')}, undefined, data)
    expect(result?.writes.blocked.map(({wanted}) => wanted.from)).toEqual(['/a/b'])
    expect(result?.writes.already.map((item) => item.from)).toEqual(['/a/b/c'])
    expect(result?.writes.create.map((item) => item.from)).toEqual(['/a/b/c/d', '/a/b/c/d/e'])
  })
})

describe('telling the editor', () => {
  it('says what moves, and what will be made', async () => {
    const client = recordingClient(dataset)
    const plan = await planPublishRedirects({
      client,
      id: 'a-b',
      type: 'page',
      draft: {...slug('bee'), ...parent('a')},
      published: dataset.find((doc) => doc._id === 'a-b') ?? null,
    })
    const said = describePlan(plan!)
    expect(said.headline).toBe('This page moves from /a/b to /a/bee, and 3 pages below it move with it.')
    expect(said.changes[0]).toBe('/a/b → /a/bee')
    expect(said.note).toBe(
      '4 redirects will be made from the old addresses, so visitors and search engines that still use them arrive at the new ones.',
    )
    expect(said.left).toEqual([])
  })

  it('lists a few, then says how many more', () => {
    const said = describePlan({
      type: 'page',
      id: 'p0',
      moved: Array.from({length: 11}, (_, i) => ({id: `p${i}`, from: `/a/${i}`, to: `/b/${i}`})),
      writes: {create: [], already: [], blocked: []},
    })
    expect(said.changes).toHaveLength(9)
    expect(said.changes.at(-1)).toBe('…and 3 more')
  })

  it('says so when no old address can have a redirect, and when they are left alone', () => {
    const home = describePlan({
      type: 'page',
      id: 'home',
      moved: [{id: 'home', from: '/', to: '/welcome'}],
      writes: {create: [], already: [], blocked: []},
    })
    expect(home.headline).toBe('This page moves from / to /welcome.')
    expect(home.note).toContain('None of the old addresses')

    const blocked = describePlan({
      type: 'page',
      id: 'p',
      moved: [{id: 'p', from: '/old', to: '/new'}],
      writes: {
        create: [],
        already: [],
        blocked: [
          {
            wanted: {from: '/old', target: {kind: 'internal', id: 'p'}, permanent: true},
            existing: {_id: 'r', from: '/old', url: 'https://example.com/x'},
          },
        ],
      },
    })
    expect(blocked.left).toEqual(['/old already redirects to https://example.com/x, so it is left as it is.'])
  })
})

describe('publishing', () => {
  const draft = {...slug('bee'), ...parent('a')}
  const publishedDoc = dataset.find((doc) => doc._id === 'a-b') ?? null
  const target = {id: 'a-b', type: 'page', draft, published: publishedDoc}

  it('makes the redirects BEFORE it publishes, once the editor agrees', async () => {
    const client = recordingClient(dataset)
    const asked: ConfirmRequest[] = []
    const outcome = await publishWithRedirects({
      client,
      target,
      publish: () => client.events.push('publish'),
      confirm: async (request) => (asked.push(request), true),
    })
    expect(outcome).toBe('published')
    expect(asked.map((request) => request.kind)).toEqual(['redirects'])
    expect(client.events.filter((event) => event !== 'fetch')).toEqual(['write', 'publish'])
    expect(client.writes.map((doc) => doc.from)).toEqual(['/a/b', '/a/b/c', '/a/b/c/d', '/a/b/c/d/e'])
    expect(client.writes.every((doc) => doc.origin === 'moved' && doc._id === redirectId(doc.from as string))).toBe(
      true,
    )
  })

  it('does nothing at all if the editor cancels', async () => {
    const client = recordingClient(dataset)
    const publish = vi.fn()
    expect(await publishWithRedirects({client, target, publish, confirm: async () => false})).toBe('cancelled')
    expect(publish).not.toHaveBeenCalled()
    expect(client.writes).toEqual([])
  })

  it('publishes straight away when no address changes, without asking', async () => {
    const client = recordingClient(dataset)
    const confirm = vi.fn()
    const publish = vi.fn()
    await publishWithRedirects({
      client,
      target: {...target, draft: {...slug('b'), ...parent('a')}},
      publish,
      confirm,
    })
    expect(publish).toHaveBeenCalledOnce()
    expect(confirm).not.toHaveBeenCalled()
    expect(client.fetches()).toBe(0)
  })

  it('leaves a version in a release to the Studio', async () => {
    const client = recordingClient(dataset)
    const publish = vi.fn()
    await publishWithRedirects({client, target: {...target, version: {}}, publish, confirm: vi.fn()})
    expect(publish).toHaveBeenCalledOnce()
    expect(client.fetches()).toBe(0)
  })

  it('asks again if the redirects can’t be written, and publishes only if told to', async () => {
    const asked: string[] = []
    const run = async (answer: boolean) => {
      const publish = vi.fn()
      const outcome = await publishWithRedirects({
        client: recordingClient(dataset, {fail: true}),
        target,
        publish,
        confirm: async (request) => (
          asked.push(request.kind === 'failed' ? request.message : request.kind),
          request.kind === 'redirects' || answer
        ),
      })
      return {outcome, published: publish.mock.calls.length}
    }
    expect(await run(true)).toEqual({outcome: 'published', published: 1})
    expect(await run(false)).toEqual({outcome: 'cancelled', published: 0})
    expect(asked).toContain('Insufficient permissions')
  })

  it('never lets a failed look stop a publish', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const publish = vi.fn()
    await publishWithRedirects({client: recordingClient(dataset, {failFetch: true}), target, publish, confirm: vi.fn()})
    expect(publish).toHaveBeenCalledOnce()
    warn.mockRestore()
  })
})

describe('the whole loop: rename, then visit the old address', () => {
  it('sends the old addresses to the new ones, and keeps doing so when the page moves again', async () => {
    const client = recordingClient(dataset)
    const plan = await planPublishRedirects({
      client,
      id: 'a-b',
      type: 'page',
      draft: {...slug('bee'), ...parent('a')},
      published: dataset.find((doc) => doc._id === 'a-b') ?? null,
    })
    await createRedirects(client, plan!)

    // The publish happens: the page has its new slug, and the redirects are there.
    const renamed = (to: string): Document[] => [
      ...dataset.map((doc) => (doc._id === 'a-b' ? {...doc, slug: {_type: 'slug', current: to}} : doc)),
      ...client.writes,
    ]
    const lookUp = async (live: Document[], pathname: string) => {
      const path = redirectPath(pathname)!
      return redirectTarget(
        await createContentLoader(memorySource(live)).loadPublished(REDIRECT_QUERY, {path}),
        new URL(path, 'https://example.org'),
      )
    }

    const first = renamed('bee')
    expect(await lookUp(first, '/a/b')).toEqual({to: '/a/bee', status: 301})
    expect(await lookUp(first, '/a/b/c/d/')).toEqual({to: '/a/bee/c/d', status: 301})

    // It moves again. Nothing is written, and the old addresses reach the newest one: no chains.
    const second = renamed('bi')
    expect(await lookUp(second, '/a/b')).toEqual({to: '/a/bi', status: 301})
    expect(await lookUp(second, '/a/b/c')).toEqual({to: '/a/bi/c', status: 301})
  })

  it('writes the same documents however many times it is made', async () => {
    const client = recordingClient(dataset)
    const plan = await planPublishRedirects({
      client,
      id: 'x-c',
      type: 'page',
      draft: slug('c'),
      published: dataset.find((doc) => doc._id === 'x-c') ?? null,
    })
    expect(redirectDocuments(plan!)).toEqual(redirectDocuments(plan!))
    expect(redirectDocuments(plan!)[0]._id).toBe(redirectId('/x/c'))
  })
})

describe('the Studio’s Publish', () => {
  const original = Object.assign(
    (() => ({label: 'Publish', disabled: false, onHandle: vi.fn()})) as unknown as DocumentActionComponent,
    {action: 'publish' as const},
  )
  const other = Object.assign((() => null) as unknown as DocumentActionComponent, {action: 'delete' as const})
  const context = (schemaType: string) => ({schemaType, getClient: () => recordingClient(dataset)})

  it('is extended for pages and posts, and nothing else is touched', () => {
    for (const type of ['page', 'post']) {
      const [publish, del] = withRedirectsOnPublish([original, other], context(type))
      expect(publish).not.toBe(original)
      expect(publish.action).toBe('publish')
      expect(del).toBe(other)
    }
    for (const type of ['redirect', 'siteSettings']) {
      expect(withRedirectsOnPublish([original, other], context(type))).toEqual([original, other])
    }
  })

  it('looks like the Publish it extends: its label, and whether it can be pressed', () => {
    const Action = createPublishWithRedirects(original, context('page'))
    let seen: ReturnType<DocumentActionComponent> = null
    const props = {id: 'a-b', type: 'page', draft: null, published: null, version: null} as never
    renderToStaticMarkup(
      createElement(() => {
        seen = Action(props)
        return null
      }),
    )
    expect(seen).toMatchObject({label: 'Publish', disabled: false})
    // No question open until the editor presses it.
    expect((seen as {dialog?: unknown} | null)?.dialog).toBeFalsy()
  })
})

describe('what the editor sees', () => {
  it('lays out what moves, what will be made, and what is left alone', async () => {
    const data = [
      ...dataset,
      {
        _id: 'r-mine',
        _type: 'redirect',
        from: '/a/b',
        to: {_type: 'link', linkType: 'url', url: 'https://example.org/x'},
      },
    ]
    const plan = await planPublishRedirects({
      client: recordingClient(data),
      id: 'a-b',
      type: 'page',
      draft: {...slug('bee'), ...parent('a')},
      published: data.find((doc) => doc._id === 'a-b') ?? null,
    })
    const html = renderToStaticMarkup(createElement(RedirectsMessage, {request: {kind: 'redirects', plan: plan!}}))
    expect(html).toContain('This page moves from /a/b to /a/bee, and 3 pages below it move with it.')
    expect(html).toContain('<li>/a/b/c → /a/bee/c</li>')
    expect(html).toContain('3 redirects will be made')
    expect(html).toContain('/a/b already redirects to https://example.org/x, so it is left as it is.')
  })

  it('says what went wrong, and what that means, when the redirects could not be made', () => {
    const html = renderToStaticMarkup(
      createElement(RedirectsMessage, {request: {kind: 'failed', message: 'Insufficient permissions'}}),
    )
    expect(html).toContain('Insufficient permissions')
    expect(html).toContain('publish anyway')
  })
})
