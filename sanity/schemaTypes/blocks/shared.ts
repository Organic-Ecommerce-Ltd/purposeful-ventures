import {defineField} from 'sanity'

/** Fields every block shares: its text (`content`, section header included) and its layout (`settings`). */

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

/** How long a block's content stays true, shown in the Studio's list of blocks (BlockItem.tsx); the site ignores it. */
export const LIFESPANS = [
  {title: 'Evergreen', value: 'evergreen', description: 'stays true until someone changes it.'},
  {title: 'Time-sensitive', value: 'timeSensitive', description: 'has a date or a moment; check it when that passes.'},
] as const

/**
 * Lifespan, on/off and last edit, added by ./index.ts. Queries read blocks as `[enabled != false]`, so blocks from
 * before the switch count as on.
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
