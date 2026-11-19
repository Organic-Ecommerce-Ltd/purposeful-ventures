import type {SanityClient} from 'sanity'
import {BLOG_PATH} from './siteConfig'
import {PAGE_BY_PATH_FILTER, parsePagePath} from './pagePaths'
import {checkFrom, redirectDocument, type FromCheck, type RedirectOrigin} from './redirects'

/**
 * The other addresses that lead to a page or post: short or vanity addresses an editor adds (/give), and the
 * old addresses redirected when it moved. They are ordinary redirect documents (schemaTypes/documents/redirect.ts)
 * that point at the document, so the site serves them as it serves any redirect; this only lets editors see and
 * manage them from the page itself (components/AddressesView.tsx).
 *
 * Plain functions over a client, so they are tested without a Studio.
 */

/** Every redirect pointing at the document `$id`, drafts included (versions in releases are not). */
export const ADDRESSES_QUERY = /* groq */ `*[_type == "redirect" && to.internal._ref == $id && !(_id in path("versions.**"))]{
  _id, from, permanent, origin, "anchor": to.anchor
}`

export interface AddressRow {
  _id: string
  from: string | null
  permanent: boolean | null
  origin: RedirectOrigin | null
  anchor: string | null
}

export interface Address {
  /** The redirect document's published id. */
  id: string
  from: string
  permanent: boolean
  origin: RedirectOrigin | null
  anchor: string | null
  /** Live: the redirect is published. */
  live: boolean
  /** It has unpublished changes (or, if not live, exists only as a draft). */
  draft: boolean
}

const DRAFT = 'drafts.'

/** The query's rows as one entry per redirect, the draft's values winning, A to Z by address. */
export function toAddresses(rows: readonly AddressRow[] | null): Address[] {
  const byId = new Map<string, {published?: AddressRow; draft?: AddressRow}>()
  for (const row of rows ?? []) {
    const isDraft = row._id.startsWith(DRAFT)
    const id = isDraft ? row._id.slice(DRAFT.length) : row._id
    const entry = byId.get(id) ?? {}
    entry[isDraft ? 'draft' : 'published'] = row
    byId.set(id, entry)
  }
  const addresses: Address[] = []
  for (const [id, {published, draft}] of byId) {
    const row = draft ?? published
    if (!row?.from) continue
    addresses.push({
      id,
      from: row.from,
      permanent: row.permanent ?? true,
      origin: row.origin ?? null,
      anchor: row.anchor ?? null,
      live: Boolean(published),
      draft: Boolean(draft),
    })
  }
  return addresses.sort((a, b) => a.from.localeCompare(b.from))
}

/**
 * Whether `value` can become a new address for a document: the same rules as any redirect (checkFrom), and
 * nothing else already at that address, a redirect (published or draft) or a page or post, since a page there
 * would always win and the address would never lead here.
 */
export async function checkNewAddress(client: SanityClient, value: string): Promise<FromCheck> {
  const checked = checkFrom(value)
  if (checked.path === undefined) return checked
  const path = checked.path
  const raw = client.withConfig({perspective: 'raw', useCdn: false})

  const redirectTaken = await raw.fetch<boolean>(`count(*[_type == "redirect" && from == $path]) > 0`, {path})
  if (redirectTaken) return {problem: `${path} already leads somewhere: see Redirects.`}

  const route = parsePagePath(path)
  if (route.kind === 'page') {
    const pageThere = await raw.fetch<boolean>(`count(*[${PAGE_BY_PATH_FILTER}]) > 0`, route.params)
    if (pageThere) return {problem: `A page lives at ${path}, so that address can’t lead anywhere else.`}
  }
  const postSlug = path.startsWith(`${BLOG_PATH}/`) ? path.slice(BLOG_PATH.length + 1) : null
  if (postSlug && !postSlug.includes('/')) {
    const postThere = await raw.fetch<boolean>(`count(*[_type == "post" && slug.current == $slug]) > 0`, {
      slug: postSlug,
    })
    if (postThere) return {problem: `A post lives at ${path}, so that address can’t lead anywhere else.`}
  }
  return {path}
}

/**
 * Adds `path` (already checked) as an address of the document `id`, published at once, as the redirects made
 * when a page moves are. `create` fails if another editor took the address meanwhile.
 */
export async function addAddress(
  client: SanityClient,
  {path, id, permanent}: {path: string; id: string; permanent: boolean},
): Promise<void> {
  await client.create(redirectDocument({from: path, target: {kind: 'internal', id}, permanent}))
}

/** Removes an address: the redirect, published and draft. */
export async function removeAddress(client: SanityClient, id: string): Promise<void> {
  await client.transaction().delete(id).delete(`${DRAFT}${id}`).commit()
}
