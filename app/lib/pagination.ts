/**
 * Paginated lists, such as the blog index. Page 1 is the list's own URL (/blog); later pages add ?page=2,
 * ?page=3. Each page has exactly one URL, so ?page=1 redirects to the list, and anything that isn't a
 * page number is not found.
 */

export type ListPage = {kind: 'page'; number: number} | {kind: 'redirect'; to: string} | {kind: 'not-found'}

/** Which page of a list a URL asks for. */
export function listPage(url: URL): ListPage {
  const raw = url.searchParams.get('page')
  if (raw === null) return {kind: 'page', number: 1}
  // Digits only, no leading zero, and a sane length.
  if (!/^[1-9]\d{0,5}$/.test(raw)) return {kind: 'not-found'}

  const number = Number(raw)
  if (number > 1) return {kind: 'page', number}

  const first = new URL(url)
  first.searchParams.delete('page')
  return {kind: 'redirect', to: first.pathname + first.search}
}

/** The GROQ slice for a page: items `$start` up to (not including) `$end`. */
export const sliceFor = (page: number, perPage: number) => ({start: (page - 1) * perPage, end: page * perPage})

/** How many pages `total` items fill. At least one, so an empty list still has its first page. */
export const pageCount = (total: number, perPage: number) => Math.max(1, Math.ceil(total / perPage))

/** The URL of page `number` of the list at `path`. */
export const pageHref = (path: string, number: number) => (number <= 1 ? path : `${path}?page=${number}`)
