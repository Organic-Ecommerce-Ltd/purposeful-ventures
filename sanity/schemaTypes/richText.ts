import {defineArrayMember, defineType} from 'sanity'
import {linkAnnotation} from './objects/link'
import {DECORATORS, LIST_TYPES, MARKER_COLORS, TEXT_COLORS, TEXT_STYLES, studioList} from '../richTextOptions'

/**
 * The one Portable Text configuration used by text blocks and post bodies. What an editor can pick is
 * the vocabulary in ../richTextOptions.ts, which the renderer (app/components/RichText.tsx) is typed
 * against, so everything offered here can be rendered:
 *
 *  - styles: normal, lead paragraph, small print, h1 to h4, quote
 *  - lists: bullets, numbers (rendered as steps), checklist
 *  - marks: bold, italic, underline, strikethrough, code, superscript, subscript, highlight, serif
 *    italic, caps
 *  - annotations: link (anything the `link` type can point to, underlined or bold), and colour (text
 *    colour and marker background for words mid-line)
 *  - blocks: image, callout, buttons, video, pull quote, divider
 */
export const richText = defineType({
  name: 'richText',
  title: 'Rich text',
  type: 'array',
  of: [
    defineArrayMember({
      type: 'block',
      styles: studioList(TEXT_STYLES),
      lists: studioList(LIST_TYPES),
      marks: {
        decorators: studioList(DECORATORS),
        annotations: [
          // Where it goes, and underline or bold (./objects/link.ts).
          linkAnnotation,
          {
            name: 'color',
            title: 'Colour',
            type: 'object',
            description: 'Colour words mid-line: the text, a marker-pen background, or both.',
            fields: [
              {
                name: 'text',
                title: 'Text colour',
                type: 'string',
                options: {list: studioList(TEXT_COLORS)},
              },
              {
                name: 'background',
                title: 'Marker background',
                type: 'string',
                options: {list: studioList(MARKER_COLORS)},
              },
            ],
            validation: (rule) =>
              rule.custom((value) => {
                const colour = value as {text?: string; background?: string} | undefined
                return colour?.text || colour?.background ? true : 'Pick a text colour, a marker background, or both.'
              }),
          },
        ],
      },
    }),
    // Between paragraphs. Rendered in app/components/RichText.tsx.
    defineArrayMember({type: 'imageWithAlt'}),
    defineArrayMember({type: 'callout'}),
    defineArrayMember({type: 'buttonGroup'}),
    defineArrayMember({type: 'video'}),
    defineArrayMember({type: 'pullQuote'}),
    defineArrayMember({type: 'divider'}),
  ],
})
