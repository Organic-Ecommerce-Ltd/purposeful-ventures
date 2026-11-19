import {describe, expect, it} from 'vitest'
import {shouldRevalidate} from '../app/root'

type Args = Parameters<typeof shouldRevalidate>[0]
const at = (from: string, to: string, extra: Partial<Args> = {}) =>
  shouldRevalidate({
    currentUrl: new URL(from, 'https://example.com'),
    nextUrl: new URL(to, 'https://example.com'),
    currentParams: {},
    nextParams: {},
    defaultShouldRevalidate: true,
    ...extra,
  } as Args)

describe('site settings (the root loader)', () => {
  it('are not fetched again when a visitor moves to another page', () => {
    expect(at('/portfolio', '/contact')).toBe(false)
    expect(at('/', '/blog/a-post')).toBe(false)
  })

  it('are fetched again when the current page is revalidated (Presentation’s refresh button)', () => {
    expect(at('/portfolio', '/portfolio')).toBe(true)
  })

  it('are fetched again after a form is submitted', () => {
    expect(at('/contact', '/thanks', {formMethod: 'POST'})).toBe(true)
  })

  it('follow React Router’s own decision otherwise', () => {
    expect(at('/portfolio', '/portfolio', {defaultShouldRevalidate: false})).toBe(false)
  })
})
