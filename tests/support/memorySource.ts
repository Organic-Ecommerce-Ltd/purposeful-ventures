import {vercelStegaCombine} from '@vercel/stega'
import {evaluate, parse} from 'groq-js'
import type {ContentSource, ContentSourceOptions} from '~/lib/sanity/content'

/**
 * A content source made of a dataset held in memory, evaluated with groq-js (the same GROQ engine
 * Sanity's own tooling uses). It is the second adapter at the content seam, next to Sanity's, which
 * is what lets the site's real queries run in tests with no network and no token.
 *
 * It behaves like Sanity where the site depends on it:
 *  - `published` returns published documents only; any other perspective lets a draft (`drafts.<id>`)
 *    replace its published version, and reports the document under its published id.
 *  - In draft mode it adds stega to the text, as Sanity does, so tests can see what editors get.
 *    `stega: 'always'` encodes even published results and even IDs and types: a source that misbehaves,
 *    to prove the content module doesn't trust its source to leave visitors' content clean.
 */

export type Document = {_id: string; _type: string; [field: string]: unknown}

export interface MemorySource extends ContentSource {
  /** Every query the source was asked, in order. */
  readonly calls: Array<{query: string; params: Record<string, unknown>; options: ContentSourceOptions}>
}

interface MemorySourceOptions {
  /**
   * `draft` (default): stega in draft mode only, like Sanity. `always`: stega everywhere, on every
   * string (a misbehaving source). `never`: no stega at all.
   */
  stega?: 'draft' | 'always' | 'never'
}

const STEGA_ORIGIN = {origin: 'sanity.io', href: '/studio/in-memory-test'}

/** Encodes strings the way Sanity does for text: leaves keys that start with `_` (ids, types, keys) alone. */
function encodeStega<T>(value: T, {everything}: {everything: boolean}, key = ''): T {
  if (typeof value === 'string') {
    return (key.startsWith('_') && !everything ? value : vercelStegaCombine(value, STEGA_ORIGIN, false)) as T
  }
  if (Array.isArray(value)) return value.map((item) => encodeStega(item, {everything}, key)) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, encodeStega(v, {everything}, k)])) as T
  }
  return value
}

/** The documents a perspective sees. */
function visibleDocuments(dataset: readonly Document[], perspective: ContentSourceOptions['perspective']) {
  // Release versions (`versions.<release>.<id>`) are only seen through their release's perspective, which no
  // test uses: the published and drafts perspectives never return them.
  dataset = dataset.filter((doc) => !doc._id.startsWith('versions.'))
  if (perspective === 'published') return dataset.filter((doc) => !doc._id.startsWith('drafts.'))

  const drafts = new Map(dataset.filter((doc) => doc._id.startsWith('drafts.')).map((doc) => [doc._id.slice(7), doc]))
  const seen = new Set<string>()
  const documents: Document[] = []
  for (const doc of dataset) {
    const id = doc._id.replace(/^drafts\./, '')
    if (seen.has(id)) continue
    seen.add(id)
    documents.push({...(drafts.get(id) ?? doc), _id: id})
  }
  return documents
}

export function memorySource(dataset: readonly Document[], {stega = 'draft'}: MemorySourceOptions = {}): MemorySource {
  const calls: MemorySource['calls'] = []

  return {
    calls,
    async query<Result>(query: string, params: Record<string, unknown>, options: ContentSourceOptions) {
      calls.push({query, params, options})

      const documents = visibleDocuments(dataset, options.perspective)
      const value = await evaluate(parse(query, {params}), {dataset: documents, params})
      let data = (await value.get()) as Result

      if (stega === 'always') data = encodeStega(data, {everything: true})
      else if (stega === 'draft' && options.draft) data = encodeStega(data, {everything: false})

      return {data, sourceMap: undefined, perspective: options.perspective}
    },
  }
}
