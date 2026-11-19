import {describe, expect, it} from 'vitest'
import {listPage, pageCount, pageHref, sliceFor} from '../app/lib/pagination'

const at = (path: string) => listPage(new URL(path, 'https://example.com'))

describe('which page of a list a URL asks for', () => {
  it('is the first page at the list’s own URL', () => {
    expect(at('/blog')).toEqual({kind: 'page', number: 1})
  })

  it('is the page number in ?page', () => {
    expect(at('/blog?page=2')).toEqual({kind: 'page', number: 2})
    expect(at('/blog?page=37')).toEqual({kind: 'page', number: 37})
  })

  it('sends ?page=1 to the list itself, so the first page has one URL, and keeps other parameters', () => {
    expect(at('/blog?page=1')).toEqual({kind: 'redirect', to: '/blog'})
    expect(at('/blog?page=1&utm_source=x')).toEqual({kind: 'redirect', to: '/blog?utm_source=x'})
  })

  it.each(['0', '-1', '1.5', '02', 'abc', '', '9999999'])('finds no page for ?page=%s', (value) => {
    expect(at(`/blog?page=${value}`)).toEqual({kind: 'not-found'})
  })
})

describe('page arithmetic', () => {
  it('slices the items for a page', () => {
    expect(sliceFor(1, 12)).toEqual({start: 0, end: 12})
    expect(sliceFor(3, 12)).toEqual({start: 24, end: 36})
  })

  it('counts at least one page, even for an empty list', () => {
    expect(pageCount(0, 12)).toBe(1)
    expect(pageCount(12, 12)).toBe(1)
    expect(pageCount(13, 12)).toBe(2)
  })

  it('links page 1 to the list itself', () => {
    expect(pageHref('/blog', 1)).toBe('/blog')
    expect(pageHref('/blog', 2)).toBe('/blog?page=2')
  })
})
