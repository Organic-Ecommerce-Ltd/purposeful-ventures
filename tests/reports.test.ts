import {describe, expect, it} from 'vitest'
import {redirectTarget} from '../app/lib/redirects.server'
import {createContentLoader} from '../app/lib/sanity/content'
import {PAGE_QUERY, REDIRECT_QUERY} from '../app/lib/sanity/queries'
import {redirectPath} from '../sanity/linkRule'
import {renderBlock} from './support/blocks'
import {memorySource, type Document} from './support/memorySource'
import {publishErrors} from './support/studio'

const PDF = 'https://cdn.sanity.io/files/p/d/review.pdf'
const ELSEWHERE = 'https://example.org/review'
const asset = {_id: 'file-a-pdf', _type: 'sanity.fileAsset', url: PDF, size: 2400000, extension: 'pdf'}
const file = {_type: 'file', asset: {_type: 'reference', _ref: asset._id}}
const report = (fields: Record<string, unknown>, _id = 'report'): Document => ({
  _id,
  _type: 'report',
  title: 'Annual review',
  date: '2026-06-01',
  ...fields,
})

describe('what a report needs', () => {
  it('is a PDF or a web address: either, but not neither', async () => {
    expect(await publishErrors(report({file}), [asset])).toEqual([])
    expect(await publishErrors(report({externalUrl: ELSEWHERE}))).toEqual([])
    expect(await publishErrors(report({}))).toEqual([expect.stringMatching(/^file: Upload a PDF, or/)])
    // What is left when an editor removes the PDF.
    expect(await publishErrors(report({file: {_type: 'file'}}))).toEqual([expect.stringMatching(/^file: /)])
  })

  it('is a real web address', async () => {
    expect(await publishErrors(report({externalUrl: 'javascript:alert(1)'}))).not.toEqual([])
  })
})

describe('a report’s card', () => {
  /** The feed on a page, from the dataset to the HTML. */
  async function feedWith(document: Document) {
    const page = {
      _id: 'p',
      _type: 'page',
      slug: {current: 'reports'},
      pageBuilder: [{_type: 'contentFeed', _key: 'f', docType: 'report'}],
    }
    const content = createContentLoader(memorySource([page, document, asset]))
    const {initial} = await content.load({enabled: false, perspective: 'published'}, PAGE_QUERY, {
      slug: 'reports',
      path: 'reports',
      ancestorSlugs: [],
      ancestorPaths: [],
    })
    return renderBlock(initial.data!.pageBuilder![0] as never)
  }

  it('downloads the PDF, even when there is a web address too', async () => {
    const out = await feedWith(report({file, externalUrl: ELSEWHERE}))
    expect(out).toContain(`href="${PDF}?dl="`)
    expect(out).not.toContain(ELSEWHERE)
  })

  it('goes to the web address when there is no PDF', async () => {
    const out = await feedWith(report({externalUrl: ELSEWHERE}))
    expect(out).toContain(`href="${ELSEWHERE}"`)
    expect(out).not.toContain('download=')
  })
})

describe('a report’s old addresses', () => {
  const OLD = '/wp-content/uploads/2023/Review 2023.pdf'
  const lookUp = async (documents: Document[], pathname: string) => {
    const {loadPublished} = createContentLoader(memorySource([asset, ...documents]))
    const path = redirectPath(pathname)!
    return redirectTarget(await loadPublished(REDIRECT_QUERY, {path}), new URL(pathname, 'https://example.com'))
  }

  it('send visitors to the report for good (301)', async () => {
    const encoded = '/wp-content/uploads/2023/Review%202023.pdf'
    expect(await lookUp([report({file, legacyPaths: ['/a', OLD]})], encoded)).toEqual({to: `${PDF}?dl=`, status: 301})
    expect(await lookUp([report({externalUrl: ELSEWHERE, legacyPaths: [OLD]})], OLD)).toEqual({
      to: ELSEWHERE,
      status: 301,
    })
  })

  it('give way to a redirect an editor made', async () => {
    const redirect = {_id: 'r', _type: 'redirect', from: OLD, to: {linkType: 'url', url: '/reports'}, permanent: false}
    expect(await lookUp([report({file, legacyPaths: [OLD]}), redirect], OLD)).toEqual({to: '/reports', status: 302})
  })

  it('do nothing for a draft, a report with nowhere to go, or any other address', async () => {
    expect(await lookUp([report({file, legacyPaths: [OLD]}, 'drafts.report')], OLD)).toBeNull()
    expect(await lookUp([report({legacyPaths: [OLD]})], OLD)).toBeNull()
    expect(await lookUp([report({file, legacyPaths: [OLD]}), report({file}, 'other')], '/elsewhere')).toBeNull()
  })

  it('never send visitors round in circles, when the web address is the old address in full', async () => {
    const circular = report({
      externalUrl: 'https://example.com/old/Review%202023.pdf',
      legacyPaths: ['/old/Review 2023.pdf'],
    })
    expect(await lookUp([circular], '/old/Review%202023.pdf')).toBeNull()
    const elsewhere = report({externalUrl: 'https://example.org/old/review.pdf', legacyPaths: ['/old/review.pdf']})
    expect(await lookUp([elsewhere], '/old/review.pdf')).toMatchObject({to: 'https://example.org/old/review.pdf'})
  })

  it('are checked as an editor types them', async () => {
    const errors = (legacyPaths: string[], others: Document[] = []) =>
      publishErrors(report({file, legacyPaths}), [asset, ...others])
    expect(await errors([OLD, '/old-review'])).toEqual([])
    expect(await errors(['https://old.example/review.pdf'])).toEqual([expect.stringContaining('starts with /')])
    expect(await errors(['/old-review/'])).toEqual([expect.stringContaining('Write it as /old-review')])
    expect(await errors(['/studio/review'])).toEqual([expect.stringContaining('belongs to the app')])
    expect(await errors(['/twice', '/twice'])).not.toEqual([])
  })

  it('are refused when something else uses them', async () => {
    const errors = (other: Document) => publishErrors(report({file, legacyPaths: ['/old-review']}), [asset, other])
    const taken = (by: string) => [expect.stringContaining(`${by} already uses this address`)]
    expect(await errors({_id: 'r', _type: 'redirect', from: '/old-review'})).toEqual(taken('A redirect'))
    expect(await errors(report({file, legacyPaths: ['/old-review']}, 'other'))).toEqual(taken('Another report'))
    expect(await errors({_id: 'p', _type: 'page', slug: {current: 'old-review'}})).toEqual(taken('A page'))
    // Its own published version, or one waiting in a release, isn't something else.
    const own = report({file, legacyPaths: ['/old-review']})
    const waiting = {...own, _id: 'versions.spring.report'}
    expect(await publishErrors({...own, _id: 'drafts.report'}, [asset, own, waiting])).toEqual([])
  })

  it.each([
    ['post', '/blog/live'],
    ['caseStudy', '/our-work/case-studies/live'],
    ['announcement', '/insights/announcements/live'],
  ])('are refused when a %s lives there', async (_type, address) => {
    const live = {_id: 'live', _type, slug: {current: 'live'}}
    expect(await publishErrors(report({file, legacyPaths: [address]}), [asset, live])).toEqual([
      expect.stringContaining('A page already uses this address'),
    ])
  })
})
