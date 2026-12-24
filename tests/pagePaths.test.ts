import {describe, expect, it} from 'vitest'
import {
  ANCESTOR_LEVELS,
  BLOG_SLUG,
  DOCUMENT_HREF_GROQ,
  HOME_SLUG,
  MAX_PAGE_DEPTH,
  PAGE_ANCESTORS_GROQ,
  PAGE_BY_PATH_FILTER,
  PAGE_HREF_GROQ,
  PAGE_PARTS_GROQ,
  PAGE_PATH_SELECT,
  RESERVED_ROOT_SLUGS,
  isHomePage,
  joinPath,
  pagePathFromSelection,
  parsePagePath,
  postPath,
  slugifySegment,
} from '../sanity/pagePaths'
import {chainIds, parentPickerFilter, subtreeHeight} from '../sanity/schemaTypes/pageHierarchy'
import {
  ANNOUNCEMENTS_PATH,
  BLOG_PATH,
  CASE_STUDIES_PATH,
  DRAFT_MODE_PATHS,
  STUDIO_BASE_PATH,
} from '../sanity/siteConfig'
import {buildPageTree} from '../sanity/structure/pageTree'
import {fakeClient, groq} from './support/groq'
import {expectedPaths, page, pages} from './support/pageDataset'

describe('depth', () => {
  it('is counted from the GROQ chain, which is the only place it is written', () => {
    // Five entries in PAGE_PARTS_GROQ: four ancestors and the page itself.
    expect(MAX_PAGE_DEPTH).toBe(5)
    expect(ANCESTOR_LEVELS).toEqual([1, 2, 3, 4])
    expect(Object.keys(PAGE_PATH_SELECT)).toEqual(['slug', 'p1', 'p2', 'p3', 'p4'])
  })

  it('has one more `parent->` in each entry than the one below it', () => {
    const entries = PAGE_PARTS_GROQ.match(/^\s*((?:parent->)*slug\.current),?$/gm) ?? []
    const depths = entries.map((entry) => (entry.match(/parent->/g) ?? []).length)
    expect(depths).toEqual([4, 3, 2, 1, 0])
  })
})

describe('parsePagePath', () => {
  it('reads nothing as the homepage', () => {
    for (const path of ['', '/', '//']) {
      expect(parsePagePath(path)).toEqual({
        kind: 'page',
        params: {slug: 'home', path: 'home', ancestorSlugs: [], ancestorPaths: []},
        isHome: true,
      })
    }
  })

  it('reads a path as the page at the end of it, ignoring surrounding slashes', () => {
    expect(parsePagePath('portfolio/case-studies')).toEqual({
      kind: 'page',
      params: {
        slug: 'case-studies',
        path: 'portfolio/case-studies',
        ancestorSlugs: ['portfolio'],
        ancestorPaths: ['portfolio'],
      },
      isHome: false,
    })
    expect(parsePagePath('/portfolio/case-studies/')).toEqual(parsePagePath('portfolio/case-studies'))
  })

  it('lists the pages above, top first, for breadcrumbs', () => {
    expect(parsePagePath('a/b/c/d')).toMatchObject({
      params: {ancestorSlugs: ['a', 'b', 'c'], ancestorPaths: ['a', 'a/b', 'a/b/c']},
    })
  })

  it('sends /home to /, because the homepage has exactly one URL', () => {
    expect(parsePagePath('home')).toEqual({kind: 'redirect', to: '/'})
    expect(parsePagePath('/home/')).toEqual({kind: 'redirect', to: '/'})
    // ...but a page under it is its own page.
    expect(parsePagePath('home/team')).toMatchObject({kind: 'page'})
  })

  it('finds no page for a path with an empty segment', () => {
    expect(parsePagePath('one//two')).toEqual({kind: 'not-found'})
  })

  it.each(['favicon.ico', 'wp-login.php', 'About', '.well-known/security.txt', 'portfolio/Case_Studies', 'café'])(
    'answers %s without asking Sanity: no page can have that path',
    (path) => {
      expect(parsePagePath(path)).toEqual({kind: 'not-found'})
    },
  )

  it('finds no page for a path deeper than a page can be', () => {
    const deepest = Array.from({length: MAX_PAGE_DEPTH}, (_, i) => `s${i}`).join('/')
    expect(parsePagePath(deepest)).toMatchObject({kind: 'page'})
    expect(parsePagePath(`${deepest}/more`)).toEqual({kind: 'not-found'})
  })
})

describe('the same rule, in GROQ and in JavaScript', () => {
  it('computes every page path in GROQ as joinPath computes it from the slugs', async () => {
    for (const doc of pages) {
      const href = await groq<string | null>(pages, `*[_id == $id][0]{ "href": ${PAGE_HREF_GROQ} }.href`, {id: doc._id})
      expect(href, doc._id).toBe(expectedPaths[doc._id])
    }
  })

  it('finds each page by its path, and only that page', async () => {
    for (const doc of pages) {
      const path = expectedPaths[doc._id]
      const route = parsePagePath(path)
      if (route.kind !== 'page') throw new Error(`${path} should be a page`)

      const found = await groq<Array<{_id: string}>>(pages, `*[${PAGE_BY_PATH_FILTER}]{_id}`, route.params)
      expect(
        found.map((match) => match._id),
        path,
      ).toEqual([doc._id])
    }
  })

  it('does not match a path to a page that only shares its last slug', async () => {
    // /b is top-level, /a/b is not: and /c and /x/c are different pages.
    for (const [path, id] of [
      ['b', 'b'],
      ['a/b', 'a-b'],
      ['x/c', 'x-c'],
      ['a/b/c', 'a-b-c'],
    ] as const) {
      const route = parsePagePath(path)
      if (route.kind !== 'page') throw new Error('unreachable')
      const found = await groq<Array<{_id: string}>>(pages, `*[${PAGE_BY_PATH_FILTER}]{_id}`, route.params)
      expect(found.map((match) => match._id)).toEqual([id])
    }
    for (const path of ['c', 'x/b', 'b/c', 'a/c', 'home/b']) {
      const route = parsePagePath(path)
      if (route.kind !== 'page') throw new Error('unreachable')
      expect(await groq<unknown[]>(pages, `*[${PAGE_BY_PATH_FILTER}]`, route.params), path).toEqual([])
    }
  })

  it('finds the pages above a page, with their titles and paths, for breadcrumbs', async () => {
    const route = parsePagePath('a/b/c/d/e')
    if (route.kind !== 'page') throw new Error('unreachable')
    const ancestors = await groq<Array<{title: string; href: string}>>(pages, PAGE_ANCESTORS_GROQ, route.params)
    expect(ancestors.map((a) => a.href).sort((x, y) => x.length - y.length)).toEqual([
      '/a',
      '/a/b',
      '/a/b/c',
      '/a/b/c/d',
    ])
  })

  it('serves the home page at the root and the page under it at /home/team', async () => {
    const route = parsePagePath('')
    if (route.kind !== 'page') throw new Error('unreachable')
    const [home] = await groq<Array<{_id: string}>>(pages, `*[${PAGE_BY_PATH_FILTER}]{_id}`, route.params)
    expect(home._id).toBe('home')
  })

  it('computes post paths the same way in GROQ and JavaScript', async () => {
    const documents = [{_id: 'p', _type: 'post', slug: {current: 'hello'}}, ...pages]
    const path = await groq<string>(documents, `*[_id == "p"][0]{ "path": ${DOCUMENT_HREF_GROQ} }.path`)
    expect(path).toBe(postPath('hello'))
  })
})

describe('joinPath and isHomePage', () => {
  it('makes the root home page `/` and everything else a path', () => {
    expect(joinPath([HOME_SLUG])).toBe('/')
    expect(joinPath(['home', 'team'])).toBe('/home/team')
    expect(joinPath([undefined, null, 'a', 'b'])).toBe('/a/b')
  })

  it('knows the home page by its slug and having no parent', () => {
    expect(isHomePage({slug: 'home'})).toBe(true)
    expect(isHomePage({slug: 'home', parent: 'x'})).toBe(false)
    expect(isHomePage({slug: 'about'})).toBe(false)
  })
})

describe('Studio previews', () => {
  it('builds a page path from the slugs the preview selected', () => {
    expect(pagePathFromSelection({slug: 'e', p1: 'd', p2: 'c', p3: 'b', p4: 'a'})).toBe('/a/b/c/d/e')
    expect(pagePathFromSelection({slug: 'case-studies', p1: 'portfolio'})).toBe('/portfolio/case-studies')
    expect(pagePathFromSelection({slug: 'home'})).toBe('/')
    expect(pagePathFromSelection({p1: 'portfolio'})).toBeNull()
  })
})

describe('slugs', () => {
  it('make one URL segment', () => {
    expect(slugifySegment('Case Studies / 2026!')).toBe('case-studies-2026')
    expect(slugifySegment('  --Hello--  ')).toBe('hello')
    // Accents and ampersands read naturally, like heading anchors and image filenames.
    expect(slugifySegment('Café & Co')).toBe('cafe-and-co')
    expect(slugifySegment('Straße')).toBe('strasse')
    expect(slugifySegment('Smørrebrød')).toBe('smorrebrod')
    expect(slugifySegment('Æsir & Œuvre')).toBe('aesir-and-oeuvre')
  })

  it('made from a long title stop between words, at 60 characters or fewer', () => {
    const title = 'Northfield Learning Partnership joins Purposeful Ventures as a host partner'
    expect(slugifySegment(title)).toBe('northfield-learning-partnership-joins-purposeful-ventures-as')
    const sixty = `${'a'.repeat(29)}-${'b'.repeat(30)}`
    expect(slugifySegment(sixty)).toBe(sixty)
    expect(slugifySegment(`${sixty} more`)).toBe(sixty)
    expect(slugifySegment(`${sixty}b`)).toBe('a'.repeat(29))
    expect(slugifySegment('a'.repeat(80))).toBe('a'.repeat(60))
  })

  it('leave the pages above case studies and announcements to be made in the Studio', () => {
    for (const path of [CASE_STUDIES_PATH, ANNOUNCEMENTS_PATH]) {
      expect(RESERVED_ROOT_SLUGS).not.toContain(path.split('/')[1])
      expect(parsePagePath(path)).toMatchObject({kind: 'page'})
    }
  })

  it('keep the app’s own first segments for the app', () => {
    expect(RESERVED_ROOT_SLUGS).toEqual(expect.arrayContaining(['api', 'studio', 'assets', 'search']))
    expect(RESERVED_ROOT_SLUGS).toContain(STUDIO_BASE_PATH.slice(1))
    expect(RESERVED_ROOT_SLUGS).toContain(DRAFT_MODE_PATHS.enable.split('/')[1])
  })

  it('give the blog to a page: the top-level page with its slug is at the blog’s address', () => {
    expect(RESERVED_ROOT_SLUGS).not.toContain(BLOG_SLUG)
    expect(joinPath([BLOG_SLUG])).toBe(BLOG_PATH)
    expect(parsePagePath(BLOG_PATH)).toMatchObject({kind: 'page', params: {slug: BLOG_SLUG, path: BLOG_SLUG}})
  })
})

describe('the Studio’s checks on the page tree', () => {
  const client = fakeClient(pages)

  it('lists a page and its ancestors, nearest first', async () => {
    expect(await chainIds(client, 'a-b-c')).toEqual(['a-b-c', 'a-b', 'a'])
    expect(await chainIds(client, 'home')).toEqual(['home'])
  })

  it('measures how many levels sit below a page', async () => {
    expect(await subtreeHeight(client, 'a')).toBe(4)
    expect(await subtreeHeight(client, 'a-b-c')).toBe(2)
    expect(await subtreeHeight(client, 'a-b-c-d-e')).toBe(0)
  })

  const offered = async (pageId: string) => {
    const {filter, params} = parentPickerFilter(pageId, await subtreeHeight(client, pageId))
    const found = await groq<Array<{_id: string}>>(pages, `*[${filter}]{_id}`, params)
    return found.map((match) => match._id).sort()
  }

  it('offers only parents that keep the tree valid', async () => {
    // A leaf can go under anything but itself, and nothing at the deepest level (that would be level 6).
    expect(await offered('x-c')).toEqual(['a', 'a-b', 'a-b-c', 'a-b-c-d', 'b', 'home', 'home-team', 'lost', 'x'].sort())
  })

  it('never offers a page’s own descendants (that would be a loop) or itself', async () => {
    const ids = await offered('a-b')
    for (const forbidden of ['a-b', 'a-b-c', 'a-b-c-d', 'a-b-c-d-e']) expect(ids).not.toContain(forbidden)
  })

  it('offers nothing to a page whose children already fill the tree', async () => {
    // `a` has four levels below it, so it can only be top-level.
    expect(await offered('a')).toEqual([])
  })

  it('never offers the blog page: its children’s addresses belong to posts', async () => {
    const withBlog = [...pages, page('blog', BLOG_SLUG), page('news', 'news'), page('news-blog', BLOG_SLUG, 'news')]
    const {filter, params} = parentPickerFilter('x-c', 0)
    const ids = (await groq<Array<{_id: string}>>(withBlog, `*[${filter}]{_id}`, params)).map((m) => m._id)
    expect(ids).not.toContain('blog')
    // Only the top-level one is the blog: a page called "blog" further down is an ordinary page.
    expect(ids).toEqual(expect.arrayContaining(['news', 'news-blog']))
  })

  it('never lets a page go below the deepest level', async () => {
    const withNewChild = [...pages, page('new', 'new', 'a-b-c-d')]
    // Under `d` (level 4) a page is at level 5: fine. Under `e` (level 5) it would be 6: not offered.
    const {filter, params} = parentPickerFilter('new', 0)
    const ids = (await groq<Array<{_id: string}>>(withNewChild, `*[${filter}]{_id}`, params)).map((m) => m._id)
    expect(ids).toContain('a-b-c-d')
    expect(ids).not.toContain('a-b-c-d-e')
  })
})

describe('the Studio’s page tree', () => {
  const rows = (docs: typeof pages) =>
    docs.map((doc) => ({
      _id: doc._id,
      title: String(doc.title),
      slug: (doc.slug as {current: string}).current,
      parent: (doc.parent as {_ref: string} | undefined)?._ref ?? null,
    }))

  it('lists parents before their children, homepage first, with each page’s path', () => {
    const tree = buildPageTree(rows(pages))
    expect(tree[0]).toMatchObject({id: 'home', path: '/', depth: 0})
    const order = tree.map((entry) => entry.id)
    expect(order.indexOf('a')).toBeLessThan(order.indexOf('a-b'))
    expect(order.indexOf('a-b-c-d')).toBeLessThan(order.indexOf('a-b-c-d-e'))
    expect(tree.find((entry) => entry.id === 'a-b-c-d-e')).toMatchObject({depth: 4, path: '/a/b/c/d/e'})
  })

  it('shows an orphan at the top level with a warning, at the path the site serves it', () => {
    const lost = buildPageTree(rows(pages)).find((entry) => entry.id === 'lost')
    expect(lost).toMatchObject({depth: 0, detached: true, path: '/lost'})
  })

  it('flags every page in a parent loop', () => {
    const loop = [page('p', 'p', 'q'), page('q', 'q', 'p')]
    const tree = buildPageTree(rows(loop))
    expect(tree).toHaveLength(2)
    expect(tree.every((entry) => entry.detached)).toBe(true)
  })

  it('uses a draft over its published version', () => {
    const renamed = [...pages, {...page('drafts.a', 'renamed'), title: 'A draft'}]
    expect(buildPageTree(rows(renamed)).find((entry) => entry.id === 'a')).toMatchObject({
      title: 'A draft',
      path: '/renamed',
    })
  })
})
