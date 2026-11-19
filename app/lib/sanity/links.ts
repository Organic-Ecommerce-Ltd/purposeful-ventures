import {stegaClean} from '@sanity/client/stega'
import {mailtoHref, parseLink, telHref, withAnchor, type ParsedLink} from '../../../sanity/linkRule'

/**
 * A Sanity string used as a link, ready to render: cleaned of stega (invisible, but it breaks URLs)
 * and checked against the one link rule the Studio validates with too (sanity/linkRule.ts).
 * Null for empty values and anything that isn't a link, such as a `javascript:` address.
 */
export function resolveLink(href: string | null | undefined): ParsedLink | null {
  return href ? parseLink(stegaClean(href)) : null
}

/** A `link` as `linkFragment` (app/lib/sanity/fragments.ts) returns it. Structural: generated types fit it. */
export interface LinkValue {
  linkType?: string | null
  /** A page's or post's path, the address as written, or a file's URL, depending on `linkType`. */
  href?: string | null
  anchor?: string | null
  email?: string | null
  subject?: string | null
  phone?: string | null
  newTab?: boolean | null
}

/** Everything needed to render a link. */
export interface LinkTarget extends ParsedLink {
  newTab: boolean
  /** A file: the browser saves it rather than opening it. */
  download: boolean
}

/**
 * Where a link from Sanity goes, and how to open it. Null when it goes nowhere usable: nothing chosen
 * yet, a page that was deleted, or an address the link rule refuses.
 */
export function linkTarget(link: LinkValue | null | undefined): LinkTarget | null {
  if (!link) return null
  const clean = (value: string | null | undefined) => (value ? stegaClean(value).trim() : '')
  const type = clean(link.linkType) || 'internal'

  const href =
    type === 'internal'
      ? clean(link.href) && withAnchor(clean(link.href), clean(link.anchor))
      : type === 'url'
        ? clean(link.href)
        : type === 'email'
          ? mailtoHref(clean(link.email), clean(link.subject))
          : type === 'phone'
            ? telHref(clean(link.phone))
            : type === 'file' && clean(link.href)
              ? // `?dl=` makes Sanity's CDN send the file as a download, with its original name.
                `${clean(link.href)}?dl=`
              : ''

  const parsed = parseLink(href)
  if (!parsed) return null
  return {
    ...parsed,
    newTab: Boolean(link.newTab) && (type === 'url' || type === 'file'),
    download: type === 'file',
  }
}

/** A button as `buttonFragment` returns it. */
export interface ButtonValue {
  _key?: string
  label?: string | null
  style?: string | null
  link?: LinkValue | null
}
