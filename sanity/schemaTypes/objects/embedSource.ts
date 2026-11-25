import {CodeBlockIcon} from '@sanity/icons/CodeBlock'
import {defineField, defineType} from 'sanity'
import {EMBED_PROVIDERS, studioList} from '../../richTextOptions'

/**
 * What an embed shows, shared by the embed block and the embed component in rich text: a Teamtailor jobs list,
 * a YouTube or Vimeo video, or another page in a frame. The fallback link and consent note are for when
 * embeds wait for cookie consent (not built yet).
 */
export const embedFields = [
  defineField({
    name: 'provider',
    type: 'string',
    options: {list: studioList(EMBED_PROVIDERS), layout: 'radio', direction: 'horizontal'},
    initialValue: 'video',
  }),
  defineField({
    name: 'url',
    title: 'Address or ID',
    type: 'string',
    description: 'The embed’s web address (for Teamtailor, the jobs page address).',
    validation: (rule) => rule.required(),
  }),
  defineField({
    name: 'title',
    type: 'string',
    description: 'Describes the embed for screen readers.',
    validation: (rule) => rule.required(),
  }),
  defineField({
    name: 'fallbackLink',
    title: 'Fallback link',
    type: 'linkWithLabel',
    description: 'Shown instead while the embed can’t load.',
  }),
  defineField({name: 'consentNote', title: 'Consent note', type: 'string'}),
]

export const embedSource = defineType({
  name: 'embedSource',
  title: 'Embed',
  type: 'object',
  icon: CodeBlockIcon,
  fields: embedFields,
  preview: {select: {title: 'title', subtitle: 'provider'}},
})
