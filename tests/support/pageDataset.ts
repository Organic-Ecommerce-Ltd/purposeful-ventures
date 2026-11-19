import type {Document} from './memorySource'

const ref = (id: string) => ({_type: 'reference', _ref: id})

/** A page. `parent` is the id of its parent page, if any. */
export const page = (id: string, slug: string, parent?: string, extra: Record<string, unknown> = {}): Document => ({
  _id: id,
  _type: 'page',
  title: id,
  slug: {_type: 'slug', current: slug},
  ...(parent ? {parent: ref(parent)} : {}),
  ...extra,
})

/**
 * A small site that is awkward on purpose:
 *  - a chain five levels deep (the most there can be): /a/b/c/d/e
 *  - the same slug at different places: /b, /a/b and /x/c, /a/b/c
 *  - the homepage, and a page under it (/home/team)
 *  - an orphan whose parent was deleted
 */
export const pages: Document[] = [
  page('home', 'home'),
  page('home-team', 'team', 'home'),
  page('a', 'a'),
  page('a-b', 'b', 'a'),
  page('a-b-c', 'c', 'a-b'),
  page('a-b-c-d', 'd', 'a-b-c'),
  page('a-b-c-d-e', 'e', 'a-b-c-d'),
  page('b', 'b'),
  page('x', 'x'),
  page('x-c', 'c', 'x'),
  page('lost', 'lost', 'deleted-parent'),
]

/** The path each page above is served at. */
export const expectedPaths: Record<string, string> = {
  home: '/',
  'home-team': '/home/team',
  a: '/a',
  'a-b': '/a/b',
  'a-b-c': '/a/b/c',
  'a-b-c-d': '/a/b/c/d',
  'a-b-c-d-e': '/a/b/c/d/e',
  b: '/b',
  x: '/x',
  'x-c': '/x/c',
  // Its parent is gone, so it is treated as a top-level page, as the Studio's page tree shows it.
  lost: '/lost',
}
