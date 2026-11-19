import {describe, expect, it, vi} from 'vitest'
import {BLOG_PATH} from '../sanity/siteConfig'
import {fakeDocumentStore, locate, locationParams, watchLocations} from './support/locations'
import {page, pages} from './support/pageDataset'

/**
 * Where Presentation says a document is shown on the site: the banner above the document in the Studio,
 * whose links open each place in Presentation (sanity/presentation/resolve.ts). Global blocks have their
 * own tests in globalBlocks.test.ts.
 */

describe('where Presentation says a document is shown', () => {
  it('a page: at its address, which its parents decide', async () => {
    const {state} = await locate(pages, {id: 'a-b-c', type: 'page'})
    expect(state).toEqual({locations: [{title: 'a-b-c', href: '/a/b/c'}]})
  })

  it('the home page: at the root', async () => {
    const {state} = await locate(pages, {id: 'home', type: 'page'})
    expect(state).toEqual({locations: [{title: 'home', href: '/'}]})
  })

  it('a page with no slug yet: nowhere', async () => {
    const {state} = await locate([{_id: 'new', _type: 'page', title: 'New'}], {id: 'new', type: 'page'})
    expect(state).toBeNull()
  })

  it('a page: in the draft Presentation is showing, in the perspective and variant it is showing', async () => {
    const moved = page('drafts.a-b-c', 'c', 'x')
    const {state, calls} = await locate([...pages, moved], {
      id: 'a-b-c',
      type: 'page',
      perspectiveStack: ['drafts'],
      variant: 'summer',
    })
    expect(state).toEqual({locations: [{title: 'drafts.a-b-c', href: '/x/c'}]})
    expect(calls.map((call) => call.options)).toMatchObject([{perspective: ['drafts'], variant: 'summer'}])
  })

  it('a page: at its live address, when Presentation is showing published content', async () => {
    const moved = page('drafts.a-b-c', 'c', 'x')
    const {state} = await locate([...pages, moved], {id: 'a-b-c', type: 'page', perspectiveStack: ['published']})
    expect(state).toEqual({locations: [{title: 'a-b-c', href: '/a/b/c'}]})
  })

  it('a post: at its address, and on the blog', async () => {
    const post = {_id: 'post-1', _type: 'post', title: 'Hello', slug: {_type: 'slug', current: 'hello'}}
    const {state} = await locate([post], {id: 'post-1', type: 'post'})
    expect(state).toEqual({
      locations: [
        {title: 'Hello', href: `${BLOG_PATH}/hello`},
        {title: 'Blog index', href: BLOG_PATH},
      ],
    })
  })

  it('site settings: on every page, with a way to open the home page', async () => {
    const {state} = await locate([], {id: 'siteSettings', type: 'siteSettings'})
    expect(state).toMatchObject({tone: 'caution', locations: [{title: 'Home page', href: '/'}]})
    expect(state?.message).toMatch(/every page/)
  })

  it('a type with no address of its own: no banner', async () => {
    const {state} = await locate([], {id: 'r', type: 'redirect'})
    expect(state).toBeNull()
  })
})

describe('as editors change things', () => {
  it('a page: follows its parent to a new address', async () => {
    const store = fakeDocumentStore(pages)
    const {states, stop} = watchLocations(store, locationParams({id: 'a-b-c', type: 'page'}))
    try {
      await vi.waitFor(() => expect(states.at(-1)).toEqual({locations: [{title: 'a-b-c', href: '/a/b/c'}]}))
      store.change(page('a-b', 'bee', 'a'))
      await vi.waitFor(() => expect(states.at(-1)).toEqual({locations: [{title: 'a-b-c', href: '/a/bee/c'}]}))
    } finally {
      stop()
    }
  })

  it('a post: follows its own new slug', async () => {
    const post = {_id: 'post-1', _type: 'post', title: 'Hello', slug: {_type: 'slug', current: 'hello'}}
    const store = fakeDocumentStore([post])
    const {states, stop} = watchLocations(store, locationParams({id: 'post-1', type: 'post'}))
    try {
      await vi.waitFor(() => expect(states.at(-1)?.locations?.[0]?.href).toBe(`${BLOG_PATH}/hello`))
      store.change({...post, slug: {_type: 'slug', current: 'hi'}})
      await vi.waitFor(() => expect(states.at(-1)?.locations?.[0]?.href).toBe(`${BLOG_PATH}/hi`))
    } finally {
      stop()
    }
  })
})

describe('when the connection drops', () => {
  it('asks again, waiting longer each time, rather than failing: a failure would replace the whole form', async () => {
    vi.useFakeTimers()
    try {
      const answer = locate(pages, {id: 'a-b-c', type: 'page', failures: 2})
      const settled = expect(answer).resolves.toMatchObject({state: {locations: [{href: '/a/b/c'}]}})
      await vi.advanceTimersByTimeAsync(3_000) // 1 second after the first failure, 2 after the second
      await settled
    } finally {
      vi.useRealTimers()
    }
  })
})
