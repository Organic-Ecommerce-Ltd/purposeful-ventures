/**
 * The rich text vocabulary: every choice an editor can make in rich text, written down ONCE.
 *
 * Three things have to agree about it, and they all import from here:
 *  - the schema (sanity/schemaTypes/richText.ts and objects/richTextObjects.ts) offers exactly these;
 *  - the renderer (app/components/RichText.tsx) has a rendering for exactly these, which TypeScript
 *    enforces: its tables are typed by these lists, so adding a value here is a compile error until
 *    the renderer handles it;
 *  - the stylesheet (app/app.css) has a rule for every colour, tone and style, which
 *    tests/richTextVocabulary.test.ts checks.
 * The seed script draws its example content from here too.
 *
 * The values are what is stored in the dataset, so renaming one orphans existing content. Colours are a
 * small brand palette, not free choice, so the site stays coherent, and each has a light-background and
 * a dark-background look so it is always legible.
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
  {title: 'Heading 1 (hero)', value: 'h1'},
  {title: 'Heading 2', value: 'h2'},
  {title: 'Heading 3', value: 'h3'},
  {title: 'Heading 4 (label)', value: 'h4'},
  {title: 'Quote', value: 'blockquote'},
] as const satisfies readonly Option[]
export type TextStyle = ValueOf<typeof TEXT_STYLES>

export const LIST_TYPES = [
  {title: 'Bullet', value: 'bullet'},
  {title: 'Numbered (steps)', value: 'number'},
  {title: 'Checklist', value: 'check'},
] as const satisfies readonly Option[]
export type ListType = ValueOf<typeof LIST_TYPES>

/** Marks on a run of text. */
export const DECORATORS = [
  {title: 'Bold', value: 'strong'},
  {title: 'Italic', value: 'em'},
  {title: 'Underline', value: 'underline'},
  {title: 'Strikethrough', value: 'strike-through'},
  {title: 'Code', value: 'code'},
  {title: 'Superscript', value: 'sup'},
  {title: 'Subscript', value: 'sub'},
  {title: 'Highlight', value: 'highlight'},
  {title: 'Serif italic', value: 'serif'},
  {title: 'Caps', value: 'caps'},
] as const satisfies readonly Option[]
export type Decorator = ValueOf<typeof DECORATORS>

/** Things attached to a run of text, with data of their own (the `_type` of a mark definition). */
export const ANNOTATIONS = ['link', 'color'] as const
export type Annotation = (typeof ANNOTATIONS)[number]

/** Blocks that sit between paragraphs (the `_type` of an array member). */
export const BLOCK_TYPES = ['imageWithAlt', 'callout', 'buttonGroup', 'video', 'pullQuote', 'divider'] as const
export type BlockType = (typeof BLOCK_TYPES)[number]

// ---------------------------------------------------------------------------------------------
// Colour
// ---------------------------------------------------------------------------------------------

/** Colour for a run of text. */
export const TEXT_COLORS = [
  {title: 'Accent (lime)', value: 'accent'},
  {title: 'Blue', value: 'blue'},
  {title: 'Coral', value: 'coral'},
  {title: 'Muted', value: 'muted'},
] as const satisfies readonly Option[]
export type TextColor = ValueOf<typeof TEXT_COLORS>

/** Marker-pen background behind a run of text. */
export const MARKER_COLORS = [
  {title: 'Accent (lime)', value: 'accent'},
  {title: 'Blue', value: 'blue'},
  {title: 'Coral', value: 'coral'},
  {title: 'Ink (inverted)', value: 'ink'},
] as const satisfies readonly Option[]
export type MarkerColor = ValueOf<typeof MARKER_COLORS>

// ---------------------------------------------------------------------------------------------
// Styles of links and blocks
// ---------------------------------------------------------------------------------------------

/** How a link looks in running text. Where it goes is the link's own business (sanity/linkRule.ts). */
export const LINK_STYLES = [
  {title: 'Underline', value: 'underline'},
  {title: 'Bold', value: 'bold'},
] as const satisfies readonly Option[]
export type LinkStyle = ValueOf<typeof LINK_STYLES>

/** How a button looks, in rich text and in any block with buttons. */
export const BUTTON_STYLES = [
  {title: 'Primary', value: 'primary'},
  {title: 'Secondary', value: 'secondary'},
  {title: 'Outline', value: 'outline'},
] as const satisfies readonly Option[]
export type ButtonStyle = ValueOf<typeof BUTTON_STYLES>

export const CALLOUT_TONES = [
  {title: 'Info', value: 'info'},
  {title: 'Tip', value: 'tip'},
  {title: 'Warning', value: 'warning'},
  {title: 'Note', value: 'note'},
] as const satisfies readonly Option[]
export type CalloutTone = ValueOf<typeof CALLOUT_TONES>

export const DIVIDER_STYLES = [
  {title: 'Line', value: 'line'},
  {title: 'Dots', value: 'dots'},
  {title: 'Extra space', value: 'space'},
] as const satisfies readonly Option[]
export type DividerStyle = ValueOf<typeof DIVIDER_STYLES>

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
