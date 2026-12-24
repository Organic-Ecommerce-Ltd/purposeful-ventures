import {DocumentPdfIcon} from '@sanity/icons/DocumentPdf'
import {defineArrayMember, defineField, defineType, getPublishedId, type ValidationContext} from 'sanity'
import {PAGE_BY_PATH_FILTER, parsePagePath} from '../../pagePaths'
import {checkFrom} from '../../redirects'
import {API_VERSION} from '../../siteConfig'
import {tagsField} from '../objects/tags'

/** An old address must be one the site can redirect (the same rule as a redirect's From), and not in use already. */
async function validateOldAddress(value: string | undefined, context: ValidationContext): Promise<true | string> {
  if (!value) return true
  const {path, problem} = checkFrom(value)
  if (problem) return problem
  if (path !== value) return `Write it as ${path} (no trailing slash).`

  const route = parsePagePath(value)
  const page = route.kind === 'page' ? route.params : {slug: '', path: ''}
  const id = getPublishedId(context.document?._id ?? '')
  const taken = await context.getClient({apiVersion: API_VERSION}).fetch<string | null>(
    `select(
      count(*[${PAGE_BY_PATH_FILTER}]) > 0 => "A page",
      count(*[_type == "redirect" && from == $from]) > 0 => "A redirect",
      count(*[_type == "report" && $from in legacyPaths && !(_id in [$id, "drafts." + $id])]) > 0 => "Another report"
    )`,
    {slug: page.slug, path: page.path, from: value, id},
  )
  return taken ? `${taken} already uses this address.` : true
}

/** A report: a PDF or a link to one elsewhere, listed by content feeds. It has no page of its own. */
export const report = defineType({
  name: 'report',
  title: 'Report',
  type: 'document',
  icon: DocumentPdfIcon,
  fields: [
    defineField({name: 'title', type: 'string', validation: (rule) => rule.required()}),
    defineField({name: 'date', type: 'date', validation: (rule) => rule.required()}),
    defineField({name: 'summary', type: 'text', rows: 3}),
    defineField({
      name: 'file',
      title: 'PDF',
      type: 'file',
      options: {accept: 'application/pdf'},
      validation: (rule) =>
        rule.custom((file, {parent}) =>
          file?.asset || (parent as {externalUrl?: string} | undefined)?.externalUrl
            ? true
            : 'Upload a PDF, or give the report’s web address below.',
        ),
    }),
    defineField({
      name: 'externalUrl',
      title: 'Web address',
      type: 'url',
      description: 'For a report on another site. Used only when there is no PDF above.',
    }),
    defineField({
      name: 'legacyPaths',
      title: 'Old addresses',
      type: 'array',
      of: [defineArrayMember({type: 'string', validation: (rule) => rule.custom(validateOldAddress)})],
      description:
        'Where this report used to live on this site, such as /downloads/review.pdf. Visitors to these addresses are sent to the report.',
      validation: (rule) => rule.unique(),
    }),
    tagsField,
  ],
  orderings: [{title: 'Newest first', name: 'dateDesc', by: [{field: 'date', direction: 'desc'}]}],
  preview: {select: {title: 'title', subtitle: 'date'}},
})
