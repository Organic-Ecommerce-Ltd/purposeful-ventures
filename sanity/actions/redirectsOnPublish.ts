import type {SanityClient} from 'sanity'
import {ANCESTOR_LEVELS, PAGE_PARTS_GROQ} from '../pagePaths'
import {
  canRedirectFrom,
  movedPages,
  movedPost,
  planWrites,
  redirectDocument,
  type ExistingRedirect,
  type MovedAddress,
  type PageParts,
  type RedirectDocument,
  type WantedRedirect,
  type WritePlan,
} from '../redirects'
import {ancestorRef} from '../schemaTypes/pageHierarchy'

/**
 * Redirects for pages and posts that move. A page's address is its slug and its parents' (sanity/pagePaths.ts),
 * so a new slug or a new parent changes it, and every page below it, and the old addresses would 404. When an
 * editor publishes such a change, this works out which addresses stop working, offers to redirect each to the
 * same page, and writes the redirects before publishing. Each redirect points at the page itself, not at its
 * new address, so if the page moves again the old redirects follow it: there are no chains.
 *
 * Plain functions that take what they need (the client, what to ask, how to publish), so the flow is tested
 * without a Studio. The Studio's action is ./publishWithRedirects.tsx.
 */

/** A page or post as the Studio holds it: any fields, of which this looks at the slug and the parent. */
type DocumentFields = Record<string, unknown>

/** The document's slug, if it has a usable one. */
const slugOf = (doc: DocumentFields | null): string | undefined => {
  const current = (doc?.slug as {current?: unknown} | undefined)?.current
  return typeof current === 'string' && current ? current : undefined
}

/** The id of the page the document sits under, if it has a parent. */
const parentOf = (doc: DocumentFields | null): string | null => {
  const ref = (doc?.parent as {_ref?: unknown} | undefined)?._ref
  return typeof ref === 'string' && ref ? ref : null
}

export interface PublishPlan {
  type: 'page' | 'post'
  /** The document being published. */
  id: string
  /** Every address that changes, the document's own first. */
  moved: MovedAddress[]
  /** Which of them get a redirect, which already have one, and which are in the way. */
  writes: WritePlan<WantedRedirect>
}

/**
 * What publishing `draft` over `published` does to addresses, and what to do about it. Null when nothing
 * changes (an ordinary edit, a first publish) or the document isn't a page or post.
 */
export async function planPublishRedirects({
  client,
  id,
  type,
  draft,
  published,
}: {
  client: SanityClient
  id: string
  type: string
  draft: DocumentFields | null
  published: DocumentFields | null
}): Promise<PublishPlan | null> {
  const was = slugOf(published)
  const now = slugOf(draft)
  if (!draft || !published || !was || !now) return null

  let moved: MovedAddress[]
  if (type === 'post') {
    moved = movedPost({id, was, now})
  } else if (type === 'page') {
    // The common edit changes neither: no question to ask.
    if (was === now && parentOf(published) === parentOf(draft)) return null

    // The page and every page below it, and the parent's place in the tree, as published today.
    const descendant = ANCESTOR_LEVELS.map((level) => `${ancestorRef(level)} == $id`).join(' || ')
    const {pages, parent} = await client.withConfig({perspective: 'published', useCdn: false}).fetch<{
      pages: PageParts[]
      parent: {parts: string[]} | null
    }>(
      `{
        "pages": *[_type == "page" && (_id == $id || ${descendant})]{ _id, "parts": ${PAGE_PARTS_GROQ} },
        "parent": *[_id == $parent][0]{ "parts": ${PAGE_PARTS_GROQ} }
      }`,
      {id, parent: parentOf(draft) ?? ''},
    )
    moved = movedPages({pages, rootId: id, newParts: [...(parent?.parts ?? []), now]})
  } else {
    return null
  }
  if (!moved.length) return null

  const wanted: WantedRedirect[] = moved
    .filter((address) => canRedirectFrom(address.from))
    .map((address) => ({from: address.from, target: {kind: 'internal', id: address.id}, permanent: true}))

  const existing = wanted.length
    ? await client.withConfig({perspective: 'raw', useCdn: false}).fetch<ExistingRedirect[]>(
        `*[_type == "redirect" && from in $froms]{
          _id, from, permanent, "ref": to.internal._ref, "anchor": to.anchor, "url": to.url
        }`,
        {froms: wanted.map((item) => item.from)},
      )
    : []

  return {type, id, moved, writes: planWrites(wanted, existing)}
}

/** The redirects to write for a plan, as documents. */
export const redirectDocuments = (plan: PublishPlan): RedirectDocument[] =>
  plan.writes.create.map(({from, target, permanent}) => redirectDocument({from, target, permanent, origin: 'moved'}))

/** Writes the plan's redirects, all or none. Published at once: a redirect for an old address is useful now. */
export async function createRedirects(client: SanityClient, plan: PublishPlan): Promise<void> {
  const documents = redirectDocuments(plan)
  if (!documents.length) return
  const transaction = client.transaction()
  for (const document of documents) transaction.createIfNotExists(document)
  await transaction.commit()
}

// ---------------------------------------------------------------------------------------------
// Telling the editor
// ---------------------------------------------------------------------------------------------

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

/** How many addresses a dialog lists before saying "and N more". */
const LISTED = 8

/** What a plan says to the editor, as plain text: the Studio's dialog lays it out. */
export function describePlan(plan: PublishPlan) {
  const [own, ...rest] = plan.moved[0]?.id === plan.id ? plan.moved : [undefined, ...plan.moved]
  const noun = plan.type === 'post' ? 'post' : 'page'
  const below = rest.length

  const headline = own
    ? `This ${noun} moves from ${own.from} to ${own.to}${
        below ? `, and ${plural(below, 'page')} below it move${below === 1 ? 's' : ''} with it` : ''
      }.`
    : `${plural(below, 'page')} below this ${noun} move${below === 1 ? 's' : ''} with it.`

  const changes = plan.moved.slice(0, LISTED).map((address) => `${address.from} → ${address.to}`)
  if (plan.moved.length > LISTED) changes.push(`…and ${plan.moved.length - LISTED} more`)

  const {create, already, blocked} = plan.writes
  const note = create.length
    ? `${plural(create.length, 'redirect')} will be made from the old ${
        create.length === 1 ? 'address' : 'addresses'
      }, so visitors and search engines that still use them arrive at the new ones.`
    : already.length || blocked.length
      ? 'The old addresses are already dealt with.'
      : 'None of the old addresses can have a redirect (the homepage and the blog’s own address are always served).'

  const left = blocked.map(({wanted, existing}) => {
    const goesTo = existing.url ?? 'another page'
    return `${wanted.from} already redirects to ${goesTo}, so it is left as it is.`
  })
  return {headline, changes, note, left}
}

// ---------------------------------------------------------------------------------------------
// The flow
// ---------------------------------------------------------------------------------------------

export type ConfirmRequest = {kind: 'redirects'; plan: PublishPlan} | {kind: 'failed'; message: string}

/** What the Studio publishes: the document as the action sees it. */
export interface PublishTarget {
  id: string
  type: string
  draft: DocumentFields | null
  published: DocumentFields | null
  /** Set when editing a version in a release, whose publishing is not a draft's. */
  version?: unknown
}

/**
 * Publishes, offering redirects first when the publish changes addresses. `confirm` asks the editor (true to
 * go on), `publish` does the publish the Studio would have done. The redirects are written before it, so
 * they can't be lost if the editor navigates away mid-publish; the worst that can happen is a redirect from
 * an address that still works, which is never used.
 */
export async function publishWithRedirects({
  client,
  target,
  publish,
  confirm,
}: {
  client: SanityClient
  target: PublishTarget
  publish: () => void
  confirm: (request: ConfirmRequest) => Promise<boolean>
}): Promise<'published' | 'cancelled'> {
  let plan: PublishPlan | null = null
  if (!target.version) {
    try {
      plan = await planPublishRedirects({client, ...target})
    } catch (error) {
      // Not being able to look must never stop a publish.
      console.warn('Could not check whether this publish changes addresses:', error)
    }
  }
  if (!plan) {
    publish()
    return 'published'
  }

  if (!(await confirm({kind: 'redirects', plan}))) return 'cancelled'
  try {
    await createRedirects(client, plan)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (!(await confirm({kind: 'failed', message}))) return 'cancelled'
  }
  publish()
  return 'published'
}
