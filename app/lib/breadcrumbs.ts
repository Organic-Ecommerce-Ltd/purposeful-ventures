import {stegaClean} from '@sanity/client/stega'

/** One step of a breadcrumb trail. */
export interface Crumb {
  name: string
  href: string
}

/**
 * Where a page sits: the homepage, the pages above it, then the page itself. The page shows it
 * (`<Breadcrumbs>`) and search engines read it (`breadcrumbJsonLd`), from the same trail.
 *
 * `ancestors` come from PAGE_QUERY in no particular order; each one's path is the next one's parent, so
 * fewer segments means higher up. One that can't be linked to is left out. Names keep any stega, so in
 * draft mode they stay click-to-edit (structured data is cleaned on its way out).
 */
export function pageTrail(
  page: {title: string; ancestors: ReadonlyArray<{title: string | null; href: string | null}>},
  href: string,
  homeName: string,
): Crumb[] {
  const depth = (crumb: Crumb) => crumb.href.split('/').length
  const above = page.ancestors
    .map((ancestor) => ({name: ancestor.title ?? '', href: stegaClean(ancestor.href ?? '')}))
    .filter((crumb) => crumb.name && crumb.href.startsWith('/') && crumb.href !== '/')
    .sort((a, b) => depth(a) - depth(b))
  return [{name: homeName, href: '/'}, ...above, {name: page.title, href}]
}
