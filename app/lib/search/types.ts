/**
 * Site search's shared shapes. Safe anywhere: the server builds and searches the index (index.server.ts), the
 * browser only ever sees `SearchResponse`.
 */

/**
 * What can be searched, and what visitors see each called in results and in the type filter (`?type=post`).
 * Add a type here when it becomes searchable (see docs/search.md).
 */
export const SEARCH_TYPE_LABELS = {
  page: 'Page',
  post: 'Post',
  caseStudy: 'Case study',
  announcement: 'Announcement',
} as const

export type SearchType = keyof typeof SEARCH_TYPE_LABELS

export const isSearchType = (value: unknown): value is SearchType =>
  typeof value === 'string' && Object.hasOwn(SEARCH_TYPE_LABELS, value)

/**
 * One document as search sees it: plain text, in the fields ranking weighs differently (title, then
 * headings, then summary, then body; parts of a field are joined with new lines), and as one passage in
 * reading order for showing where the words were found.
 */
export interface SearchRecord {
  id: string
  type: SearchType
  title: string
  href: string
  headings: string
  summary: string
  body: string
  /** All its text in reading order, lines ended as sentences: what a result's passage is cut from. */
  passage: string
}

/** A run of a result's passage of text: `match` runs are the words searched for, highlighted. */
export interface SnippetPart {
  text: string
  match: boolean
}

export interface SearchResult {
  id: string
  type: SearchType
  typeLabel: string
  title: string
  href: string
  snippet: SnippetPart[]
}

/** One answer from search: a page of results, and how many there are in all. */
export interface SearchResponse {
  query: string
  type: SearchType | null
  total: number
  results: SearchResult[]
}
