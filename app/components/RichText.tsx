import {
  mergeComponents,
  PortableText,
  type PortableTextBlockComponent,
  type PortableTextComponents,
  type PortableTextMarkComponent,
  type PortableTextReactComponents,
  type PortableTextTypeComponent,
} from '@portabletext/react'
import type {ComponentProps, ElementType, ReactNode} from 'react'
import {useMemo} from 'react'
import type {Annotation, BlockType, Decorator, TextStyle} from '../../sanity/richTextOptions'
import {
  cleanRichText,
  headingIds,
  headingLevelFor,
  type HeadingLevel,
  type RichTextButtonGroup,
  type RichTextCards,
  type RichTextEmbed,
  type RichTextMedia,
  type RichTextQuote,
  type RichTextStat,
  type RichTextValue,
} from '~/lib/richtext'
import type {ImageLayout} from '~/lib/sanity/image'
import type {LinkValue} from '~/lib/sanity/links'
import {Buttons} from './Buttons'
import {Cards} from './Cards'
import {Embed} from './Embed'
import {Media} from './Media'
import {Quote} from './Quote'
import {SmartLink} from './SmartLink'
import {Stat} from './Stat'

/** `sm` for cards, accordion answers and timeline entries; `base` for body text; `lg` for heroes and banners. */
export type TextSize = 'sm' | 'base' | 'lg'

/** The `prose` size for each text size. Written out in full so Tailwind sees them. */
const PROSE_SIZES: Record<TextSize, string> = {
  sm: 'prose-sm',
  base: 'prose-base md:prose-lg',
  lg: 'prose-lg md:prose-xl',
}

/** Each text style's look, from the type scale in app/app.css. Typed by the vocabulary: none can be missed. */
const STYLE_CLASSES: Record<Exclude<TextStyle, 'normal'>, string> = {
  h1: 'type-h1',
  h2: 'type-h2',
  h3: 'type-h3',
  h4: 'type-h4',
  lead: 'type-lead',
  small: 'type-small',
  eyebrow: 'type-eyebrow',
}

interface BuildOptions {
  headingLevel: HeadingLevel
  ids: Map<string, string> | null
  imageLayout: ImageLayout
}

function buildComponents({headingLevel, ids, imageLayout}: BuildOptions): PortableTextComponents {
  const heading =
    (style: 'h1' | 'h2' | 'h3' | 'h4') =>
    ({children, value}: {children?: ReactNode; value: {_key?: string}}) => {
      const Tag = `h${headingLevelFor(style, headingLevel)}` as ElementType
      const id = value._key ? ids?.get(value._key) : undefined
      // Leave room for the sticky header when jumping to an anchor.
      return (
        <Tag id={id} className={`${STYLE_CLASSES[style]} ${id ? 'scroll-mt-24' : ''}`.trim()}>
          {children}
        </Tag>
      )
    }

  /** A link on words: anywhere a link can go (resolved by `linkFragment`). */
  const link: PortableTextMarkComponent<LinkValue & {_type: string}> = ({children, value}) => (
    <SmartLink link={value}>{children}</SmartLink>
  )

  // Each table below is typed by the rich text vocabulary (sanity/richTextOptions.ts): it must have an
  // entry for every value the Studio offers, so adding one there is a compile error until it is rendered
  // here. What the library renders itself is excluded.
  const block = {
    h1: heading('h1'),
    h2: heading('h2'),
    h3: heading('h3'),
    h4: heading('h4'),
    lead: ({children}) => <p className={STYLE_CLASSES.lead}>{children}</p>,
    small: ({children}) => <p className={`${STYLE_CLASSES.small} opacity-80`}>{children}</p>,
    eyebrow: ({children}) => <p className={STYLE_CLASSES.eyebrow}>{children}</p>,
  } satisfies Record<Exclude<TextStyle, 'normal'>, PortableTextBlockComponent>

  const marks = {
    link,
    underline: ({children}) => <span className="underline underline-offset-4">{children}</span>,
  } satisfies Record<Exclude<Decorator, 'strong' | 'em'> | Annotation, PortableTextMarkComponent>

  // Components between paragraphs: each is the same component a block uses, set apart from the text.
  const types = {
    media: ({value}: {value: RichTextMedia}) => (
      <Media media={value} layout={imageLayout} className="not-prose my-10" />
    ),
    quote: ({value}: {value: RichTextQuote}) => <Quote quote={value} className="not-prose my-12" />,
    stat: ({value}: {value: RichTextStat}) => <Stat stat={value} className="not-prose my-10" />,
    buttonGroup: ({value}: {value: RichTextButtonGroup}) => (
      <Buttons buttons={value.buttons} className="not-prose my-8" />
    ),
    embedSource: ({value}: {value: RichTextEmbed}) => <Embed embed={value} className="not-prose my-10" />,
    cards: ({value}: {value: RichTextCards}) => (
      <Cards cards={value} headingLevel={Math.min(6, headingLevel + 1) as HeadingLevel} className="not-prose my-10" />
    ),
  } satisfies Record<BlockType, PortableTextTypeComponent>

  return {block, marks, types}
}

type WrapperProps = Omit<ComponentProps<'div'>, 'children'>

type RichTextProps = WrapperProps & {
  value: RichTextValue | null | undefined

  /**
   * The lowest heading level this text may use, i.e. where it sits in the page outline. Editors choose
   * how a heading LOOKS (Heading 1 to 4); this decides which element it is, so the outline stays valid
   * wherever the text is used. Page title text: `1`. A section: `2` (default). Inside a card that
   * has its own `<h2>`: `3`. A style never renders shallower than this level.
   */
  headingLevel?: HeadingLevel

  /** `sm` for cards and other small components, `base` (default) for body text, `lg` for heroes and banners. */
  size?: TextSize

  /** Add `id`s to headings (h1 to h3) so they can be linked to. */
  anchors?: boolean
  /** Prefix for those ids. Use it when several texts share a page, so their ids can't collide. */
  anchorPrefix?: string

  /**
   * How wide inline images are displayed, which sets their `sizes`. Defaults to `container`: an image
   * between paragraphs fills the text's width, which is the page container in a text block. Say `prose`
   * for text kept to a column, or give a layout for text inside something narrower.
   */
  imageLayout?: ImageLayout

  /**
   * Extend or override how anything renders, merged over the defaults. Add a type, restyle a style,
   * or replace links: `components={{types: {testimonial: Testimonial}, block: {h2: MyHeading}}}`
   */
  components?: PortableTextComponents

  /** The wrapping element. Defaults to a `div`. */
  as?: ElementType
}

/**
 * THE text editor's output: Portable Text styled with Tailwind Typography (`prose`) on the tokens in app/app.css.
 * Supports everything the `richText` schema offers:
 *
 *  - styles: lead paragraph, small print, eyebrow, heading 1 to 4 (each carries its type style, so it looks the
 *    same whatever heading level it is)
 *  - lists: bullets, numbers
 *  - marks: bold, italic, underline; links to pages, posts, addresses, email, phone numbers and files
 *  - components: media, quote, stat, buttons, embed, card grid (the same components blocks use)
 *
 * Built to be used inside other components:
 *  - it follows its section's colours: inside `data-tone="dark"` it turns light
 *  - `headingLevel` keeps the page outline valid wherever it sits; `size` matches the slot (`sm` in cards)
 *  - extra props (`className`, `data-sanity`, `id`, ...) go to the wrapper
 *  - `components` extends or overrides the rendering without forking it
 *
 * Stega (click-to-edit markers) stays in the text, which is what makes spans clickable, but is
 * removed from everything Portable Text switches on (see `cleanRichText`).
 */
export function RichText({
  value,
  headingLevel = 2,
  size = 'base',
  anchors = false,
  anchorPrefix,
  imageLayout = 'container',
  components,
  as: Wrapper = 'div',
  className,
  ...rest
}: RichTextProps) {
  const cleaned = useMemo(() => (value ? cleanRichText(value) : []), [value])
  const ids = useMemo(() => (anchors ? headingIds(cleaned, anchorPrefix) : null), [anchors, anchorPrefix, cleaned])

  // The renderers are components, so they must keep their identity between renders: new ones would make
  // React remount every heading, link, image and video each time the text re-renders (on every keystroke
  // in draft mode). Pass `components` as a stable object (defined outside your component) for the same reason.
  const layoutKey = typeof imageLayout === 'string' ? imageLayout : `${imageLayout.width}px`
  const merged = useMemo(() => {
    const defaults = buildComponents({headingLevel, ids, imageLayout})
    return components ? mergeComponents(defaults as PortableTextReactComponents, components) : defaults
    // `imageLayout` is compared by value, through `layoutKey`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headingLevel, ids, layoutKey, components])

  if (cleaned.length === 0) return null

  return (
    <Wrapper
      {...rest}
      className={`prose prose-neutral in-data-[tone=dark]:prose-invert ${PROSE_SIZES[size]} max-w-none ${className ?? ''}`.trim()}
    >
      <PortableText value={cleaned as unknown as Parameters<typeof PortableText>[0]['value']} components={merged} />
    </Wrapper>
  )
}
