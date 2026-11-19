import {stegaClean} from '@sanity/client/stega'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {MemoryRouter} from 'react-router'
import {describe, expect, it} from 'vitest'
import {Breadcrumbs} from '../app/components/Breadcrumbs'
import {pageTrail} from '../app/lib/breadcrumbs'
import {createContentLoader, type DraftMode} from '../app/lib/sanity/content'
import {PAGE_QUERY} from '../app/lib/sanity/queries'
import {parsePagePath} from '../sanity/pagePaths'
import {memorySource} from './support/memorySource'
import {seed} from './support/seed'

const VISITOR: DraftMode = {enabled: false, perspective: 'published'}
const EDITOR: DraftMode = {enabled: true, perspective: 'drafts'}

async function loadPage(path: string, draftMode = VISITOR) {
  const route = parsePagePath(path)
  if (route.kind !== 'page') throw new Error(`not a page path: ${path}`)
  const {initial} = await createContentLoader(memorySource(seed)).load(draftMode, PAGE_QUERY, route.params)
  if (!initial.data) throw new Error(`no page at ${path}`)
  return initial.data
}

describe('a page’s breadcrumb trail', () => {
  it('runs from the homepage, down through the pages above, to the page itself', async () => {
    const page = await loadPage('portfolio/case-studies/fictional-academy')
    expect(pageTrail(page, '/portfolio/case-studies/fictional-academy', 'Home')).toEqual([
      {name: 'Home', href: '/'},
      {name: 'Portfolio', href: '/portfolio'},
      {name: 'Case Studies', href: '/portfolio/case-studies'},
      {name: 'Fictional Academy', href: '/portfolio/case-studies/fictional-academy'},
    ])
  })

  it('puts the pages above in order, whatever order they arrive in', () => {
    const ancestors = [
      {title: 'Three', href: '/one/two/three'},
      {title: 'One', href: '/one'},
      {title: 'Two', href: '/one/two'},
    ]
    expect(pageTrail({title: 'Four', ancestors}, '/one/two/three/four', 'Home').map((crumb) => crumb.name)).toEqual([
      'Home',
      'One',
      'Two',
      'Three',
      'Four',
    ])
  })

  it('leaves out a page above that can’t be linked to', () => {
    const ancestors = [
      {title: 'One', href: '/one'},
      {title: null, href: '/one/two'},
      {title: 'Three', href: null},
    ]
    expect(pageTrail({title: 'Four', ancestors}, '/one/two/three/four', 'Home').map((crumb) => crumb.href)).toEqual([
      '/',
      '/one',
      '/one/two/three/four',
    ])
  })

  it('in draft mode, keeps names click-to-edit, with clean links', async () => {
    const page = await loadPage('portfolio/case-studies/fictional-academy', EDITOR)
    const trail = pageTrail(page, '/portfolio/case-studies/fictional-academy', 'Home')
    expect(trail.map((crumb) => crumb.href)).toEqual(trail.map((crumb) => stegaClean(crumb.href)))
    expect(trail.map((crumb) => stegaClean(crumb.name))).toEqual([
      'Home',
      'Portfolio',
      'Case Studies',
      'Fictional Academy',
    ])
  })
})

describe('<Breadcrumbs>', () => {
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      null,
      createElement(Breadcrumbs, {
        trail: [
          {name: 'Home', href: '/'},
          {name: 'Portfolio', href: '/portfolio'},
          {name: 'Case Studies', href: '/portfolio/case-studies'},
        ],
      }),
    ),
  )

  it('is a labelled list of links to the pages above', () => {
    expect(html).toMatch(/^<nav aria-label="Breadcrumb"/)
    expect(html).toContain('<ol')
    expect([...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map((match) => match[1])).toEqual(['/', '/portfolio'])
  })

  it('marks the current page, without linking to it', () => {
    expect(html).toMatch(/<span aria-current="page"[^>]*>Case Studies<\/span>/)
    expect(html).not.toContain('href="/portfolio/case-studies"')
  })
})
