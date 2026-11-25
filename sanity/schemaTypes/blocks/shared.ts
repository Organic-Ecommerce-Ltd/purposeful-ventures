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

/** The first heading of a block's text, for its preview in the Studio's list of blocks. */
export function firstText(content: Array<{_type?: string; children?: Array<{text?: string}>}> | undefined): string {
  const first = (content ?? []).find((block) => block._type === 'block' && block.children?.some((child) => child.text))
  return first?.children?.map((child) => child.text).join('') ?? ''
}
