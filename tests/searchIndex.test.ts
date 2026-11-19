import {describe, expect, it} from 'vitest'
import {createSearchIndex, restoreIndex, saveIndex, searchIndex} from '../app/lib/search/index.server'
import {snippet} from '../app/lib/search/snippet'
import type {SearchRecord} from '../app/lib/search/types'

const record = (id: string, fields: Partial<SearchRecord> = {}): SearchRecord => ({
  id,
  type: 'page',
  title: id,
  href: `/${id}`,
  headings: '',
  summary: '',
  body: '',
  passage: '',
  ...fields,
})

const ids = (query: string, records: SearchRecord[], options?: Parameters<typeof searchIndex>[2]) =>
  searchIndex(createSearchIndex(records), query, options).results.map((result) => result.id)

describe('search index', () => {
  it('finds a word deep in the body', () => {
    const body = `${'Words about other things. '.repeat(200)}The Theory of Change sits here.`
    expect(ids('theory', [record('impact', {body}), record('other', {body: 'Nothing'})])).toEqual(['impact'])
  })

  it('matches the start of a word', () => {
    expect(ids('math', [record('maths', {body: 'Maths for everyone'})])).toEqual(['maths'])
  })

  it('forgives a small typo', () => {
    expect(ids('acelerate', [record('accelerate', {title: 'Accelerate'})])).toEqual(['accelerate'])
  })

  it('doesn’t stretch short words into other words', () => {
    const records = [record('find', {body: 'Find us in Leeds'}), record('four', {body: 'The four of them'})]
    expect(ids('fund', records)).toEqual([])
    expect(ids('our', records)).toEqual([])
  })

  it('still forgives a typo in a longer word', () => {
    expect(ids('incubaton', [record('incubate', {body: 'Incubation'})])).toEqual(['incubate'])
  })

  it('requires every word', () => {
    const records = [record('both', {body: 'The maths fund'}), record('one', {body: 'Maths only'})]
    expect(ids('maths fund', records)).toEqual(['both'])
  })

  it('ranks a title match above a body match', () => {
    const records = [
      record('in-body', {title: 'Our model', body: 'How we incubate organisations'}),
      record('in-title', {title: 'Incubate', body: 'What it means'}),
    ]
    expect(ids('incubate', records)).toEqual(['in-title', 'in-body'])
  })

  it('filters by type', () => {
    const records = [record('a-page', {body: 'news'}), record('a-post', {type: 'post', body: 'news'})]
    const found = searchIndex(createSearchIndex(records), 'news', {type: 'post'})
    expect(found.results.map((result) => result.id)).toEqual(['a-post'])
    expect(found.total).toBe(1)
  })

  it('pages through results', () => {
    const records = ['a', 'b', 'c'].map((id) => record(id, {body: 'shared word'}))
    const all = ids('shared', records)
    const page = searchIndex(createSearchIndex(records), 'shared', {limit: 1, offset: 1})
    expect(page.results.map((result) => result.id)).toEqual([all[1]])
    expect(page.total).toBe(3)
  })

  it('labels each result', () => {
    const [result] = searchIndex(createSearchIndex([record('p', {type: 'post', body: 'hello'})]), 'hello').results
    expect(result).toMatchObject({type: 'post', typeLabel: 'Post', title: 'p', href: '/p'})
  })

  it('ignores case and accents', () => {
    const records = [record('cafe', {body: 'The Café'}), record('maths', {body: 'maths'})]
    expect(ids('cafe', records)).toEqual(['cafe'])
    expect(ids('MATHS', records)).toEqual(['maths'])
  })

  it('returns nothing for punctuation and emoji', () => {
    const index = createSearchIndex([record('a', {body: 'Something & nothing -- "quoted" 🙂'})])
    for (const query of ['"', '&&', '--', '🙂']) {
      expect(searchIndex(index, query)).toEqual({total: 0, results: []})
    }
  })

  it('shows the passage where the words were found', () => {
    const body = `${'Filler words here. '.repeat(30)}How we use the Theory of Change. ${'More filler. '.repeat(30)}`
    const [result] = searchIndex(createSearchIndex([record('impact', {body})]), 'theory').results
    expect(result.snippet).toContainEqual({text: 'Theory', match: true})
  })

  it('shows the summary when only the title matched', () => {
    const records = [record('fund', {title: 'Maths Excellence Fund', summary: 'A fund we run.', body: 'Other text'})]
    const [result] = searchIndex(createSearchIndex(records), 'excellence').results
    expect(result.snippet.map((part) => part.text).join('')).toBe('A fund we run.')
  })
})

describe('snippet', () => {
  const long = `${'Filler words here. '.repeat(30)}How we use the Theory of Change. ${'More filler. '.repeat(30)}`

  it('highlights the matched word and keeps to the length', () => {
    const parts = snippet(long, ['theory'])
    expect(parts).toContainEqual({text: 'Theory', match: true})
    const text = parts.map((part) => part.text).join('')
    expect(text.replace(/^…|…$/g, '').length).toBeLessThanOrEqual(160)
    expect(text.startsWith('…')).toBe(true)
  })

  it('highlights words that start with a term, ignoring case and accents', () => {
    expect(snippet('Visit the Café today', ['cafe'])).toContainEqual({text: 'Café', match: true})
    expect(snippet('All about maths', ['math'])).toContainEqual({text: 'maths', match: true})
  })

  it('opens the text when nothing matches', () => {
    const parts = snippet(long, ['absent'])
    expect(parts.every((part) => !part.match)).toBe(true)
    expect(parts.map((part) => part.text).join('')).toMatch(/^Filler words here\./)
  })
})

describe('matching like any other search', () => {
  it('treats singular and plural as the same word', () => {
    const records = [
      record('charity', {body: 'We work with one charity in Leeds.'}),
      record('stories', {body: 'Stories from our schools.'}),
      record('open-day', {title: 'Open day', body: 'Come to our open day.'}),
    ]
    expect(ids('charities', records)).toEqual(['charity'])
    expect(ids('story', records)).toEqual(['stories'])
    expect(ids('open days', records)).toEqual(['open-day'])
  })

  it('never loses a result while a plural is being typed', () => {
    const records = [record('families', {body: 'Children and families.'})]
    for (let i = 2; i <= 'families'.length; i++) expect(ids('families'.slice(0, i), records)).toEqual(['families'])
  })

  it('doesn’t require words like “what” and “is” in a question', () => {
    const records = [record('beacon', {title: 'Beacon', body: 'A tool for schools.'})]
    expect(ids('what is beacon', records)).toEqual(['beacon'])
    // A query of nothing but such words still searches for them.
    expect(ids('the', [record('the', {body: 'The end.'})])).toEqual(['the'])
  })

  it('forgives swapped letters', () => {
    expect(ids('shcool', [record('school', {body: 'Our school.'})])).toEqual(['school'])
  })

  it('doesn’t treat a different common word as a typo', () => {
    expect(ids('form', [record('from', {body: 'Notes from the field.'})])).toEqual([])
  })

  it('offers typo matches only when nothing matches as typed', () => {
    const records = [record('trustees', {body: 'Our trustees.'}), record('trusts', {body: 'Charitable trusts.'})]
    expect(ids('trustees', records)).toEqual(['trustees'])
  })

  it('reads R&D, Q&A, money and possessives as people write them', () => {
    const records = [
      record('rd', {body: 'Our R&D budget.'}),
      record('noise', {body: 'Read the report. Do it daily.'}),
      record('fund', {body: 'A £5m fund for maths.'}),
      record('stmarys', {title: 'St Mary’s School'}),
    ]
    expect(ids('R&D', records)).toEqual(['rd'])
    expect(ids('5m', records)).toEqual(['fund'])
    expect(ids('£5m', records)).toEqual(['fund'])
    expect(ids('St Marys', records)).toEqual(['stmarys'])
    expect(ids("st mary's", records)).toEqual(['stmarys'])
  })

  it('finds hyphenated words written either way', () => {
    const records = [record('multi', {body: 'A multi-year grant.'})]
    expect(ids('multiyear', records)).toEqual(['multi'])
    expect(ids('multi year', records)).toEqual(['multi'])
  })

  it('puts a page whose title is the search first, then the words side by side', () => {
    const records = [
      record('mentions', {title: 'News', body: 'Maths, maths and more maths. Maths everywhere.'}),
      record('maths', {title: 'Maths', body: 'Our portfolio.'}),
      record('apart', {title: 'Apart', body: 'An open door, every day of the year.'}),
      record('together', {title: 'Together', body: 'Visit on our open day.'}),
    ]
    expect(ids('maths', records)[0]).toBe('maths')
    expect(ids('open day', records)).toEqual(['together', 'apart'])
  })

  it('breaks ties the same way every time', () => {
    const records = ['c', 'a', 'b'].map((id) => record(id, {body: 'shared'}))
    expect(ids('shared', records)).toEqual(['a', 'b', 'c'])
  })

  it('stays fast on a crafted query', () => {
    const vocabulary =
      'school maths fund charity founder trust grant report impact pupil teacher family music art'.split(' ')
    const records = Array.from({length: 1000}, (_, n) =>
      record(`doc-${n}`, {
        body: Array.from({length: 300}, (_, w) => `${vocabulary[(n * 7 + w * 3) % vocabulary.length]}${w % 50}`).join(
          ' ',
        ),
      }),
    )
    const index = createSearchIndex(records)
    const started = performance.now()
    searchIndex(index, 'abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwx'.split('').join(' '))
    searchIndex(index, Array(40).fill('school').join(' '))
    expect(performance.now() - started).toBeLessThan(100)
  })
})

describe('highlighting what matched', () => {
  it('highlights a plural found by its singular', () => {
    const [result] = searchIndex(
      createSearchIndex([record('f', {body: 'Support for families in Leeds.'})]),
      'family',
    ).results
    expect(result.snippet).toContainEqual({text: 'families', match: true})
  })
})

describe('passages', () => {
  const textOf = (parts: Array<{text: string}>) => parts.map((part) => part.text).join('')
  const marked = (parts: Array<{text: string; match: boolean}>) =>
    parts.filter((part) => part.match).map((part) => part.text)

  it('shows text in page order', () => {
    const passage = 'Welcome to the site. Our model. We fund maths.'
    const records = [record('p', {headings: 'Our model', body: 'Welcome to the site.\nWe fund maths.', passage})]
    const [result] = searchIndex(createSearchIndex(records), 'model').results
    expect(textOf(result.snippet)).toBe(passage)
  })

  it('opens where most of the words searched for are together', () => {
    const passage = `Maths at the start. ${'Other words go here. '.repeat(15)}Our maths fund backs teachers.`
    const [result] = searchIndex(createSearchIndex([record('p', {body: passage, passage})]), 'maths fund').results
    expect(marked(result.snippet).map((word) => word.toLowerCase())).toEqual(expect.arrayContaining(['maths', 'fund']))
  })

  it('highlights only the words that matched', () => {
    expect(marked(snippet('We accelerate. Accelerated work.', ['accelerate']))).toEqual(['accelerate'])
  })

  it('keeps a match found deep in a long link', () => {
    const text = `${'Some words before. '.repeat(10)}See https://example.org/reports/annual/2026/files/provision-in-england-final.pdf for details.`
    expect(snippet(text, ['provision'])).toContainEqual({text: 'provision', match: true})
  })

  it('keeps the match near the start, so a two-line passage still shows it', () => {
    const text = `${'Filler words here. '.repeat(20)}The final maths word.`
    expect(textOf(snippet(text, ['maths'])).indexOf('maths')).toBeLessThanOrEqual(50)
  })

  it('stays fast on long documents', () => {
    const words = 'school teacher pupil report grant family music art trust impact'.split(' ')
    const long = Array.from({length: 10_000}, (_, w) => (w % 997 === 0 ? 'maths' : words[w % words.length])).join(' ')
    const index = createSearchIndex(
      Array.from({length: 60}, (_, n) => record(`long-${n}`, {body: long, passage: long})),
    )
    searchIndex(index, 'maths')
    const started = performance.now()
    for (let i = 0; i < 5; i++) searchIndex(index, 'maths', {limit: 20})
    const each = (performance.now() - started) / 5
    console.log(`page of 20 long results: ${each.toFixed(1)} ms`)
    expect(each).toBeLessThan(10)
  })
})

describe('saving and restoring an index', () => {
  it('restores an index that answers exactly as the one saved', async () => {
    const records = [
      record('maths', {title: 'Maths', body: 'Our maths portfolio.', passage: 'Our maths portfolio.'}),
      record('families', {
        type: 'post',
        body: 'Support for families.',
        passage: 'Support for families.',
        summary: 'Families.',
      }),
    ]
    const index = createSearchIndex(records)
    const restored = await restoreIndex(await saveIndex(index))
    for (const query of ['maths', 'family', 'what is maths', 'portfolo', 'fam']) {
      expect(searchIndex(restored, query)).toEqual(searchIndex(index, query))
    }
  })
})
