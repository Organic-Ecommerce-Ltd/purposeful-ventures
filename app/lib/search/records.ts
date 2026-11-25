import type {PageBuilder, RichText, SEARCH_QUERY_RESULT} from '../../../sanity.types'
import {isSearchType, type SearchRecord} from './types'

/**
 * Turns what SEARCH_QUERY returns into search records: every page and post as plain text. All the digging
 * through page builders happens here, once per index build, never on a search.
 *
 * Content Lake doesn't enforce the schema (scripts, imports and migrations write to it too), so nothing here
 * trusts a field's shape: a field of the wrong kind reads as empty, and a document that still can't be read
 * is left out, and logged, rather than taking search down for everyone.
 */

type Item = {[field: string]: unknown}

const isItem = (value: unknown): value is Item => typeof value === 'object' && value !== null && !Array.isArray(value)
const asString = (value: unknown) => (typeof value === 'string' ? value : '')
const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])

/**
 * Text found in some content: split by how much a match in it counts (headings rank above body text), and
 * in reading order (`lines`), for the passage a result shows.
 */
interface Text {
  headings: string[]
  body: string[]
  lines: string[]
}

const emptyText = (): Text => ({headings: [], body: [], lines: []})

function add(text: Text, value: unknown, as: 'headings' | 'body') {
  const line = asString(value).replace(/\s+/g, ' ').trim()
  if (!line) return
  text[as].push(line)
  text.lines.push(line)
}

const HEADING_STYLES = new Set(['h1', 'h2', 'h3', 'h4'])

/** Fields of an item, as body text, in this order. */
function addFields(text: Text, item: Item, fields: string[]) {
  for (const field of fields) add(text, item[field], 'body')
}

/** The same fields of each item in a list (cards, stats, quotes ...), as body text. */
function addItems(text: Text, items: unknown, fields: string[]) {
  for (const item of asArray(items)) if (isItem(item)) addFields(text, item, fields)
}

/** A Portable Text block's words: its spans, joined. */
const spanText = (block: Item) =>
  asArray(block.children)
    .map((child) => (isItem(child) ? asString(child.text) : ''))
    .join('')

/**
 * The visible text of each rich text item, by type. Every type in the schema needs an entry (TypeScript says
 * so when one is added), so a new rich text object can't quietly ship unsearchable. Alt text isn't visible,
 * so it isn't searched.
 */
const RICH_TEXT_TEXT = {
  block: (item, text) => add(text, spanText(item), HEADING_STYLES.has(asString(item.style)) ? 'headings' : 'body'),
  media: (item, text) => {
    add(text, item.title, 'body')
    add(text, item.caption, 'body')
  },
  quote: (item, text) => addFields(text, item, ['quote', 'name', 'role', 'organisation']),
  stat: (item, text) => addFields(text, item, ['number', 'label', 'source']),
  buttonGroup: (item, text) => {
    for (const button of asArray(item.buttons)) if (isItem(button)) add(text, button.label, 'body')
  },
  embedSource: (item, text) => add(text, item.title, 'body'),
  cards: (item, text) => addItems(text, item.items, ['title', 'text']),
} satisfies Record<RichText[number]['_type'], (item: Item, text: Text) => void>

function addRichText(text: Text, value: unknown) {
  for (const item of asArray(value)) {
    if (!isItem(item)) continue
    const toText = RICH_TEXT_TEXT[asString(item._type) as keyof typeof RICH_TEXT_TEXT] as
      ((item: Item, text: Text) => void) | undefined
    toText?.(item, text)
  }
}

/** Rich text as plain text, headings apart from the body, and in reading order. */
export function richTextToText(value: unknown): Text {
  const text = emptyText()
  addRichText(text, value)
  return text
}

/**
 * Each page builder block's text, by block type. A new block type needs an entry here (TypeScript says so, and
 * a test checks every block has one), or its words can't be searched.
 */
/** A block's text, then the same fields of each of its items (and its items' own rich text). */
function withItems(block: Item, fields: string[]): Text {
  const text = richTextToText(block.content)
  for (const item of asArray(block.items)) {
    if (!isItem(item)) continue
    addFields(text, item, fields)
    addRichText(text, item.content)
  }
  return text
}

function withField(block: Item, field: string): Text {
  const text = emptyText()
  add(text, block[field], 'body')
  const content = richTextToText(block.content)
  return {headings: content.headings, body: [...text.body, ...content.body], lines: [...text.lines, ...content.lines]}
}

/** Feeds list documents that are found as themselves: only their own heading counts. */
const ownText = (block: Item) => richTextToText(block.content)

export const BLOCK_TEXT = {
  hero: ownText,
  textMedia: ownText,
  textBlock: ownText,
  cardGrid: (block) => withItems(block, ['title', 'text']),
  contentFeed: ownText,
  featuredStories: ownText,
  logoWall: ownText,
  quotes: (block) => withItems(block, ['quote', 'name', 'role', 'organisation']),
  stats: (block) => withItems(block, ['number', 'label', 'source']),
  ctaBanner: ownText,
  accordion: (block) => withItems(block, ['title']),
  timeline: (block) => withItems(block, ['year', 'title']),
  peopleGrid: ownText,
  embed: (block) => withField(block, 'title'),
  notice: (block) => withField(block, 'label'),
} satisfies Record<Exclude<PageBuilder[number]['_type'], 'reference'>, (block: Item) => Text>

function blockText(block: Item): Text | undefined {
  const toText = BLOCK_TEXT[asString(block._type) as keyof typeof BLOCK_TEXT] as ((block: Item) => Text) | undefined
  return toText?.(block)
}

/**
 * Lines as one passage: each ended as a sentence, so a heading, a list item or a caption doesn't run into the
 * next line ("Our model. We incubate…", not "Our model We incubate…").
 */
const toPassage = (lines: string[]) =>
  lines.map((line) => (/[.!?…:;]["'”’)\]]*$/u.test(line) ? line : `${line}.`)).join(' ')

function toRecord(document: Item): SearchRecord | undefined {
  const id = asString(document._id)
  const type = document._type
  const href = asString(document.href)
  if (!id || !href || !isSearchType(type)) return undefined

  const parts: Text[] = []
  // Pages, case studies and announcements are built from blocks; posts have a body.
  if (type === 'page' || type === 'caseStudy' || type === 'announcement') {
    for (const block of asArray(document.blocks)) {
      if (!isItem(block)) continue
      const text = blockText(block)
      if (!text) continue
      // A global block counts as body text, headings included: one placed on most pages would otherwise push
      // every one of them up for its words. It stays where it is placed in the passage.
      parts.push(
        block.global === true ? {headings: [], body: [...text.headings, ...text.body], lines: text.lines} : text,
      )
    }
  } else {
    // A post opens with its main image, whose caption shows under it.
    const caption = emptyText()
    add(caption, document.mainImageCaption, 'body')
    parts.push(caption, richTextToText(document.body))
  }

  const all = (field: keyof Text) => parts.flatMap((part) => part[field])
  // The excerpt is shown on the site and the SEO description in search engines' results. Often they're the same.
  const summary = [...new Set([asString(document.seoDescription).trim(), asString(document.excerpt).trim()])]
  return {
    id,
    type,
    title: asString(document.title).trim() || 'Untitled',
    href,
    headings: all('headings').join('\n'),
    summary: summary.filter(Boolean).join('\n'),
    body: all('body').join('\n'),
    passage: toPassage(all('lines')),
  }
}

export function toSearchRecords(documents: SEARCH_QUERY_RESULT): SearchRecord[] {
  return asArray(documents).flatMap((document): SearchRecord[] => {
    if (!isItem(document)) return []
    try {
      const record = toRecord(document)
      return record ? [record] : []
    } catch (error) {
      console.error(`Search: left out ${asString(document._id) || 'a document'}, which couldn't be read`, error)
      return []
    }
  })
}
