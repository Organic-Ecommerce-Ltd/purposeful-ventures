import {stegaClean} from '@sanity/client/stega'
import {FEED_SORTS, pickOption} from '../../sanity/richTextOptions'
import type {MediaValue} from './richtext'
import type {SanityImageData} from './sanity/image'

/**
 * Choosing what a content feed, featured stories, logo wall or people grid shows. GROQ fetches the candidates
 * (app/lib/sanity/fragments.ts); the choosing happens here, where it can be tested, because GROQ can't take a
 * slice's length from a field or compare two lists of tags neatly.
 */

/** A document as `feedItemFragment` returns it. Loose: the fields depend on its type. */
export interface FeedItem {
  _id: string
  _type: string
  title?: string | null
  href?: string | null
  summary?: string | null
  date?: string | null
  media?: MediaValue | null
  image?: SanityImageData | null
  tags?: ReadonlyArray<{_id: string; title?: string | null; group?: string | null}> | null
  tagRefs?: ReadonlyArray<string> | null
  file?: {url?: string | null; size?: number | null; extension?: string | null} | null
  textLength?: number | null
  quote?: string | null
  outcome?: string | null
  website?: string | null
  visibility?: string | null
  organisationType?: string | null
}

/** Items that resolved: a reference to something deleted or unpublished comes back null, and is left out. */
export const present = <T>(items: ReadonlyArray<T | null | undefined> | null | undefined): T[] =>
  (items ?? []).filter((item): item is T => item !== null && item !== undefined)

const clean = (value: string | null | undefined) => (value ? stegaClean(value) : value)

/** Whether an item has any of these tags. No tags to match means everything matches. */
export function hasAnyTag(item: {tagRefs?: ReadonlyArray<string> | null}, tags: ReadonlyArray<string>): boolean {
  return tags.length === 0 || (item.tagRefs ?? []).some((ref) => tags.includes(ref))
}

/** The tags an automatic list matches: the ones it was given, or else the page's own. */
export const tagsToMatch = (filters?: ReadonlyArray<string> | null, pageTags?: ReadonlyArray<string> | null) =>
  present(filters?.length ? filters : pageTags)

/** Whether an organisation may be named: only `listed` ones (Visibility rules, F7 and F20). */
export const isListed = (item: FeedItem) => clean(item.visibility) === 'listed'

export interface FeedOptions {
  source?: string | null
  chosen?: ReadonlyArray<FeedItem | null> | null
  candidates?: ReadonlyArray<FeedItem | null> | null
  filters?: ReadonlyArray<string> | null
  pageTags?: ReadonlyArray<string> | null
  sort?: string | null
  limit?: number | null
}

/**
 * A content feed's items. Chosen: those, in their order. Automatic: those sharing the page's tags (or the feed's
 * own), sorted, up to the limit; on a page with no tags, simply the newest. Organisations that may not be named
 * never appear.
 */
export function feedItems({source, chosen, candidates, filters, pageTags, sort, limit}: FeedOptions): FeedItem[] {
  const named = (items: FeedItem[]) => items.filter((item) => item._type !== 'organisation' || isListed(item))
  if (clean(source) === 'chosen') return named(present(chosen))

  const tags = tagsToMatch(filters, pageTags)
  const matching = named(present(candidates)).filter((item) => hasAnyTag(item, tags))
  const order = pickOption(FEED_SORTS, clean(sort), 'newest')
  const sorted = [...matching].sort((a, b) => {
    if (order === 'title') return (a.title ?? '').localeCompare(b.title ?? '')
    const byDate = (a.date ?? '').localeCompare(b.date ?? '')
    return order === 'oldest' ? byDate : -byDate
  })
  return sorted.slice(0, Math.max(1, limit ?? 6))
}

/**
 * Featured stories: the chosen featured story and up to three more; automatically, the newest case study from each
 * portfolio (F3: "suggested one per portfolio"), newest first, then the newest others to fill four.
 */
export function featuredStories({
  source,
  featured,
  more,
  candidates,
}: {
  source?: string | null
  featured?: FeedItem | null
  more?: ReadonlyArray<FeedItem | null> | null
  candidates?: ReadonlyArray<FeedItem | null> | null
}): {featured: FeedItem | undefined; more: FeedItem[]} {
  if (clean(source) === 'chosen') {
    const others = present(more).filter((item) => item._id !== featured?._id)
    return featured ? {featured, more: others.slice(0, 3)} : {featured: others[0], more: others.slice(1, 4)}
  }

  const all = present(candidates)
  const portfolioOf = (item: FeedItem) => item.tags?.find((tag) => clean(tag.group) === 'portfolio')?._id
  const picked: FeedItem[] = []
  const seen = new Set<string>()
  for (const item of all) {
    const portfolio = portfolioOf(item)
    if (portfolio && !seen.has(portfolio)) {
      seen.add(portfolio)
      picked.push(item)
    }
  }
  for (const item of all) if (picked.length < 4 && !picked.includes(item)) picked.push(item)
  const [first, ...rest] = picked.slice(0, 4)
  return {featured: first, more: rest}
}

/**
 * A logo wall: the organisations to show by name (listed only), up to the limit, and how many more there are that
 * prefer not to be named (anonymised ones matching too). Hidden organisations are neither shown nor counted.
 */
export function logoWall({
  source,
  chosen,
  candidates,
  organisationType,
  filters,
  pageTags,
  limit,
}: FeedOptions & {organisationType?: string | null}): {logos: FeedItem[]; anonymous: number} {
  const automatic = clean(source) !== 'chosen'
  const tags = tagsToMatch(filters, pageTags)
  const type = clean(organisationType)
  const pool = automatic
    ? present(candidates).filter((item) => (!type || clean(item.organisationType) === type) && hasAnyTag(item, tags))
    : present(chosen)
  const logos = pool.filter(isListed).slice(0, Math.max(1, limit ?? 12))
  const anonymous = pool.filter((item) => clean(item.visibility) === 'anonymised').length
  return {logos, anonymous}
}

/** A person as `peopleGridFragment` returns them. */
export interface Person {
  _id: string
  title?: string | null
  role?: string | null
  groups?: ReadonlyArray<string> | null
  photo?: SanityImageData | null
  tagRefs?: ReadonlyArray<string> | null
}

/** The people a grid shows: in its teams (all, if none are given) and portfolio. Only opted-in people are fetched. */
export function peopleIn(
  people: ReadonlyArray<Person | null> | null | undefined,
  {groups, portfolio}: {groups?: ReadonlyArray<string> | null; portfolio?: string | null},
): Person[] {
  const teams = present(groups).map((group) => stegaClean(group))
  return present(people).filter(
    (person) =>
      (teams.length === 0 || (person.groups ?? []).some((group) => teams.includes(stegaClean(group)))) &&
      (!portfolio || (person.tagRefs ?? []).includes(portfolio)),
  )
}

/** Minutes to read, at about 1,000 characters a minute; never less than one. Null when there is nothing to read. */
export function readTime(textLength: number | null | undefined): number | null {
  if (!textLength) return null
  return Math.max(1, Math.round(textLength / 1000))
}

/** "PDF, 2.4 MB". */
export function fileLabel(file: FeedItem['file']): string | null {
  if (!file?.url) return null
  const type = (file.extension ?? 'file').toUpperCase()
  if (!file.size) return type
  const size =
    file.size >= 1_000_000
      ? `${(file.size / 1_000_000).toFixed(1)} MB`
      : `${Math.max(1, Math.round(file.size / 1000))} KB`
  return `${type}, ${size}`
}

/** What a feed calls each type of item, on its cards. */
export const ITEM_LABELS: Record<string, string> = {
  caseStudy: 'Case study',
  announcement: 'Announcement',
  report: 'Report',
  organisation: 'Organisation',
  post: 'Blog post',
}
