import {describe, expect, it} from 'vitest'
import {redirectTarget} from '../app/lib/redirects.server'
import {createContentLoader} from '../app/lib/sanity/content'
import {REDIRECT_QUERY} from '../app/lib/sanity/queries'
import {redirectPath} from '../sanity/linkRule'
import {memorySource, type Document} from './support/memorySource'
import {seed} from './support/seed'

const redirect = (from: string, to: Record<string, unknown>, permanent?: boolean): Document => ({
  _id: `redirect-${from}`,
  _type: 'redirect',
  from,
  to: {_type: 'link', ...to},
  ...(permanent === undefined ? {} : {permanent}),
})

const dataset = [
  ...seed,
  redirect('/about-us', {linkType: 'internal', internal: {_type: 'reference', _ref: 'page-contact'}}),
  redirect('/old-post', {
    linkType: 'internal',
    internal: {_type: 'reference', _ref: 'post-five-questions-every-open-day-should-answer'},
    anchor: 'the-questions-behind-the-questions',
  }),
  redirect('/call-us', {linkType: 'phone', phone: '+44 20 7946 0000'}),
  redirect('/old-site/news.html', {linkType: 'url', url: '/blog'}, false),
  redirect('/elsewhere', {linkType: 'url', url: 'https://example.com/new-home'}),
  redirect('/loop', {linkType: 'url', url: '/loop/'}),
  redirect('/full-loop', {linkType: 'url', url: 'https://example.org/full-loop/?from=here'}),
  redirect('/bad', {linkType: 'url', url: 'javascript:alert(1)'}),
  {...redirect('/draft-only', {linkType: 'url', url: '/contact'}), _id: 'drafts.redirect-draft-only'},
]
const content = createContentLoader(memorySource(dataset))
const lookUp = async (pathname: string) => {
  const path = redirectPath(pathname)
  if (!path) return null
  return redirectTarget(await content.loadPublished(REDIRECT_QUERY, {path}), new URL(pathname, 'https://example.org'))
}

describe('which address a redirect starts from', () => {
  it.each([
    ['/about-us', '/about-us'],
    ['/about-us/', '/about-us'],
    ['/About%20Us', '/About Us'],
    ['/', '/'],
  ])('reads %s as %s', (pathname, path) => {
    expect(redirectPath(pathname)).toBe(path)
  })

  it.each(['about-us', '//evil.example', '', null])('is no address for %j', (pathname) => {
    expect(redirectPath(pathname)).toBeNull()
  })
})

describe('redirects', () => {
  it('send an old address to a page, by reference, so it follows the page if it moves (301)', async () => {
    expect(await lookUp('/about-us')).toEqual({to: '/contact', status: 301})
    expect(await lookUp('/about-us/')).toEqual({to: '/contact', status: 301})
  })

  it('can be temporary (302), and can point anywhere, including another site', async () => {
    expect(await lookUp('/old-site/news.html')).toEqual({to: '/blog', status: 302})
    expect(await lookUp('/elsewhere')).toEqual({to: 'https://example.com/new-home', status: 301})
  })

  it('can go to a post, and to a section of it', async () => {
    expect(await lookUp('/old-post')).toEqual({
      to: '/blog/five-questions-every-open-day-should-answer#the-questions-behind-the-questions',
      status: 301,
    })
  })

  it('never send an address to itself, to something that isn’t a link, or to a phone or email', async () => {
    expect(await lookUp('/loop')).toBeNull()
    expect(await lookUp('/full-loop')).toBeNull()
    expect(await lookUp('/bad')).toBeNull()
    expect(await lookUp('/call-us')).toBeNull()
  })

  it('only ever use published redirects', async () => {
    expect(await lookUp('/draft-only')).toBeNull()
  })

  it('find nothing for an address without one', async () => {
    expect(await lookUp('/nothing-here')).toBeNull()
  })
})
