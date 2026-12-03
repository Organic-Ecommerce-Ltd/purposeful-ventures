import {stegaClean} from '@sanity/client/stega'

/** One step of a breadcrumb trail. */
export interface Crumb {
  name: string
  href: string
}

/**
 * Where a page sits: home, its ancestors, then the page. `ancestors` arrive unordered, so they're sorted by path
 * depth; names keep any stega so draft-mode crumbs stay click-to-edit.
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
