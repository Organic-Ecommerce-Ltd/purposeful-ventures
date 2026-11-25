/**
 * The rich text vocabulary: every choice an editor can make in rich text, written down ONCE.
 *
 * Three things have to agree about it, and they all import from here:
 *  - the schema (sanity/schemaTypes/richText.ts and objects/richTextObjects.ts) offers exactly these;
 *  - the renderer (app/components/RichText.tsx) has a rendering for exactly these, which TypeScript
 *    enforces: its tables are typed by these lists, so adding a value here is a compile error until
 *    the renderer handles it;
 *  - the stylesheet (app/app.css) styles it through Tailwind Typography (`prose`) and the type tokens.
 * The seed script draws its example content from here too.
 *
 * The values are what is stored in the dataset, so renaming one orphans existing content (the
 * wireframe-vocabulary migration in migrations/ shows how to move content when a value goes).
 *
 * Free of imports so Node scripts can load it.
 */

export type Option<Value extends string = string> = {readonly title: string; readonly value: Value}

/** The values of a list of options, as a type. */
export type ValueOf<Options extends readonly Option[]> = Options[number]['value']

/** An option list in the shape the Studio's schema wants (a mutable `{title, value}` array). */
export const studioList = (options: readonly Option[]) => options.map(({title, value}) => ({title, value}))

/** The option's value if `value` is one of `options`, otherwise undefined. */
export function findOption<Value extends string>(options: readonly Option<Value>[], value: unknown): Value | undefined {
  return options.find((option) => option.value === value)?.value
}

/** The option's value if `value` is one of `options`, otherwise `fallback`. Keeps stray values out of class names. */
export function pickOption<Value extends string>(
  options: readonly Option<Value>[],
  value: unknown,
  fallback: Value,
): Value {
  return findOption(options, value) ?? fallback
}

// ---------------------------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------------------------

/** Paragraph styles. `h1` to `h4` say how a heading LOOKS; which heading element it is depends on where the text sits. */
export const TEXT_STYLES = [
  {title: 'Normal', value: 'normal'},
  {title: 'Lead paragraph', value: 'lead'},
  {title: 'Small print', value: 'small'},
  {title: 'Eyebrow', value: 'eyebrow'},
  {title: 'Heading 1', value: 'h1'},
  {title: 'Heading 2', value: 'h2'},
  {title: 'Heading 3', value: 'h3'},
  {title: 'Heading 4', value: 'h4'},
] as const satisfies readonly Option[]
export type TextStyle = ValueOf<typeof TEXT_STYLES>

export const LIST_TYPES = [
  {title: 'Bullet', value: 'bullet'},
  {title: 'Numbered', value: 'number'},
] as const satisfies readonly Option[]
export type ListType = ValueOf<typeof LIST_TYPES>

/** Marks on a run of text. */
export const DECORATORS = [
  {title: 'Bold', value: 'strong'},
  {title: 'Italic', value: 'em'},
  {title: 'Underline', value: 'underline'},
] as const satisfies readonly Option[]
export type Decorator = ValueOf<typeof DECORATORS>

/** Things attached to a run of text, with data of their own (the `_type` of a mark definition). */
export const ANNOTATIONS = ['link'] as const
export type Annotation = (typeof ANNOTATIONS)[number]

/**
 * Components that sit between paragraphs (the `_type` of an array member): the wireframes' atoms, plus the
 * card grid. Each is a schema type of its own, also used by blocks.
 */
export const BLOCK_TYPES = ['media', 'quote', 'stat', 'buttonGroup', 'embedSource', 'cards'] as const
export type BlockType = (typeof BLOCK_TYPES)[number]

// ---------------------------------------------------------------------------------------------
// Styles of blocks and their parts
// ---------------------------------------------------------------------------------------------

/** How a button looks, in rich text and in any block with buttons. */
export const BUTTON_STYLES = [
  {title: 'Primary', value: 'primary'},
  {title: 'Secondary', value: 'secondary'},
] as const satisfies readonly Option[]
export type ButtonStyle = ValueOf<typeof BUTTON_STYLES>

export const VIDEO_ASPECTS = [
  {title: 'Widescreen (16:9)', value: '16:9'},
  {title: 'Standard (4:3)', value: '4:3'},
  {title: 'Square (1:1)', value: '1:1'},
  {title: 'Vertical (9:16)', value: '9:16'},
] as const satisfies readonly Option[]
export type VideoAspect = ValueOf<typeof VIDEO_ASPECTS>

// ---------------------------------------------------------------------------------------------
// Image display (the `imageDisplay` type, which a block puts next to an image to let editors choose)
// ---------------------------------------------------------------------------------------------

/** How an image fills its shape. */
export const IMAGE_FITS = [
  {title: 'Cover: fill the shape, cropped around the focal point', value: 'cover'},
  {title: 'Contain: the whole image, inside the shape', value: 'contain'},
] as const satisfies readonly Option[]
export type ImageFit = ValueOf<typeof IMAGE_FITS>

/** The shape an image is shown in. `original` keeps the shape the editor cropped it to. */
export const IMAGE_RATIOS = [
  {title: 'As cropped', value: 'original'},
  {title: 'Widescreen (16:9)', value: '16:9'},
  {title: 'Landscape (3:2)', value: '3:2'},
  {title: 'Standard (4:3)', value: '4:3'},
  {title: 'Square (1:1)', value: '1:1'},
  {title: 'Portrait (4:5)', value: '4:5'},
  {title: 'Tall (2:3)', value: '2:3'},
] as const satisfies readonly Option[]
export type ImageRatio = ValueOf<typeof IMAGE_RATIOS>

// ---------------------------------------------------------------------------------------------
// Media (the `media` type: the one image and video component)
// ---------------------------------------------------------------------------------------------

export const MEDIA_KINDS = [
  {title: 'Image', value: 'image'},
  {title: 'Looping video', value: 'loop'},
  {title: 'Embedded video (YouTube or Vimeo)', value: 'embed'},
] as const satisfies readonly Option[]
export type MediaKind = ValueOf<typeof MEDIA_KINDS>

// ---------------------------------------------------------------------------------------------
// Sections (every block's `settings`)
// ---------------------------------------------------------------------------------------------

export const BACKGROUNDS = [
  {title: 'White', value: 'white'},
  {title: 'Light', value: 'light'},
  {title: 'Dark', value: 'dark'},
] as const satisfies readonly Option[]
export type Background = ValueOf<typeof BACKGROUNDS>

export const SPACINGS = [
  {title: 'Default', value: 'default'},
  {title: 'Compact', value: 'compact'},
  {title: 'None', value: 'none'},
] as const satisfies readonly Option[]
export type Spacing = ValueOf<typeof SPACINGS>

// ---------------------------------------------------------------------------------------------
// Block options
// ---------------------------------------------------------------------------------------------

export const HERO_VARIANTS = [
  {title: 'Text', value: 'text'},
  {title: 'Split (text and media side by side)', value: 'split'},
  {title: 'Media (text over full-width media)', value: 'media'},
] as const satisfies readonly Option[]
export type HeroVariant = ValueOf<typeof HERO_VARIANTS>

export const MEDIA_POSITIONS = [
  {title: 'Left', value: 'left'},
  {title: 'Right', value: 'right'},
] as const satisfies readonly Option[]
export type MediaPosition = ValueOf<typeof MEDIA_POSITIONS>

export const SPLIT_RATIOS = [
  {title: '50/50', value: '50-50'},
  {title: '60/40 (text wider)', value: '60-40'},
] as const satisfies readonly Option[]
export type SplitRatio = ValueOf<typeof SPLIT_RATIOS>

export const VERTICAL_ALIGNS = [
  {title: 'Top', value: 'top'},
  {title: 'Centre', value: 'center'},
] as const satisfies readonly Option[]
export type VerticalAlign = ValueOf<typeof VERTICAL_ALIGNS>

export const TEXT_WIDTHS = [
  {title: 'Narrow (760px)', value: 'narrow'},
  {title: 'Wide (1152px)', value: 'wide'},
] as const satisfies readonly Option[]
export type TextWidth = ValueOf<typeof TEXT_WIDTHS>

export const GRID_COLUMNS = [
  {title: '2 columns', value: '2'},
  {title: '3 columns', value: '3'},
  {title: '4 columns', value: '4'},
] as const satisfies readonly Option[]
export type GridColumns = ValueOf<typeof GRID_COLUMNS>

export const NOTICE_TONES = [
  {title: 'Info', value: 'info'},
  {title: 'Important', value: 'important'},
] as const satisfies readonly Option[]
export type NoticeTone = ValueOf<typeof NOTICE_TONES>

export const EMBED_PROVIDERS = [
  {title: 'Teamtailor jobs', value: 'teamtailor'},
  {title: 'Video (YouTube or Vimeo)', value: 'video'},
  {title: 'Other', value: 'other'},
] as const satisfies readonly Option[]
export type EmbedProvider = ValueOf<typeof EMBED_PROVIDERS>

export const FEED_LAYOUTS = [
  {title: 'Grid', value: 'grid'},
  {title: 'List', value: 'list'},
] as const satisfies readonly Option[]
export type FeedLayout = ValueOf<typeof FEED_LAYOUTS>

export const SOURCES = [
  {title: 'Automatic (from tags)', value: 'auto'},
  {title: 'Chosen by hand', value: 'chosen'},
] as const satisfies readonly Option[]
export type Source = ValueOf<typeof SOURCES>

/** What a content feed lists. Each is a document type. */
export const FEED_TYPES = [
  {title: 'Case studies', value: 'caseStudy'},
  {title: 'Announcements', value: 'announcement'},
  {title: 'Reports', value: 'report'},
  {title: 'Organisations', value: 'organisation'},
  {title: 'Blog posts', value: 'post'},
] as const satisfies readonly Option[]
export type FeedType = ValueOf<typeof FEED_TYPES>

export const FEED_SORTS = [
  {title: 'Newest first', value: 'newest'},
  {title: 'Oldest first', value: 'oldest'},
  {title: 'A to Z', value: 'title'},
] as const satisfies readonly Option[]
export type FeedSort = ValueOf<typeof FEED_SORTS>

// ---------------------------------------------------------------------------------------------
// Tags and content types
// ---------------------------------------------------------------------------------------------

/** What kind of tag a tag is. Filters and feeds work by group. */
export const TAG_GROUPS = [
  {title: 'Portfolio', value: 'portfolio'},
  {title: 'Level of support', value: 'support'},
  {title: 'Pillar', value: 'pillar'},
  {title: 'Way of working', value: 'way-of-working'},
  {title: 'Status', value: 'status'},
] as const satisfies readonly Option[]
export type TagGroup = ValueOf<typeof TAG_GROUPS>

export const ORGANISATION_TYPES = [
  {title: 'Funder', value: 'funder'},
  {title: 'Partner', value: 'partner'},
  {title: 'Portfolio organisation', value: 'portfolio'},
] as const satisfies readonly Option[]
export type OrganisationType = ValueOf<typeof ORGANISATION_TYPES>

/** Who may see an organisation's name and logo (Visibility rules, F7 and F20). */
export const VISIBILITIES = [
  {title: 'Listed: name and logo shown', value: 'listed'},
  {title: 'Anonymised: counted, never named', value: 'anonymised'},
  {title: 'Hidden', value: 'hidden'},
] as const satisfies readonly Option[]
export type Visibility = ValueOf<typeof VISIBILITIES>

export const PEOPLE_GROUPS = [
  {title: 'Management Team', value: 'management'},
  {title: 'Incubation leads', value: 'incubation'},
  {title: 'CEOs', value: 'ceos'},
  {title: 'Trustees', value: 'trustees'},
] as const satisfies readonly Option[]
export type PeopleGroup = ValueOf<typeof PEOPLE_GROUPS>
