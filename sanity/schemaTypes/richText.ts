import {defineArrayMember, defineType} from 'sanity'
import {linkAnnotation} from './objects/link'
import {validateMedia} from './objects/media'
import {DECORATORS, LIST_TYPES, TEXT_STYLES, studioList} from '../richTextOptions'

/**
 * The one Portable Text editor, for every block and post body. Its choices come from ../richTextOptions.ts, which
 * the renderer is typed against, so everything offered here renders.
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
    defineArrayMember({
      type: 'media',
      validation: (rule) => rule.custom((value) => validateMedia(value, {required: true})),
    }),
    defineArrayMember({type: 'quote'}),
    defineArrayMember({type: 'stat'}),
    defineArrayMember({type: 'buttonGroup'}),
    defineArrayMember({type: 'embedSource'}),
    defineArrayMember({type: 'cards'}),
  ],
})
