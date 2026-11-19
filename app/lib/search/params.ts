import {isSearchType, type SearchType} from './types'

/** Shorter queries find nothing: one letter would match nearly everything. */
export const MIN_QUERY_LENGTH = 2
/** Longer queries are cut to this: no real search needs more, and it bounds the work one request can ask for. */
export const MAX_QUERY_LENGTH = 100
/** Results in the search dialog, as you type. */
export const DIALOG_RESULT_LIMIT = 8
/** Results on each page of /search. */
export const PAGE_RESULT_LIMIT = 20

/** What a search address asks for (`?q=maths&type=post&page=2`), tidied and checked. */
export function parseSearchParams(params: URLSearchParams): {query: string; type: SearchType | null; page: number} {
  const query = (params.get('q') ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY_LENGTH).trim()
  const type = params.get('type')
  const page = Number(params.get('page'))
  return {
    query,
    type: isSearchType(type) ? type : null,
    page: Number.isInteger(page) && page > 0 ? page : 1,
  }
}
