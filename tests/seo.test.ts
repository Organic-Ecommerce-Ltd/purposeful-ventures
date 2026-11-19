import {describe, expect, it} from 'vitest'
import {blogPostingJsonLd, breadcrumbJsonLd, buildMeta, pageSeo, postSeo, siteJsonLd} from '../app/lib/seo'

describe('breadcrumb structured data', () => {
  it('lists the trail top first, numbered from 1', () => {
    expect(
      breadcrumbJsonLd([
        {name: 'Example', url: 'https://example.com/'},
        {name: 'Portfolio', url: 'https://example.com/portfolio'},
      ]),
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {'@type': 'ListItem', position: 1, name: 'Example', item: 'https://example.com/'},
        {'@type': 'ListItem', position: 2, name: 'Portfolio', item: 'https://example.com/portfolio'},
      ],
    })
  })
})

describe('site structured data, for the homepage', () => {
  it('names the website and the organisation behind it, with its profiles elsewhere', () => {
    const [website, organization] = siteJsonLd({
      name: 'Example',
      url: 'https://example.com/',
      logo: 'https://example.com/apple-touch-icon.png',
      sameAs: ['https://www.instagram.com/example'],
    })
    expect(website).toMatchObject({'@type': 'WebSite', name: 'Example', url: 'https://example.com/'})
    expect(organization).toMatchObject({
      '@type': 'Organization',
      logo: 'https://example.com/apple-touch-icon.png',
      sameAs: ['https://www.instagram.com/example'],
    })
  })

  it('leaves out profiles it doesn’t have', () => {
    expect(siteJsonLd({name: 'Example', url: 'https://example.com/'})[1]).not.toHaveProperty('sameAs')
  })

  it('makes the organisation one thing, which the website names as its publisher', () => {
    const [website, organization] = siteJsonLd({name: 'Example', url: 'https://example.com/'})
    expect(organization['@id']).toBe('https://example.com/#organization')
    expect(website).toMatchObject({
      '@id': 'https://example.com/#website',
      publisher: {'@id': 'https://example.com/#organization'},
    })
  })

  it('places the organisation in its locations', () => {
    const [, organization] = siteJsonLd({name: 'Example', url: 'https://example.com/', locations: ['Leeds', 'Lisbon']})
    expect(organization.location).toEqual([
      {'@type': 'Place', name: 'Leeds', address: {'@type': 'PostalAddress', addressLocality: 'Leeds'}},
      {'@type': 'Place', name: 'Lisbon', address: {'@type': 'PostalAddress', addressLocality: 'Lisbon'}},
    ])
    expect(siteJsonLd({name: 'Example', url: 'https://example.com/'})[1]).not.toHaveProperty('location')
  })

  it('goes into the page as several JSON-LD scripts', () => {
    const scripts = buildMeta({
      title: 'Home',
      jsonLd: siteJsonLd({name: 'Example', url: 'https://example.com/'}),
    }).filter((tag) => 'script:ld+json' in tag)
    expect(scripts).toHaveLength(2)
  })
})

describe('post structured data', () => {
  const post = {url: 'https://example.com/blog/hello', headline: 'Hello', datePublished: '2026-01-01T00:00:00Z'}

  it('credits the same organisation as the homepage, by its @id', () => {
    const posting = blogPostingJsonLd({...post, siteName: 'Example', siteUrl: 'https://example.com/'})
    const organization = {'@type': 'Organization', '@id': 'https://example.com/#organization', name: 'Example'}
    expect(posting).toMatchObject({author: organization, publisher: organization})
    expect(posting.isPartOf).toEqual({'@id': 'https://example.com/#website'})
  })

  it('names no organisation without the site’s name', () => {
    const posting = blogPostingJsonLd({...post, siteUrl: 'https://example.com/'})
    expect(posting).not.toHaveProperty('publisher')
    expect(posting).not.toHaveProperty('author')
  })
})

describe('pages search engines should leave out', () => {
  it('asks them not to index the page', () => {
    expect(buildMeta({title: 'Search', noindex: true})).toContainEqual({name: 'robots', content: 'noindex'})
    expect(buildMeta({title: 'About'})).not.toContainEqual({name: 'robots', content: 'noindex'})
  })

  it('does so for a page or post an editor has hidden', () => {
    const hidden = {title: 'Proposal', seo: {title: null, description: null, image: null, noIndex: true}}
    expect(buildMeta(pageSeo(hidden as never))).toContainEqual({name: 'robots', content: 'noindex'})
    expect(buildMeta(postSeo(hidden as never))).toContainEqual({name: 'robots', content: 'noindex'})
  })

  it('doesn’t for one they haven’t', () => {
    for (const noIndex of [false, null]) {
      const shown = {title: 'About', seo: {title: null, description: null, image: null, noIndex}}
      expect(buildMeta(pageSeo(shown as never))).not.toContainEqual({name: 'robots', content: 'noindex'})
      expect(buildMeta(postSeo(shown as never))).not.toContainEqual({name: 'robots', content: 'noindex'})
    }
    expect(buildMeta(pageSeo({title: 'About', seo: null} as never))).not.toContainEqual({
      name: 'robots',
      content: 'noindex',
    })
  })
})
