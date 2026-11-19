import type {ComponentProps, ReactNode} from 'react'
import {Link, NavLink} from 'react-router'
import {useDraftMode} from '~/lib/sanity/draftMode'
import {linkTarget, resolveLink, type LinkTarget, type LinkValue} from '~/lib/sanity/links'

/** Where the link goes: a link from Sanity, or an address the code has. One or the other. */
type Destination =
  | {
      /** A `link` from Sanity, as `linkFragment` returns it: a page or post, an address, an email, a phone number, a file. */
      link: LinkValue | null | undefined
      href?: never
      blank?: never
    }
  | {
      /** An address the code has: a path (`/blog?page=2`), or a web address from a plain field. Checked before use. */
      href: string | null | undefined
      /** Open in a new tab (web addresses only). */
      blank?: boolean | null
      link?: never
    }

type SmartLinkProps = Omit<ComponentProps<'a'>, 'href' | 'children' | 'target' | 'download'> &
  Destination & {
    children: ReactNode
    /** Use NavLink so the current page gets aria-current="page". */
    nav?: boolean
  }

/**
 * THE link component. It renders where a link goes, and nothing about how it looks: pass a className
 * (or wrap it, as <Buttons> does). Paths on this site use client-side routing; everything else is a
 * plain, safe `<a>`: new tabs get `rel="noopener noreferrer"`, files download. A link that goes nowhere
 * usable keeps its text and loses the link.
 */
export function SmartLink({link, href, blank, nav, children, ...props}: SmartLinkProps) {
  const target: LinkTarget | null =
    link !== undefined ? linkTarget(link) : plainTarget(resolveLink(href), Boolean(blank))
  // Visitors get the next page fetched on hover. Editors don't: draft responses are never cached, so a
  // prefetch would only cost an extra uncached request.
  const prefetch = useDraftMode() ? 'none' : 'intent'

  if (!target) return <span className={props.className}>{children}</span>

  if (target.kind === 'path' && !target.newTab) {
    const {className, ...rest} = props
    if (nav) {
      return (
        <NavLink {...rest} to={target.href} end className={className} prefetch={prefetch}>
          {children}
        </NavLink>
      )
    }
    return (
      <Link {...rest} to={target.href} className={className} prefetch={prefetch}>
        {children}
      </Link>
    )
  }

  return (
    <a
      {...props}
      href={target.href}
      target={target.newTab ? '_blank' : undefined}
      rel={target.newTab ? 'noopener noreferrer' : undefined}
      download={target.download || undefined}
    >
      {children}
    </a>
  )
}

const plainTarget = (parsed: ReturnType<typeof resolveLink>, blank: boolean): LinkTarget | null =>
  parsed ? {...parsed, newTab: blank && parsed.kind === 'http', download: false} : null
