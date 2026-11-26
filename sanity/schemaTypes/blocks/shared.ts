import {defineField} from 'sanity'

/**
 * Fields every block shares. A block is a layout with slots: its text is `content` (the one text editor, so the
 * section header, eyebrow, heading, standfirst and buttons, is written there), and how it sits on the page is
 * `settings`.
 */

/** The block's text: the one text editor (sanity/schemaTypes/richText.ts). */
export const contentField = (description?: string) =>
  defineField({
    name: 'content',
    title: 'Text',
    type: 'richText',
    description,
  })

/** Background, spacing and anchor (sanity/schemaTypes/objects/sectionSettings.ts). */
export const settingsField = defineField({name: 'settings', title: 'Section settings', type: 'sectionSettings'})

/**
 * How long a block's content stays true: evergreen (right until someone changes it) or time-sensitive (an
 * event, a deadline, a campaign: check it or switch it off when it has passed). Shown beside the block in the
 * Studio's list of blocks (sanity/components/BlockItem.tsx). Studio-only: the site doesn't read it.
 */
export const LIFESPANS = [
  {title: 'Evergreen', value: 'evergreen', description: 'stays true until someone changes it.'},
  {title: 'Time-sensitive', value: 'timeSensitive', description: 'has a date or a moment; check it when that passes.'},
] as const

/**
 * Fields every block gets, added by ./index.ts after the block's own: its lifespan, whether it is on the site,
 * and when it was last edited. A block that's switched off stays on the page in the Studio but the site leaves it
 * out (every query reads blocks as `[enabled != false]`, so blocks from before this field count as on).
 */
export const blockStatusFields = [
  defineField({
    name: 'lifespan',
    type: 'string',
    description: 'Evergreen stays true until someone changes it. Time-sensitive has a date or a moment to check.',
    options: {
      list: LIFESPANS.map(({title, value}) => ({title, value})),
      layout: 'radio',
      direction: 'horizontal',
    },
    initialValue: 'evergreen',
    validation: (rule) => rule.required().warning('Choose whether this block is evergreen or time-sensitive.'),
  }),
  defineField({
    name: 'enabled',
    title: 'Show on the site',
    type: 'boolean',
    // Switched from the list of blocks only (BlockItem), not in the block's own form.
    hidden: true,
    initialValue: true,
  }),
  defineField({
    name: 'editedAt',
    title: 'Last edited',
    type: 'datetime',
    // Stamped by the block's form on every change (sanity/components/BlockInput.tsx), and shown at the top of a
    // time-sensitive block's form.
    hidden: true,
    readOnly: true,
    initialValue: () => new Date().toISOString(),
  }),
]

/** The first heading of a block's text, for its preview in the Studio's list of blocks. */
export function firstText(content: Array<{_type?: string; children?: Array<{text?: string}>}> | undefined): string {
  const first = (content ?? []).find((block) => block._type === 'block' && block.children?.some((child) => child.text))
  return first?.children?.map((child) => child.text).join('') ?? ''
}
