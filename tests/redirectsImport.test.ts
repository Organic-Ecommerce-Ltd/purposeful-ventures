import {describe, expect, it} from 'vitest'
import {describeImport, parseCsv, planImport, readRecords} from '../scripts/redirects-import.mjs'
import {redirectId} from '../sanity/redirects'

const read = (csv: string) => readRecords(parseCsv(csv))

describe('reading a spreadsheet', () => {
  it('reads plain rows, with or without a header, and numbers them as the spreadsheet does', () => {
    expect(read('/a,/b,yes\n/c,/d,no\n')).toEqual([
      {row: 1, from: '/a', to: '/b', permanent: 'yes'},
      {row: 2, from: '/c', to: '/d', permanent: 'no'},
    ])
    expect(read('from,to,permanent\n/a,/b,yes\n')).toEqual([{row: 2, from: '/a', to: '/b', permanent: 'yes'}])
  })

  it('finds the columns by name, in any order, whatever the spreadsheet calls them', () => {
    expect(read('Redirect type,New URL,Old URL\n302,/new,/old\n')).toEqual([
      {row: 2, from: '/old', to: '/new', permanent: '302'},
    ])
    expect(read('from,to\n/a,/b\n')[0].permanent).toBe('')
  })

  it('refuses a header with no from and to', () => {
    expect(() => read('one,two\n/a,/b\n')).toThrow('"from" and "to"')
    expect(() => parseCsv('').length).not.toThrow()
    expect(() => readRecords([])).toThrow('no rows')
  })

  it('handles quotes, commas and line breaks inside cells, a byte-order mark and Windows line endings', () => {
    const csv = '﻿from,to\r\n"/a,b","/c ""d"""\r\n/e,"/f\ng"\r\n\r\n'
    expect(parseCsv(csv)).toEqual([
      ['from', 'to'],
      ['/a,b', '/c "d"'],
      ['/e', '/f\ng'],
    ])
  })

  it('reads the tab and semicolon files spreadsheets export', () => {
    expect(parseCsv('from\tto\n/a\t/b\n')).toEqual([
      ['from', 'to'],
      ['/a', '/b'],
    ])
    expect(parseCsv('from;to\n/a;/b\n')[1]).toEqual(['/a', '/b'])
  })

  it('skips blank rows and trims cells', () => {
    expect(parseCsv('/a , /b \n,,\n\n/c,/d')).toEqual([
      ['/a', '/b'],
      ['/c', '/d'],
    ])
  })
})

const pages = [
  {_id: 'page-about', href: '/about'},
  {_id: 'page-team', href: '/about/team'},
  {_id: 'post-news', href: '/blog/news'},
]
const plan = (csv: string, options: Partial<Parameters<typeof planImport>[0]> = {}) =>
  planImport({records: read(csv), pages, existing: [], ...options})

describe('checking the rows', () => {
  it('links a page or post by reference, so the redirect follows it if it moves', () => {
    const {create} = plan('/old-about,/about\n/old-team,/about/team#our-people\n/old-news,/blog/news\n')
    expect(create.map((doc) => doc.to)).toEqual([
      {_type: 'link', linkType: 'internal', internal: {_type: 'reference', _ref: 'page-about'}},
      {_type: 'link', linkType: 'internal', internal: {_type: 'reference', _ref: 'page-team'}, anchor: 'our-people'},
      {_type: 'link', linkType: 'internal', internal: {_type: 'reference', _ref: 'post-news'}},
    ])
    expect(create[0]).toMatchObject({
      _id: redirectId('/old-about'),
      from: '/old-about',
      permanent: true,
      origin: 'imported',
    })
  })

  it('keeps an address as an address: another site, a path with a query, a page that isn’t there yet', () => {
    const result = plan('/a,https://example.org/fair\n/b,/search?q=1\n/c,/future-page\n')
    expect(result.create.map((doc) => doc.to)).toEqual([
      {_type: 'link', linkType: 'url', url: 'https://example.org/fair'},
      {_type: 'link', linkType: 'url', url: '/search?q=1'},
      {_type: 'link', linkType: 'url', url: '/future-page'},
    ])
    expect(result.warnings.map((warning) => warning.row)).toEqual([3])
  })

  it('reads yes and no, 301 and 302, as permanent and temporary', () => {
    const result = plan('/a,/about,\n/b,/about,no\n/c,/about,302\n/d,/about,301\n')
    expect(result.create.map((doc) => doc.permanent)).toEqual([true, false, false, true])
  })

  it('takes the path of a full address, and reads the site’s own origin as paths', () => {
    const result = plan('https://old.example.com/old-about/,https://www.example.com/about\n', {
      site: 'https://www.example.com/',
    })
    expect(result.create[0]).toMatchObject({from: '/old-about'})
    expect(result.create[0].to).toMatchObject({linkType: 'internal', internal: {_ref: 'page-about'}})
  })

  it('stores an address decoded and without a trailing slash, as requests are matched', () => {
    expect(plan('/Old%20Page/,/about\n').create[0].from).toBe('/Old Page')
  })

  it('explains each row it cannot import, and imports none of the problems', () => {
    const result = plan(
      [
        'about,/x',
        '/,/x',
        '/blog,/x',
        '/studio/a,/x',
        '/q?a=1,/x',
        'https://old.example.com/p?id=3,/x',
        '/a,',
        '/a2,mailto:me@example.com',
        '/a3,tel:+442079460000',
        '/a4,#section',
        '/a5,/about#not valid',
        '/a6,javascript:alert(1)',
        '/a7,/about,maybe',
        '/about,/about/team',
        '/loop,/loop',
        '/fine,/about',
      ].join('\n'),
    )
    // A page already lives at /about (row 14): that is a warning, not a problem, so it is still imported.
    expect(result.create.map((doc) => doc.from)).toEqual(['/about', '/fine'])
    expect(result.invalid.map(({row}) => row)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15])
    const said = Object.fromEntries(result.invalid.map(({row, problems}) => [row, problems.join(' ')]))
    expect(said[1]).toContain('starts with /')
    expect(said[2]).toContain('homepage')
    expect(said[3]).toContain('blog itself')
    expect(said[4]).toContain('belongs to the app')
    expect(said[6]).toContain('query string')
    expect(said[7]).toBe('No destination.')
    expect(said[8]).toContain('not an email or phone')
    expect(said[10]).toContain('#section')
    expect(said[13]).toContain('yes or no')
    expect(said[15]).toContain('itself')
    // A page already lives at /about: the redirect is allowed, but would only apply once the page is gone.
    expect(result.warnings.find((warning) => warning.row === 14)?.text).toContain('lives at /about')
  })

  it('refuses the same old address twice, naming the first row', () => {
    const result = plan('/a,/about\n/a,/about/team\n')
    expect(result.create).toHaveLength(1)
    expect(result.invalid).toEqual([{row: 2, from: '/a', problems: ['/a is also on row 1.']}])
  })

  it('points out redirects that lead into other redirects', () => {
    const result = plan('/old-a,/old-b\n/old-b,/about\n')
    expect(result.warnings.map((warning) => warning.text)).toContain(
      '/old-b is itself redirected, so visitors take two steps. Point this at the final address.',
    )
  })
})

describe('what is already in the dataset', () => {
  const existing = [
    {_id: 'r-same', from: '/same', ref: 'page-about', permanent: true},
    {_id: 'r-other', from: '/other', url: 'https://example.org/elsewhere', permanent: true},
    {_id: 'drafts.r-draft', from: '/draft', ref: 'page-team'},
  ]
  const csv = '/new,/about\n/same,/about\n/other,/about\n/draft,/about\n'

  it('skips what already exists, and never changes a redirect unless told to', () => {
    const result = plan(csv, {existing})
    expect(result.create.map((doc) => doc.from)).toEqual(['/new'])
    expect(result.same).toEqual([2])
    expect(result.blocked.map(({row, draft}) => [row, draft])).toEqual([
      [3, false],
      [4, true],
    ])
    expect(result.replace).toEqual([])
  })

  it('with --update, points an existing redirect somewhere new, keeping its id, but never touches a draft', () => {
    const result = plan(csv, {existing, update: true})
    expect(result.replace.map((doc) => [doc._id, doc.from])).toEqual([['r-other', '/other']])
    expect(result.blocked.map(({row}) => row)).toEqual([4])
  })

  it('makes the same documents if the file is imported again', () => {
    const first = plan('/new,/about\n')
    const again = plan('/new,/about\n', {
      existing: [{_id: first.create[0]._id, from: '/new', ref: 'page-about', permanent: true}],
    })
    expect(again.create).toEqual([])
    expect(again.same).toEqual([1])
  })
})

describe('the report', () => {
  const result = plan('/a,/about\n/bad,\n')

  it('says what it would do, and that a dry run wrote nothing', () => {
    const text = describeImport(result, {apply: false}).join('\n')
    expect(text).toContain('Read 2 rows.')
    expect(text).toContain('1 new redirect to make')
    expect(text).toContain('1 row can’t be imported')
    expect(text).toContain('row 2  /bad')
    expect(text).toContain('No destination.')
    expect(text).toContain('dry run: nothing was written')
  })

  it('does not say it when it is for real', () => {
    expect(describeImport(result, {apply: true}).join('\n')).not.toContain('dry run')
  })
})
