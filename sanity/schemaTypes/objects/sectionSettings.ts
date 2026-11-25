import {defineField, defineType} from 'sanity'
import {BACKGROUNDS, SPACINGS, studioList} from '../../richTextOptions'

/**
 * How a block sits on the page: its background, the space above and below it, and an anchor links can jump
 * to. Every block has it, as `settings`. Rendered by app/components/blocks/Section.tsx.
 */
export const sectionSettings = defineType({
  name: 'sectionSettings',
  title: 'Section settings',
  type: 'object',
  options: {collapsible: true, collapsed: true},
  fields: [
    defineField({
      name: 'background',
      type: 'string',
      options: {list: studioList(BACKGROUNDS), layout: 'radio', direction: 'horizontal'},
    }),
    defineField({
      name: 'spacing',
      type: 'string',
      options: {list: studioList(SPACINGS), layout: 'radio', direction: 'horizontal'},
      initialValue: 'default',
    }),
    defineField({
      name: 'anchorId',
      title: 'Anchor',
      type: 'string',
      description: 'Optional. Lets a link jump to this section: "governance" makes /about-us#governance.',
      validation: (rule) =>
        rule.custom((value) =>
          !value || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? true : 'Lowercase words joined by dashes.',
        ),
    }),
  ],
})
