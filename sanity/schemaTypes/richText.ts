import {defineArrayMember, defineType} from 'sanity'
import {linkAnnotation} from './objects/link'
import {DECORATORS, LIST_TYPES, TEXT_STYLES, studioList} from '../richTextOptions'

/**
 * THE text editor: the one Portable Text configuration used in every block and in post bodies. What an editor
 * can pick is the vocabulary in ../richTextOptions.ts, which the renderer (app/components/RichText.tsx) is typed
 * against, so everything offered here can be rendered:
 *
 *  - styles: normal, lead paragraph, small print, eyebrow, heading 1 to 4
 *  - lists: bullets, numbers
 *  - marks: bold, italic, underline, and links (anything the `link` type can point to)
 *  - components between paragraphs: media, quote, stat, buttons, embed, card grid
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
        annotations: [linkAnnotation],
      },
    }),
    // Between paragraphs. Rendered in app/components/RichText.tsx.
    defineArrayMember({type: 'media'}),
    defineArrayMember({type: 'quote'}),
    defineArrayMember({type: 'stat'}),
    defineArrayMember({type: 'buttonGroup'}),
    defineArrayMember({type: 'embedSource'}),
    defineArrayMember({type: 'cards'}),
  ],
})
