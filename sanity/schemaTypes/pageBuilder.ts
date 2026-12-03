import {EarthGlobeIcon} from '@sanity/icons/EarthGlobe'
import {defineArrayMember, defineType} from 'sanity'
import {blockMembers} from './blocks'

/**
 * The page builder: a page's blocks, and global blocks placed among them. Add new blocks to the list in
 * ./blocks/index.ts, which offers them here and in global blocks.
 */
export const pageBuilder = defineType({
  name: 'pageBuilder',
  title: 'Page builder',
  type: 'array',
  of: [
    ...blockMembers,
    // Unnamed on purpose: stored as `_type: "reference"`, which TypeGen and the page query expect (a named one is
    // stored under its name but still typed "reference").
    defineArrayMember({
      title: 'Global block',
      type: 'reference',
      icon: EarthGlobeIcon,
      to: [{type: 'globalBlock'}],
      // Global blocks are made under Global blocks, not from a page.
      options: {disableNew: true},
      validation: (rule) => rule.required().error('Choose a global block, or remove this one.'),
    }),
  ],
})
