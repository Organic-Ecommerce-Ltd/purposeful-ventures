import {createElement, type ReactNode} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router'
import {describe, expect, it} from 'vitest'
import {Buttons} from '../app/components/Buttons'
import {SmartLink} from '../app/components/SmartLink'
import {linkTarget, type LinkValue} from '../app/lib/sanity/links'
import {mailtoHref, telHref, validateAnchor, validatePhone, withAnchor} from '../sanity/linkRule'
import {isLinkComplete, link} from '../sanity/schemaTypes/objects/link'

const html = (element: ReactNode) => renderToStaticMarkup(createElement(MemoryRouter, null, element))
type SmartLinkProps = Parameters<typeof SmartLink>[0]
const anchor = (link: LinkValue) => html(createElement(SmartLink, {link, children: 'text'} as SmartLinkProps))

describe('where a link goes', () => {
  it('to a page or post, and to a section of it', () => {
    expect(linkTarget({linkType: 'internal', href: '/portfolio'})).toMatchObject({href: '/portfolio', kind: 'path'})
    expect(linkTarget({linkType: 'internal', href: '/portfolio', anchor: '#our-team'})?.href).toBe(
      '/portfolio#our-team',
    )
    // A page that was deleted resolves to no href: no link, rather than a broken one.
    expect(linkTarget({linkType: 'internal', href: null})).toBeNull()
  })

  it('to an address, a path or a section of this page', () => {
    expect(linkTarget({linkType: 'url', href: 'https://example.com'})?.kind).toBe('http')
    expect(linkTarget({linkType: 'url', href: '/blog?page=2'})?.kind).toBe('path')
    expect(linkTarget({linkType: 'url', href: '#pricing'})?.kind).toBe('anchor')
    expect(linkTarget({linkType: 'url', href: 'javascript:alert(1)'})).toBeNull()
  })

  it('to an email address, with a subject', () => {
    expect(linkTarget({linkType: 'email', email: 'hello@example.com', subject: 'Open day & tours'})?.href).toBe(
      'mailto:hello@example.com?subject=Open%20day%20%26%20tours',
    )
  })

  it('to a phone number written the way people write them', () => {
    expect(linkTarget({linkType: 'phone', phone: '+44 20 7946 0000'})?.href).toBe('tel:+442079460000')
    expect(telHref('(020) 7946-0000')).toBe('tel:02079460000')
    expect(validatePhone('+44 20 7946 0000')).toBe(true)
    expect(validatePhone('call us')).not.toBe(true)
  })

  it('to a file, which downloads', () => {
    expect(linkTarget({linkType: 'file', href: 'https://cdn.sanity.io/files/p/d/abc.pdf'})).toMatchObject({
      href: 'https://cdn.sanity.io/files/p/d/abc.pdf?dl=',
      download: true,
    })
  })

  it('opens in a new tab only where that makes sense', () => {
    expect(linkTarget({linkType: 'url', href: 'https://example.com', newTab: true})?.newTab).toBe(true)
    expect(linkTarget({linkType: 'internal', href: '/contact', newTab: true})?.newTab).toBe(false)
    // A file downloads, so there's no tab to open (even on links saved when files offered one).
    expect(linkTarget({linkType: 'file', href: 'https://cdn.sanity.io/files/p/d/abc.pdf', newTab: true})?.newTab).toBe(
      false,
    )
  })

  it('offers editors a new tab only for web addresses', () => {
    const newTab = (link.fields as Array<{name: string; hidden?: (context: object) => boolean}>).find(
      (field) => field.name === 'newTab',
    )
    const hiddenFor = (linkType: string) => newTab?.hidden?.({parent: {linkType}})
    expect(hiddenFor('url')).toBe(false)
    expect(hiddenFor('file')).toBe(true)
    expect(hiddenFor('internal')).toBe(true)
  })

  it('cleans what editors type', () => {
    expect(withAnchor('/a', '  #team ')).toBe('/a#team')
    expect(mailtoHref('  hello@example.com ')).toBe('mailto:hello@example.com')
    expect(validateAnchor('our-team')).toBe(true)
    expect(validateAnchor('our team')).not.toBe(true)
  })

  it('knows when an editor has finished one', () => {
    expect(isLinkComplete({linkType: 'internal', internal: {_ref: 'page-x'}})).toBe(true)
    expect(isLinkComplete({linkType: 'email'})).toBe(false)
    expect(isLinkComplete({linkType: 'file', file: {asset: {_ref: 'file-x'}}})).toBe(true)
    expect(isLinkComplete(undefined)).toBe(false)
  })
})

describe('<SmartLink>', () => {
  it('routes paths on this site, and opens other addresses safely', () => {
    expect(anchor({linkType: 'internal', href: '/contact'})).toContain('href="/contact"')
    const external = anchor({linkType: 'url', href: 'https://example.com', newTab: true})
    expect(external).toContain('target="_blank"')
    expect(external).toContain('rel="noopener noreferrer"')
  })

  it('downloads files', () => {
    expect(anchor({linkType: 'file', href: 'https://cdn.sanity.io/files/p/d/abc.pdf'})).toMatch(/<a [^>]*download=""/)
  })

  it('keeps the text when a link goes nowhere usable', () => {
    expect(anchor({linkType: 'internal', href: null})).toBe('<span>text</span>')
  })

  it('takes an address the code has too, and only styles what it is told to', () => {
    const plain = html(
      createElement(SmartLink, {
        href: 'https://example.com',
        blank: true,
        className: 'x',
        children: 'text',
      } as SmartLinkProps),
    )
    expect(plain).toBe('<a class="x" href="https://example.com" target="_blank" rel="noopener noreferrer">text</a>')
  })
})

describe('<Buttons>', () => {
  it('puts buttons side by side, each in its own style', () => {
    const out = html(
      createElement(Buttons, {
        buttons: [
          {_key: 'a', label: 'Book a visit', style: 'primary', link: {linkType: 'internal', href: '/contact'}},
          {_key: 'b', label: 'Call us', style: 'secondary', link: {linkType: 'phone', phone: '+44 20 7946 0000'}},
        ],
      }),
    )
    expect(out).toMatch(/^<div class="flex flex-wrap/)
    expect(out).toContain('data-button="primary"')
    expect(out).toContain('data-button="secondary"')
    expect(out).toContain('href="tel:+442079460000"')
  })

  it('renders nothing without any', () => {
    expect(html(createElement(Buttons, {buttons: []}))).toBe('')
  })
})
