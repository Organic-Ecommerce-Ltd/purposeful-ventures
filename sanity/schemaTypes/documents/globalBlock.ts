import {EarthGlobeIcon} from '@sanity/icons/EarthGlobe'
import {defineField, defineType} from 'sanity'
import {GlobalBlockInput} from '../../components/GlobalBlockInput'
import {blockMembers, blockTypes} from '../blocks'

/**
 * A global block: one block, made here and placed on any number of pages (the page builder's "Global block").
 * Pages hold only a reference, so it is edited here alone, and every page that uses it shows the change.
 */
export const globalBlock = defineType({
  name: 'globalBlock',
  title: 'Global block',
  type: 'document',
  icon: EarthGlobeIcon,
  // A warning above the form that it is shared: editors usually get here from a page in Presentation.
  components: {input: GlobalBlockInput},
  fields: [
    defineField({
      name: 'title',
      title: 'Name',
      type: 'string',
      description: 'What editors choose it by in the page builder. It isn’t shown on the site.',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'block',
      type: 'array',
      of: blockMembers,
      description: 'Shown wherever this global block is placed: changes here show on every page that uses it.',
      // One block, which stands in for a block on each page. Adding one either side would make two.
      options: {disableActions: ['addBefore', 'addAfter', 'duplicate']},
      validation: (rule) => rule.required().length(1).error('A global block holds one block.'),
    }),
  ],
  preview: {
    select: {title: 'title', blockType: 'block.0._type'},
    prepare: ({title, blockType}) => ({
      title: title || 'Untitled global block',
      // "Global block · Text": in a page's list of blocks, this is what marks it as global.
      subtitle: ['Global block', blockTypes.find((type) => type.name === blockType)?.title].filter(Boolean).join(' · '),
    }),
  },
})
