import {promisify} from 'node:util'
import {gunzip, gzip} from 'node:zlib'
import MiniSearch, {type Options, type Query, type SearchResult as MiniSearchResult} from 'minisearch'
import {snippet, termSources} from './snippet'
import {SEARCH_TYPE_LABELS, type SearchRecord, type SearchResult, type SearchType} from './types'
import {normalizeWord, searchForm, STOP_WORDS, tokenize} from './words'

/**
 * The search index: every record, held in memory, and the one place ranking is decided. Server only (the
 * `.server` name keeps it, and MiniSearch, out of visitors' JavaScript; `npm run check:bundle` checks).
 *
 * Matching (how words are read is in words.ts):
 * - every word searched for must match, except words like "what" and "the" when there are others;
 * - singular and plural are the same word ("charities" finds "charity");
 * - words match from their start as they are typed ("math" finds "Maths"), one-letter words only when last;
 * - typos are forgiven only when nothing matches as typed: one or two letters off in words of six letters or
 *   more, or two neighbouring letters swapped ("shcool"), but never into another common word ("form" isn't
 *   "from").
 *
 * Ranking: a result whose title is the search comes first, then results with the words side by side in that
 * order, then the rest by score, where a match in the title counts most, then headings, then the summary, then
 * the body. Ties go by id, so the order never changes for no reason.
 */

export interface SearchIndex {
  miniSearch: MiniSearch<SearchRecord>
  records: Map<string, SearchRecord>
  /** Each record's words in search form, with spaces around, for spotting the words side by side. */
  phrases: Map<string, string>
  /** Each record's title as a search for it would read, for spotting a search for that title. */
  titles: Map<string, string>
}

/** More words than this in one search are ignored: no real search needs more, and it bounds the work. */
const MAX_TERMS = 10

/** A word as the index holds it: as written, and its singular when that differs, so both are found. */
function indexForm(word: string): string | string[] | null {
  const form = searchForm(word)
  if (!form) return null
  const normalized = normalizeWord(word)
  return normalized === form ? form : [normalized, form]
}

/** The words of a search, in search form, without stop words when there are other words. */
function searchTerms(query: string): string[] {
  const words = tokenize(query).flatMap((word) => {
    const term = searchForm(word)
    // A short word in capitals ("IT", "US") is an acronym, not a stop word.
    const acronym = word.length > 1 && word === word.toUpperCase() && /\p{Lu}/u.test(word)
    return term ? [{term, stop: !acronym && STOP_WORDS.has(normalizeWord(word))}] : []
  })
  const kept = words.every((word) => word.stop) ? words : words.filter((word) => !word.stop)
  return [...new Set(kept.map((word) => word.term))].slice(0, MAX_TERMS)
}

const phraseOf = (text: string) => tokenize(text).flatMap((word) => searchForm(word) ?? [])

/** How MiniSearch reads records and searches: shared by building an index and restoring a saved one. */
const MINISEARCH_OPTIONS: Options<SearchRecord> = {
  fields: ['title', 'headings', 'summary', 'body'],
  storeFields: ['type'],
  tokenize: (text) => tokenize(text, true),
  processTerm: indexForm,
  searchOptions: {
    tokenize: (text) => tokenize(text),
    processTerm: searchForm,
    boost: {title: 4, headings: 2, summary: 1.5},
    maxFuzzy: 2,
  },
}

export function createSearchIndex(records: SearchRecord[]): SearchIndex {
  const miniSearch = new MiniSearch<SearchRecord>(MINISEARCH_OPTIONS)
  miniSearch.addAll(records)
  return {
    miniSearch,
    records: new Map(records.map((record) => [record.id, record])),
    phrases: new Map(
      records.map((record) => [
        record.id,
        ` ${phraseOf([record.title, record.headings, record.summary, record.body].join('\n')).join(' ')} `,
      ]),
    ),
    titles: new Map(records.map((record) => [record.id, searchTerms(record.title).join(' ')])),
  }
}

/**
 * Saved indexes (see service.server.ts): an index as compressed JSON, and back. Restoring one is several times
 * faster than building it. A record's headings and body are only needed to build the index, so they aren't saved
 * (its passage is). Change `SNAPSHOT_FORMAT` when what is saved changes; a change to how words are read needs
 * nothing, because saved indexes belong to a deploy.
 */
const SNAPSHOT_FORMAT = 1

export async function saveIndex(index: SearchIndex): Promise<Uint8Array> {
  const json = JSON.stringify({
    format: SNAPSHOT_FORMAT,
    miniSearch: index.miniSearch,
    records: [...index.records.values()].map(({headings: _headings, body: _body, ...record}) => record),
    phrases: [...index.phrases],
    titles: [...index.titles],
  })
  return promisify(gzip)(json)
}

export async function restoreIndex(data: Uint8Array): Promise<SearchIndex> {
  const saved = JSON.parse((await promisify(gunzip)(data)).toString()) as {
    format: number
    miniSearch: Parameters<typeof MiniSearch.loadJS>[0]
    records: Array<Omit<SearchRecord, 'headings' | 'body'>>
    phrases: Array<[string, string]>
    titles: Array<[string, string]>
  }
  if (saved.format !== SNAPSHOT_FORMAT)
    throw new Error(`Search: a saved index of format ${saved.format}, not ${SNAPSHOT_FORMAT}`)
  return {
    miniSearch: MiniSearch.loadJS<SearchRecord>(saved.miniSearch, MINISEARCH_OPTIONS),
    records: new Map(saved.records.map((record) => [record.id, {...record, headings: '', body: ''}])),
    phrases: new Map(saved.phrases),
    titles: new Map(saved.titles),
  }
}

/** Every way to swap two neighbouring letters of `term`, leaving out common words ("form" isn't "from"). */
function swaps(term: string) {
  const variants = new Set<string>()
  for (let i = 0; i < term.length - 1; i++) {
    if (term[i] === term[i + 1]) continue
    variants.add(term.slice(0, i) + term[i + 1] + term[i] + term.slice(i + 2))
  }
  return [...variants].filter((variant) => !STOP_WORDS.has(variant))
}

/** The search as MiniSearch reads it: every word must match, as typed, or with typos forgiven. */
function searchTree(terms: string[], withTypos: boolean): Query {
  const last = terms.length - 1
  return {
    combineWith: 'AND',
    queries: terms.map((term, i): Query => {
      const asTyped: Query = {
        queries: [term],
        prefix: term.length > 1 || i === last,
        fuzzy: withTypos && term.length >= 6 ? 0.2 : false,
      }
      const swapped = withTypos && term.length >= 4 ? swaps(term) : []
      return swapped.length
        ? {combineWith: 'OR', queries: [asTyped, {queries: swapped, combineWith: 'OR', prefix: true}]}
        : asTyped
    }),
  }
}

export function searchIndex(
  index: SearchIndex,
  query: string,
  {type = null, limit = 20, offset = 0}: {type?: SearchType | null; limit?: number; offset?: number} = {},
): {total: number; results: SearchResult[]} {
  const terms = searchTerms(query)
  if (!terms.length) return {total: 0, results: []}
  const filter = type ? (result: MiniSearchResult) => result.type === type : undefined

  let found = index.miniSearch.search(searchTree(terms, false), {filter})
  // Typos are forgiven only when nothing matches as typed.
  if (!found.length) found = index.miniSearch.search(searchTree(terms, true), {filter})

  const wanted = terms.join(' ')
  const phrase = terms.length > 1 ? ` ${phraseOf(query).join(' ')}` : ''
  const rank = (result: MiniSearchResult) => {
    const id = String(result.id)
    if (index.titles.get(id) === wanted) return 2
    return phrase && index.phrases.get(id)?.includes(phrase) ? 1 : 0
  }
  const ranked = found
    .map((result) => ({result, rank: rank(result)}))
    .sort(
      (a, b) =>
        b.rank - a.rank || b.result.score - a.result.score || String(a.result.id).localeCompare(String(b.result.id)),
    )
    .map(({result}) => result)

  const results = ranked.slice(offset, offset + limit).flatMap((result): SearchResult[] => {
    const record = index.records.get(String(result.id))
    if (!record) return []
    return [
      {
        id: record.id,
        type: record.type,
        typeLabel: SEARCH_TYPE_LABELS[record.type],
        title: record.title,
        href: record.href,
        snippet: resultSnippet(record, result),
      },
    ]
  })
  return {total: found.length, results}
}

/**
 * Where the result's passage of text comes from: the page's text in reading order when the words were found in
 * its headings or body, else the summary when they were found there, else the opening of the page. MiniSearch
 * says which fields each word matched in, so no text that can't match is scanned.
 */
function resultSnippet(record: SearchRecord, result: MiniSearchResult) {
  const sources = termSources(result.terms, result.queryTerms)
  const foundIn = (...fields: string[]) =>
    new Map([...sources].filter(([term]) => result.match[term]?.some((field) => fields.includes(field))))
  const text = record.passage || `${record.headings}\n${record.body}`
  const content = foundIn('headings', 'body')
  if (content.size) {
    const parts = snippet(text, content)
    if (parts.some((part) => part.match)) return parts
  }
  return record.summary ? snippet(record.summary, foundIn('summary')) : snippet(text, [])
}
