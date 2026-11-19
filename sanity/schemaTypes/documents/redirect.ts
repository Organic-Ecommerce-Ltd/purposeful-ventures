import {TransferIcon} from '@sanity/icons/Transfer'
import {defineField, defineType, getPublishedId} from 'sanity'
import {PAGE_BY_PATH_FILTER, parsePagePath} from '../../pagePaths'
import {checkFrom} from '../../redirects'
import {API_VERSION} from '../../siteConfig'
import {describeLink, isLinkComplete, linkPreviewSelection, type LinkValue} from '../objects/link'

/**
 * A redirect: an old address on this site that now sends visitors (and search engines) somewhere else.
 * Use one when a page moves or is renamed, or for the old site's addresses after a migration. The site
 * looks redirects up only when a request would otherwise be a 404 (app/lib/redirects.server.ts), so they
 * cost nothing on normal page views.
 */
export const redirect = defineType({
  name: 'redirect',
  title: 'Redirect',
  type: 'document',
  icon: TransferIcon,
  fields: [
    defineField({
      name: 'from',
      title: 'From',
      type: 'string',
      description: 'The old address on this site, starting with a slash: /about-us, or /old-site/page.html.',
      validation: (rule) => [
        rule.required().custom(async (value, context) => {
          if (!value) return true
          // The same question the import asks (sanity/redirects.ts).
          const checked = checkFrom(value)
          if (checked.problem) return checked.problem
          const path = checked.path
          if (path !== value) return `Write it as ${path} (no trailing slash).`

          const id = getPublishedId(context.document?._id ?? '')
          const taken = await context
            .getClient({apiVersion: API_VERSION})
            .fetch<boolean>(`count(*[_type == "redirect" && from == $path && !(_id in [$id, "drafts." + $id])]) > 0`, {
              path,
              id,
            })
          return taken ? 'Another redirect already starts from this address.' : true
        }),
        // A page at the same address wins, so the redirect would never be used.
        rule
          .custom(async (value, context) => {
            const route = value ? parsePagePath(value) : null
            if (route?.kind !== 'page') return true
            const client = context.getClient({apiVersion: API_VERSION})
            const exists = await client.fetch<boolean>(`count(*[${PAGE_BY_PATH_FILTER}]) > 0`, route.params)
            return exists ? 'A page lives at this address, so this redirect only applies once that page is gone.' : true
          })
          .warning(),
      ],
    }),
    defineField({
      name: 'to',
      title: 'To',
      type: 'link',
      description: 'Where to send visitors instead: a page or post, any web address, or a file.',
      validation: (rule) =>
        rule.custom((value) => {
          const target = value as LinkValue
          if (!isLinkComplete(target)) return 'Choose where this redirect goes.'
          return target?.linkType === 'email' || target?.linkType === 'phone'
            ? 'A redirect can go to a page or post, a web address or a file.'
            : true
        }),
    }),
    defineField({
      name: 'origin',
      title: 'How it was made',
      type: 'string',
      description: 'Redirects made for you are marked, so you can tell why they exist. Delete any you don’t want.',
      options: {
        list: [
          {title: 'Made when a page or post was renamed or moved', value: 'moved'},
          {title: 'Imported from a file', value: 'imported'},
        ],
      },
      readOnly: true,
      // Only redirects made for you have one; an editor's own need no explanation.
      hidden: ({value}) => !value,
    }),
    defineField({
      name: 'permanent',
      title: 'Permanent',
      type: 'boolean',
      initialValue: true,
      description:
        'On: a permanent move (301), and search engines move the old address’s ranking to the new one. Off: a temporary one (302).',
    }),
  ],
  orderings: [
    {title: 'Old address (A to Z)', name: 'fromAsc', by: [{field: 'from', direction: 'asc'}]},
    {title: 'Newest first', name: 'newest', by: [{field: '_createdAt', direction: 'desc'}]},
  ],
  preview: {
    select: {from: 'from', permanent: 'permanent', origin: 'origin', ...linkPreviewSelection('to.')},
    prepare: ({from, permanent, origin, ...target}) => ({
      title: from ?? 'New redirect',
      subtitle: `→ ${describeLink(target)}${permanent === false ? ' (temporary)' : ''}${
        origin === 'moved' ? ' · made when a page moved' : origin === 'imported' ? ' · imported' : ''
      }`,
    }),
  },
})
