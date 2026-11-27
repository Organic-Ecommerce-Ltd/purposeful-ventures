import {stegaClean} from '@sanity/client/stega'
import {toPlainText} from '@portabletext/react'
import {slugify} from '../../sanity/slugify'
import type {SanityImageData} from './sanity/image'
import type {ButtonValue, LinkValue} from './sanity/links'

/**
 * Types and helpers for Portable Text, kept free of React so any component (or test) can use them.
 * The component is app/components/RichText.tsx.
 */

/** A link, colour, ... attached to a run of text. Loose on purpose: the fields depend on `_type`. */
export type MarkDef = {_key: string; _type: string; [key: string]: unknown}

/** A text block (paragraph, heading, list item, quote). Structural: generated query types fit it. */
export interface RichTextBlock {
  _type: 'block'
  _key: string
  style?: string | null
  listItem?: string | null
  level?: number | null
  markDefs?: ReadonlyArray<MarkDef> | null
  children?: ReadonlyArray<{
    _type: 'span'
    _key: string
    text?: string | null
    marks?: ReadonlyArray<string> | null
  }> | null
}

/** A `responsiveVideo` as `responsiveVideoFragment` returns it: where each screen's video plays from. */
export interface VideoValue {
  desktop?: string | null
  mobile?: string | null
  overlayImage?: SanityImageData | null
}

/** The `media` type (an image or a video) as `mediaFragment` returns it. */
export interface MediaValue {
  kind?: string | null
  image?: SanityImageData | null
  video?: VideoValue | null
}

export interface RichTextMedia extends MediaValue {
  _type: 'media'
  _key: string
}

export interface QuoteValue {
  quote?: string | null
  name?: string | null
  role?: string | null
  organisation?: string | null
}

export interface RichTextQuote extends QuoteValue {
  _type: 'quote'
  _key: string
}

export interface StatValue {
  number?: string | null
  label?: string | null
  source?: string | null
}

export interface RichTextStat extends StatValue {
  _type: 'stat'
  _key: string
}

/** Buttons side by side, each resolved by `buttonFragment`. */
export interface RichTextButtonGroup {
  _type: 'buttonGroup'
  _key: string
  buttons?: ReadonlyArray<ButtonValue> | null
}

export interface EmbedValue {
  provider?: string | null
  url?: string | null
  title?: string | null
  fallbackLink?: {label?: string | null; link?: LinkValue | null} | null
  consentNote?: string | null
}

export interface RichTextEmbed extends EmbedValue {
  _type: 'embedSource'
  _key: string
}

/** What a card shows of the document it links to (`documentCardFragment`). */
export interface CardTarget {
  _id?: string | null
  _type?: string | null
  title?: string | null
  href?: string | null
  summary?: string | null
  intro?: ReadonlyArray<RichTextBlock> | null
  media?: MediaValue | null
  image?: SanityImageData | null
}

export interface CardValue {
  _key: string
  title?: string | null
  text?: string | null
  media?: MediaValue | null
  link?: LinkValue | null
  target?: CardTarget | null
}

export interface CardsValue {
  columns?: string | null
  items?: ReadonlyArray<CardValue> | null
}

export interface RichTextCards extends CardsValue {
  _type: 'cards'
  _key: string
}

export type RichTextNode =
  RichTextBlock | RichTextMedia | RichTextQuote | RichTextStat | RichTextButtonGroup | RichTextEmbed | RichTextCards

export type RichTextValue = ReadonlyArray<RichTextNode>

export const isBlock = (node: RichTextNode): node is RichTextBlock => node._type === 'block'

const clean = (value: string | null | undefined) => (value ? stegaClean(value) : value)

function cleanBlock(block: RichTextBlock): RichTextBlock {
  return {
    ...block,
    style: clean(block.style),
    listItem: clean(block.listItem),
    // Link targets are structure, never shown as text.
    markDefs: block.markDefs?.map((def) => stegaClean(def) as MarkDef),
    children: block.children?.map((child) => ({
      ...child,
      marks: child.marks?.map((mark) => stegaClean(mark)),
    })),
  }
}

/** A media value with its structural strings (its kind and video addresses) cleaned: the caption keeps its stega. */
export function cleanMedia<T extends MediaValue>(media: T): T {
  return {
    ...media,
    kind: clean(media.kind),
    video: media.video
      ? {...media.video, desktop: clean(media.video.desktop), mobile: clean(media.video.mobile)}
      : media.video,
  }
}

/**
 * Stega is fine in text (it makes spans click-to-edit) but breaks anything Portable Text SWITCHES on:
 * a stega-encoded "h2" no longer equals "h2". Clean the structural strings (styles, list types, marks,
 * link targets, option values) and leave the text, titles and captions alone.
 */
export function cleanRichText(value: RichTextValue): RichTextValue {
  return value.map((node): RichTextNode => {
    switch (node._type) {
      case 'block':
        return cleanBlock(node)
      case 'buttonGroup':
        // The labels keep their stega (visible text, click-to-edit); the style and the link are cleaned.
        return {
          ...node,
          buttons: node.buttons?.map((button) => ({
            ...button,
            style: clean(button.style),
            link: button.link ? (stegaClean(button.link) as typeof button.link) : button.link,
          })),
        }
      case 'media':
        return cleanMedia(node)
      case 'embedSource':
        return {...node, provider: clean(node.provider), url: clean(node.url)}
      case 'cards':
        return {
          ...node,
          columns: clean(node.columns),
          items: node.items?.map((item) => ({...item, media: item.media && cleanMedia(item.media)})),
        }
      default:
        return node
    }
  })
}

// ---------------------------------------------------------------------------------------------
// Headings
// ---------------------------------------------------------------------------------------------

export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6

/**
 * Which heading element (h1 to h6) a text style renders as. Editors pick a *style* (how it looks);
 * the *level* (where it sits in the page outline) depends on where the text is used, so it is decided
 * here, never stored in the content. The result is never shallower than `base`:
 *
 *   base 1 (page title text):   h1 -> <h1>, h2 -> <h2>, h3 -> <h3>, h4 -> <h4>
 *   base 2 (a section):         h1 -> <h2>, h2 -> <h2>, h3 -> <h3>, h4 -> <h4>
 *   base 3 (inside a card with its own h2):  everything is at least <h3>
 */
export function headingLevelFor(style: 'h1' | 'h2' | 'h3' | 'h4', base: HeadingLevel): HeadingLevel {
  const own = Number(style.slice(1))
  return Math.min(6, Math.max(base, own)) as HeadingLevel
}

/** "What we do & why" -> "what-we-do-and-why". */
export const slugifyHeading = (text: string) => slugify(text, 80)

/**
 * Anchor ids for the headings (h1 to h3) of a text, keyed by block `_key`, unique within it: repeats
 * get -2, -3. Pass a prefix when several texts share a page, so their ids can't collide.
 */
export function headingIds(value: RichTextValue, prefix = ''): Map<string, string> {
  const ids = new Map<string, string>()
  const used = new Map<string, number>()

  for (const node of value) {
    if (!isBlock(node) || !node.style || !['h1', 'h2', 'h3'].includes(node.style)) continue
    const slug = slugifyHeading(plainText([node]))
    if (!slug) continue

    const base = prefix ? `${prefix}-${slug}` : slug
    const count = (used.get(base) ?? 0) + 1
    used.set(base, count)
    ids.set(node._key, count === 1 ? base : `${base}-${count}`)
  }
  return ids
}

// ---------------------------------------------------------------------------------------------
// Plain text
// ---------------------------------------------------------------------------------------------

/** The text of Portable Text, without formatting or stega. Images are skipped. */
export function plainText(value: RichTextValue | null | undefined): string {
  if (!value?.length) return ''
  return stegaClean(toPlainText(value as Parameters<typeof toPlainText>[0]))
}

/**
 * A short plain-text summary: the first real paragraph, cut at a word boundary. Good for meta
 * descriptions and cards when an editor hasn't written an excerpt.
 */
export function richTextExcerpt(value: RichTextValue | null | undefined, maxLength = 155): string | undefined {
  const paragraph = value?.find(
    (node): node is RichTextBlock =>
      isBlock(node) &&
      (!node.style || ['normal', 'lead'].includes(stegaClean(node.style))) &&
      !node.listItem &&
      plainText([node]).trim() !== '',
  )
  if (!paragraph) return undefined

  const text = plainText([paragraph]).replace(/\s+/g, ' ').trim()
  if (text.length <= maxLength) return text

  const cut = text.slice(0, maxLength - 1)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > maxLength * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.-]+$/, '')}…`
}
