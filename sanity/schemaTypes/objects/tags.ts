import {defineArrayMember, defineField} from 'sanity'

/**
 * Tags on a page or a content document: what automatic feeds and filters match on (the read me's page context).
 * Tags are documents, so everyone picks from the same list.
 */
export const tagsField = defineField({
  name: 'tags',
  type: 'array',
  description: 'What this is about. Content feeds on a page show what shares its tags.',
  of: [defineArrayMember({type: 'reference', to: [{type: 'tag'}], options: {disableNew: false}})],
  validation: (rule) => rule.unique(),
})
