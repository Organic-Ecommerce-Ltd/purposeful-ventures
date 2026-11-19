import {
  mergeComponents,
  PortableText,
  type PortableTextBlockComponent,
  type PortableTextComponents,
  type PortableTextListComponent,
  type PortableTextMarkComponent,
  type PortableTextReactComponents,
  type PortableTextTypeComponent,
} from '@portabletext/react'
import type {ComponentProps, ElementType, ReactNode} from 'react'
import {useMemo} from 'react'
import {
  CALLOUT_TONES,
  DIVIDER_STYLES,
  findOption,
  LINK_STYLES,
  MARKER_COLORS,
  pickOption,
  TEXT_COLORS,
  type Annotation,
  type BlockType,
  type Decorator,
  type LinkStyle,
  type ListType,
  type TextStyle,
} from '../../sanity/richTextOptions'
import {PROSE_CLASSES} from '~/lib/layout'
import {
  cleanRichText,
  headingIds,
  headingLevelFor,
  type HeadingLevel,
  type RichTextButtonGroup,
  type RichTextCallout,
  type RichTextDivider,
  type RichTextImage,
  type RichTextPullQuote,
  type RichTextValue,
  type RichTextVideo,
} from '~/lib/richtext'
import type {ImageLayout} from '~/lib/sanity/image'
import type {LinkValue} from '~/lib/sanity/links'
import {Buttons} from './Buttons'
import {SanityImage} from './SanityImage'
import {SmartLink} from './SmartLink'
import {VideoEmbed} from './VideoEmbed'

type TextSize = 'default' | 'compact'

/**
 * How each text style looks at each size. `default` is the editorial page scale (huge uppercase h1,
 * oversized h2); `compact` is for text inside cards and other small components. The classes are
 * written out in full so Tailwind can see them.
 */
const SCALES: Record<
  TextSize,
  {h1: string; h2: string; h3: string; h4: string; lead: string; small: string; quote: string; prose: string}
> = {
  default: {
    h1: 'mb-10 mt-0 text-[clamp(3.25rem,12.5vw,11.5rem)] font-black uppercase leading-[0.86] tracking-[-0.045em]',
    h2: 'mb-8 mt-0 text-[clamp(2.4rem,6.5vw,6rem)] font-bold leading-[0.95] tracking-[-0.035em]',
    h3: 'mb-5 mt-12 first:mt-0 text-[clamp(1.75rem,3.2vw,3rem)] font-semibold leading-[1.02] tracking-[-0.025em]',
    h4: 'mb-6 mt-0 text-sm font-semibold uppercase tracking-[0.22em]',
    lead: 'mb-6 max-w-[40ch] text-[clamp(1.4rem,2.6vw,2.4rem)] leading-[1.2] tracking-[-0.015em]',
    small: 'mb-4 text-sm leading-relaxed opacity-70',
    quote:
      'max-w-5xl border-l-[0.4rem] border-accent pl-6 font-serif text-[clamp(2rem,4.6vw,4.25rem)] italic leading-[1.04] tracking-[-0.01em] md:pl-10',
    prose: 'prose-lg md:prose-xl',
  },
  compact: {
    h1: 'mb-4 mt-0 text-4xl font-black uppercase leading-[0.9] tracking-[-0.04em]',
    h2: 'mb-4 mt-0 text-3xl font-bold leading-none tracking-[-0.03em]',
    h3: 'mb-3 mt-6 first:mt-0 text-xl font-semibold leading-[1.1] tracking-[-0.02em]',
    h4: 'mb-3 mt-0 text-xs font-semibold uppercase tracking-[0.22em]',
    lead: 'mb-4 text-xl leading-snug tracking-[-0.01em]',
    small: 'mb-3 text-xs leading-relaxed opacity-70',
    quote: 'border-l-[0.3rem] border-accent pl-4 font-serif text-2xl italic leading-[1.1]',
    prose: 'prose-base',
  },
}

/** How a link looks in running text. Typed by the vocabulary: none can be missed. */
const LINK_CLASSES: Record<LinkStyle, string> = {
  underline: 'rt-link',
  bold: 'rt-link rt-link-bold',
}

interface BuildOptions {
  size: TextSize
  headingLevel: HeadingLevel
  ids: Map<string, string> | null
  imageLayout: ImageLayout
}

function buildComponents({size, headingLevel, ids, imageLayout}: BuildOptions): PortableTextComponents {
  const scale = SCALES[size]

  const heading =
    (style: 'h1' | 'h2' | 'h3' | 'h4') =>
    ({children, value}: {children?: ReactNode; value: {_key?: string}}) => {
      const Tag = `h${headingLevelFor(style, headingLevel)}` as ElementType
      const id = value._key ? ids?.get(value._key) : undefined
      return (
        <Tag
          id={id}
          // Leave room for the sticky header when jumping to an anchor.
          className={`not-prose text-balance font-sans ${id ? 'scroll-mt-24' : ''} ${scale[style]}`}
        >
          {children}
        </Tag>
      )
    }

  /** A link on words: anywhere a link can go (resolved by `linkFragment`), underlined or bold. */
  const link: PortableTextMarkComponent<LinkValue & {_type: string; style?: string | null}> = ({children, value}) => (
    <SmartLink link={value} className={LINK_CLASSES[pickOption(LINK_STYLES, value?.style, 'underline')]}>
      {children}
    </SmartLink>
  )

  // Each table below is typed by the rich text vocabulary (sanity/richTextOptions.ts): it must have an
  // entry for every value the Studio offers, so adding one there is a compile error until it is rendered
  // here. What the library renders itself is excluded.
  const block = {
    h1: heading('h1'),
    h2: heading('h2'),
    h3: heading('h3'),
    h4: heading('h4'),
    lead: ({children}) => <p className={`not-prose ${scale.lead}`}>{children}</p>,
    small: ({children}) => <p className={`not-prose ${scale.small}`}>{children}</p>,
    blockquote: ({children}) => (
      <blockquote className={`not-prose text-balance ${size === 'default' ? 'my-14' : 'my-6'} ${scale.quote}`}>
        {children}
      </blockquote>
    ),
  } satisfies Record<Exclude<TextStyle, 'normal'>, PortableTextBlockComponent>

  // Only the list needs a custom type: the library's default `listItem` is one component for every
  // list type (including `check`), and giving `listItem` a map would REPLACE it, breaking bullets.
  const list = {
    check: ({children}) => <ul data-list="check">{children}</ul>,
  } satisfies Record<Exclude<ListType, 'bullet' | 'number'>, PortableTextListComponent>

  /** An image is as wide as the text, which is a column only when the layout says so. */
  const imageCap = imageLayout === 'prose' ? PROSE_CLASSES : ''

  const marks = {
    link,
    // Words mid-line: a text colour, a marker-pen background, or both.
    color: ({children, value}) => {
      const text = findOption(TEXT_COLORS, value?.text)
      const background = findOption(MARKER_COLORS, value?.background)
      return (
        <span
          className={[background && `rt-bg rt-bg-${background}`, text && `rt-text-${text}`].filter(Boolean).join(' ')}
        >
          {children}
        </span>
      )
    },
    underline: ({children}) => <span className="underline decoration-2 underline-offset-[0.2em]">{children}</span>,
    'strike-through': ({children}) => <s>{children}</s>,
    code: ({children}) => <code className="rt-code">{children}</code>,
    sup: ({children}) => <sup>{children}</sup>,
    sub: ({children}) => <sub>{children}</sub>,
    highlight: ({children}) => <mark className="rt-bg rt-bg-accent">{children}</mark>,
    serif: ({children}) => <span className="rt-serif">{children}</span>,
    caps: ({children}) => <span className="rt-caps">{children}</span>,
  } satisfies Record<Exclude<Decorator, 'strong' | 'em'> | Annotation, PortableTextMarkComponent>

  const types = {
    // An image between paragraphs. It is the same <SanityImage> any component can use. It fills the
    // text's width, so `imageLayout` must describe that width: `container` (the default) for text that
    // fills the container, `prose` for a text column, which also keeps the image to that column.
    imageWithAlt: ({value}: {value: RichTextImage}) => (
      // The cap goes on the image, and on its figure when it has a caption.
      <SanityImage
        image={value}
        layout={imageLayout}
        figureClassName={`not-prose my-10 ${imageCap}`.trim()}
        className={`w-full ${imageCap}`.trim()}
      />
    ),

    // A highlighted box. Its body is rich text too, so this nests.
    callout: ({value}: {value: RichTextCallout}) => (
      <aside className="rt-callout not-prose" data-callout={pickOption(CALLOUT_TONES, value.tone, 'info')} role="note">
        {value.title ? <p className="mb-2 font-semibold">{value.title}</p> : null}
        <RichText value={value.body} size="compact" headingLevel={headingLevel} imageLayout={imageLayout} />
      </aside>
    ),

    // Buttons side by side, each in its own style. The same <Buttons> any block can use.
    buttonGroup: ({value}: {value: RichTextButtonGroup}) => (
      <Buttons buttons={value.buttons} className="not-prose my-8" />
    ),

    video: ({value}: {value: RichTextVideo}) => (
      <VideoEmbed
        url={value.url}
        title={value.title}
        aspect={value.aspect}
        caption={value.caption}
        className="not-prose my-10"
      />
    ),

    pullQuote: ({value}: {value: RichTextPullQuote}) => (
      <figure className={`not-prose ${size === 'default' ? 'my-14' : 'my-6'}`}>
        <blockquote className={`text-balance ${scale.quote}`}>{value.quote}</blockquote>
        {value.attribution || value.role ? (
          <figcaption className="mt-4 pl-6 text-sm font-semibold uppercase tracking-[0.18em] md:pl-10">
            {value.attribution}
            {value.role ? (
              <span className="font-normal opacity-70">
                {value.attribution ? ' · ' : ''}
                {value.role}
              </span>
            ) : null}
          </figcaption>
        ) : null}
      </figure>
    ),

    divider: ({value}: {value: RichTextDivider}) => (
      <div
        role="separator"
        aria-hidden="true"
        className="rt-divider not-prose"
        data-style={pickOption(DIVIDER_STYLES, value.style, 'line')}
      />
    ),
  } satisfies Record<BlockType, PortableTextTypeComponent>

  return {block, list, marks, types}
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

  /** `default` is the editorial page scale; `compact` suits cards and other small components. */
  size?: TextSize

  /** Give the first paragraph a larger, intro-paragraph size (hero text). */
  lead?: boolean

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
 * Portable Text styled with Tailwind Typography plus the editorial treatment in app.css
 * (`.prose-editorial` and the `.rt-*` classes). Supports everything the `richText` schema offers:
 *
 *  - styles: lead paragraph, small print, h1 to h4 (huge uppercase h1, oversized h2 with italic serif
 *    emphasis), pull-quote blockquotes
 *  - lists: bullets, numbered steps, checklists
 *  - marks: bold, italic, underline, strikethrough, code, super/subscript, highlight, serif italic, caps
 *  - colour: text colour and marker backgrounds for words mid-line, legible on light and dark sections
 *  - links: URLs, and references to pages or posts (they follow the page if it moves), as text, arrow
 *    or button
 *  - blocks: images (through <SanityImage>), callouts, buttons, videos, pull quotes, dividers
 *
 * Built to be used inside other components:
 *  - it inherits the text colour; wrap it (or an ancestor) in `data-tone="dark"` on dark backgrounds so
 *    colours stay legible
 *  - `headingLevel` keeps the page outline valid wherever it sits; `size="compact"` suits cards
 *  - extra props (`className`, `data-sanity`, `id`, ...) go to the wrapper
 *  - `components` extends or overrides the rendering without forking it
 *
 * Stega (click-to-edit markers) stays in the text, which is what makes spans clickable, but is
 * removed from everything Portable Text switches on (see `cleanRichText`).
 */
export function RichText({
  value,
  headingLevel = 2,
  size = 'default',
  lead = false,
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
    const defaults = buildComponents({size, headingLevel, ids, imageLayout})
    return components ? mergeComponents(defaults as PortableTextReactComponents, components) : defaults
    // `imageLayout` is compared by value, through `layoutKey`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size, headingLevel, ids, layoutKey, components])

  if (cleaned.length === 0) return null

  return (
    <Wrapper
      {...rest}
      className={`prose prose-editorial ${SCALES[size].prose} max-w-none ${lead ? 'rt-lead' : ''} ${className ?? ''}`}
    >
      <PortableText value={cleaned as unknown as Parameters<typeof PortableText>[0]['value']} components={merged} />
    </Wrapper>
  )
}
