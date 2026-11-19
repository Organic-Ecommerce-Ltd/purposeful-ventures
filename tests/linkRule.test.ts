import {readdirSync, readFileSync, statSync} from 'node:fs'
import {join} from 'node:path'
import {describe, expect, it} from 'vitest'
import {isLocalPath, localPathOr, parseLink, validateLink, validateWebAddress} from '../sanity/linkRule'
import {resolveLink} from '../app/lib/sanity/links'
import {vercelStegaCombine} from '@vercel/stega'

describe('what counts as a link', () => {
  it.each([
    ['/contact', 'path'],
    ['/', 'path'],
    ['/portfolio/case-studies?x=1#top', 'path'],
    ['#pricing', 'anchor'],
    ['#', 'anchor'],
    ['https://example.com', 'http'],
    ['http://example.com/a?b=c', 'http'],
    ['HTTPS://EXAMPLE.COM', 'http'],
    ['mailto:hello@example.com', 'mailto'],
    ['tel:+44 20 7946 0958', 'tel'],
    ['  /padded  ', 'path'],
  ] as const)('accepts %s as a %s link', (value, kind) => {
    expect(parseLink(value)).toEqual({href: value.trim(), kind})
  })

  it.each([
    'contact', // a bare relative path: the Studio used to accept this and the site dropped it
    './contact',
    '../contact',
    '//evil.example/x', // protocol-relative: another site
    '/\\evil.example', // browsers read this as //evil.example
    '/a\\b',
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'data:text/html,hi',
    'vbscript:x',
    'ftp://example.com',
    'https://',
    'mailto:',
    'tel:',
    '#has space',
    '/with\nnewline',
    '/with\u0000nul',
    '',
    '   ',
  ])('rejects %j', (value) => {
    expect(parseLink(value)).toBeNull()
  })

  it('rejects empty values', () => {
    expect(parseLink(null)).toBeNull()
    expect(parseLink(undefined)).toBeNull()
  })
})

describe('one rule for the Studio and the site', () => {
  const cases = [
    '/contact',
    'contact',
    '//evil.example',
    'https://example.com',
    'javascript:alert(1)',
    '#top',
    'mailto:a@b.co',
  ]

  it('validates exactly what the site would render', () => {
    for (const value of cases) {
      expect(validateLink(value) === true, value).toBe(resolveLink(value) !== null)
    }
  })

  it('lets a field be empty, and tells the editor what to use when it is wrong', () => {
    expect(validateLink('')).toBe(true)
    expect(validateLink(undefined)).toBe(true)
    expect(validateLink('contact')).toMatch(/path on this site that starts with \//)
  })

  it('cleans stega before checking, because stega is invisible but breaks a URL', () => {
    const encoded = vercelStegaCombine('/contact', {origin: 'sanity.io', href: '/studio/x'}, false)
    expect(encoded).not.toBe('/contact')
    expect(resolveLink(encoded)).toEqual({href: '/contact', kind: 'path'})
  })

  it('is the only link rule in the schema: no field uses Sanity’s own `.uri()` check', () => {
    const files: string[] = []
    const walk = (directory: string) => {
      for (const entry of readdirSync(directory)) {
        const path = join(directory, entry)
        if (statSync(path).isDirectory()) walk(path)
        else if (path.endsWith('.ts')) files.push(path)
      }
    }
    walk('sanity/schemaTypes')
    const offenders = files.filter((file) => /\.uri\(/.test(readFileSync(file, 'utf8')))
    expect(offenders).toEqual([])
  })
})

describe('web addresses', () => {
  it('are a narrower rule than links, so the site renders whatever the Studio accepts', () => {
    expect(validateWebAddress('https://instagram.com/x')).toBe(true)
    expect(validateWebAddress('')).toBe(true)
    for (const value of ['/contact', 'mailto:a@b.co', '#top', 'instagram.com']) {
      expect(validateWebAddress(value), value).not.toBe(true)
    }
  })
})

describe('redirects stay on this site', () => {
  it('accepts a path on this site', () => {
    expect(isLocalPath('/blog/my-post')).toBe(true)
    expect(localPathOr('/blog/my-post')).toBe('/blog/my-post')
  })

  it.each([
    '//evil.example',
    '/\\evil.example',
    'https://evil.example',
    'javascript:alert(1)',
    'blog',
    '',
    null,
    undefined,
  ])('falls back to / for %j', (value) => {
    expect(localPathOr(value)).toBe('/')
  })

  it('falls back to the path it is told to', () => {
    expect(localPathOr('//evil.example', '/studio/')).toBe('/studio/')
  })
})
