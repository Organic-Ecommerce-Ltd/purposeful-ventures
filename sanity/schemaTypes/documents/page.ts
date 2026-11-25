import {DocumentIcon} from '@sanity/icons/Document'
import {defineField, defineType, getPublishedId} from 'sanity'
import {MAX_PAGE_DEPTH, PAGE_PATH_SELECT, pagePathFromSelection} from '../../pagePaths'
import {API_VERSION, BLOG_PATH} from '../../siteConfig'
import {chainIds, IS_BLOG_PAGE, parentPickerFilter, subtreeHeight} from '../pageHierarchy'
import {tagsField} from '../objects/tags'
import {pageSlugField} from '../slug'

export const page = defineType({
  name: 'page',
  title: 'Page',
  type: 'document',
  icon: DocumentIcon,
  fields: [
    defineField({name: 'title', type: 'string', validation: (rule) => rule.required()}),

    defineField({
      name: 'parent',
      title: 'Parent page',
      type: 'reference',
      to: [{type: 'page'}],
      description:
        'Optional. The page this one sits under, which sets its URL: /parent/this-page. The parent can have a parent of its own. Leave empty for a top-level page.',
      options: {
        disableNew: true,
        // Only offer parents that keep the tree valid: not this page, none of its own
        // descendants, and nothing too deep for this page (and its children) to fit below.
        filter: async ({document, getClient}) => {
          const id = getPublishedId(document._id)
          const client = getClient({apiVersion: API_VERSION}).withConfig({perspective: 'drafts'})
          return parentPickerFilter(id, await subtreeHeight(client, id))
        },
      },
      // The picker already hides invalid choices; this catches the rest (imports, API writes).
      validation: (rule) =>
        rule.custom(async (value, context) => {
          const parentId = value?._ref
          if (!parentId || !context.document) return true

          const id = getPublishedId(context.document._id)
          if (parentId === id) return 'A page can’t be its own parent.'

          const client = context.getClient({apiVersion: API_VERSION}).withConfig({perspective: 'drafts'})
          if (await client.fetch<boolean>(`count(*[_id == $parentId && ${IS_BLOG_PAGE}]) > 0`, {parentId})) {
            return `Posts live under ${BLOG_PATH}, so the blog page can’t have child pages.`
          }
          const parentChain = await chainIds(client, parentId)
          if (parentChain.includes(id)) {
            return 'That would create a loop: the chosen parent is already below this page.'
          }

          const deepest = parentChain.length + 1 + (await subtreeHeight(client, id))
          return deepest > MAX_PAGE_DEPTH
            ? `Pages can be nested up to ${MAX_PAGE_DEPTH} levels deep. This page and its child pages would reach ${deepest}.`
            : true
        }),
    }),

    pageSlugField,
    defineField({
      name: 'pageBuilder',
      title: 'Page content',
      type: 'pageBuilder',
      // The wireframes: every page ends with a clear next step.
      validation: (rule) =>
        rule.custom((blocks) => {
          const last = (blocks as Array<{_type?: string}> | undefined)?.at(-1)
          // A global block may well be the site's banner: it isn't looked into.
          return !last || last._type === 'ctaBanner' || last._type === 'reference'
            ? true
            : {message: 'End the page with a call to action banner.', level: 'warning'}
        }),
    }),
    tagsField,
    defineField({name: 'seo', type: 'seo'}),
  ],
  orderings: [
    {
      title: 'Parent, then slug',
      name: 'parentSlug',
      by: [
        {field: 'parent._ref', direction: 'asc'},
        {field: 'slug.current', direction: 'asc'},
      ],
    },
    {title: 'Title (A to Z)', name: 'titleAsc', by: [{field: 'title', direction: 'asc'}]},
  ],
  preview: {
    // The subtitle is the page's full path: the slugs of its parents, followed through the references.
    select: {title: 'title', ...PAGE_PATH_SELECT},
    prepare: ({title, ...path}) => ({title, subtitle: pagePathFromSelection(path) ?? 'No slug'}),
  },
})
