/**
 * What counts as a usable link: ONE RULE, used by the Studio to validate what editors type and by the
 * site to decide what it will render. They used to disagree: the Studio accepted a bare `contact`
 * (any "relative" URL) and the site quietly dropped it, so the editor saw a link that wasn't there.
 *
 * A link is one of:
 *   - a path on this site: `/contact` (one leading slash, not `//host`)
 *   - an anchor on the page: `#pricing`
 *   - a web address: `https://example.com`
 *   - `mailto:` or `tel:`
 * Anything else (`javascript:`, `contact`, `//evil.example`) is not a link.
 *
 * The same test, `isLocalPath`, guards redirects (the draft-mode routes) so they can only ever stay on
 * this site.
 *
 * Free of imports so it loads in Node, the browser and the Studio.
 */

export type LinkKind = 'path' | 'anchor' | 'http' | 'mailto' | 'tel'

export interface ParsedLink {
  /** The link, trimmed. */
  href: string
  kind: LinkKind
}

/** What editors may link to, in the words the Studio shows next to the field. */
export const LINK_HELP =
  'A full URL (https://...), mailto:, tel:, a path on this site that starts with / (such as /contact), or #anchor.'

/**
 * A path on this site: one leading slash, and neither a second slash nor a backslash after it (browsers
 * treat `/\host` as `//host`, which is another site). No control characters.
 */
export function isLocalPath(value: string | null | undefined): boolean {
  return typeof value === 'string' && /^\/(?![/\\])[^\\\u0000-\u001f\u007f]*$/.test(value)
}

/** `value` if it is a path on this site, otherwise `fallback`. For redirects. */
export function localPathOr(value: string | null | undefined, fallback = '/'): string {
  return value && isLocalPath(value) ? value : fallback
}

/**
 * A path as redirects compare it: decoded, and without a trailing slash (except the root itself), so
 * `/About%20us/` and `/About us` are the same address. Null if it isn't a path on this site.
 */
export function redirectPath(path: string | null | undefined): string | null {
  if (!path || !isLocalPath(path)) return null
  let decoded = path
  try {
    decoded = decodeURIComponent(path)
  } catch {
    // Malformed escapes: compare it as it is.
  }
  return decoded.length > 1 ? decoded.replace(/\/+$/, '') || '/' : decoded
}

/** The link, if it is one. Expects text already cleaned of stega. */
export function parseLink(value: string | null | undefined): ParsedLink | null {
  const href = value?.trim()
  if (!href) return null

  if (isLocalPath(href)) return {href, kind: 'path'}
  if (href.startsWith('#')) return /\s/.test(href) ? null : {href, kind: 'anchor'}

  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(href)?.[1].toLowerCase()
  switch (scheme) {
    case 'http':
    case 'https':
      try {
        return new URL(href).hostname ? {href, kind: 'http'} : null
      } catch {
        return null
      }
    case 'mailto':
    case 'tel':
      return href.length > scheme.length + 1 ? {href, kind: scheme} : null
    default:
      return null
  }
}

// ---------------------------------------------------------------------------------------------
// The kinds of link an editor can make (the `link` type: sanity/schemaTypes/objects/link.ts)
// ---------------------------------------------------------------------------------------------

/** What a link points to: the `linkType` stored on every link. Renaming a value orphans existing links. */
export const LINK_TYPES = [
  {title: 'Page or post', value: 'internal'},
  {title: 'Web address or path', value: 'url'},
  {title: 'Email', value: 'email'},
  {title: 'Phone', value: 'phone'},
  {title: 'File download', value: 'file'},
] as const
export type LinkType = (typeof LINK_TYPES)[number]['value']

/** A section of a page: an element's id, as typed after `#` (the `#` itself is optional). */
const ANCHOR = /^#?[A-Za-z][\w-]*$/

/** `href` with a section of the page to jump to, if one is given. */
export function withAnchor(href: string, anchor: string | null | undefined): string {
  const id = anchor?.trim().replace(/^#/, '')
  return id ? `${href}#${id}` : href
}

/** `mailto:` for an address, with an optional subject line. */
export function mailtoHref(email: string, subject?: string | null): string {
  const address = email.trim()
  if (!address) return ''
  return `mailto:${address}${subject?.trim() ? `?subject=${encodeURIComponent(subject.trim())}` : ''}`
}

/** `tel:` for a number as people write it: `+44 (0)20 7946 0000` becomes `tel:+4402079460000`. */
export function telHref(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '')
  return digits.replace(/\D/g, '').length >= 3 ? `tel:${digits}` : ''
}

/** For the Studio: a phone number someone could dial. */
export function validatePhone(value: string | null | undefined): true | string {
  return !value || (/^\+?[\d\s().-]+$/.test(value.trim()) && telHref(value))
    ? true
    : 'Use digits, spaces and an optional + at the start, such as +44 20 7946 0000.'
}

/** For the Studio: a section id, the part of an address after `#`. */
export function validateAnchor(value: string | null | undefined): true | string {
  return !value || ANCHOR.test(value.trim())
    ? true
    : 'Use the part of the address after #: letters, numbers and dashes, such as our-team.'
}

/** For a Studio `rule.custom(...)`: true when the value is empty or a usable link, otherwise what to fix. */
export function validateLink(value: string | null | undefined): true | string {
  return !value || parseLink(value) ? true : `This isn't a usable link. Use ${LINK_HELP}`
}

/**
 * For fields that must be a web address, such as a social profile. Narrower than a link, so anything
 * it accepts the site renders too.
 */
export function validateWebAddress(value: string | null | undefined): true | string {
  return !value || parseLink(value)?.kind === 'http' ? true : 'Use a full web address, starting with https://'
}
