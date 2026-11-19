import type {Crumb} from '~/lib/breadcrumbs'
import {SmartLink} from './SmartLink'

interface BreadcrumbsProps {
  /** Top first, ending with the current page (`pageTrail` in app/lib/breadcrumbs.ts). */
  trail: Crumb[]
  className?: string
}

/** Where this page sits, as links to the pages above it. The current page is the last step, not a link. */
export function Breadcrumbs({trail, className = ''}: BreadcrumbsProps) {
  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold uppercase tracking-[0.18em]">
        {trail.map((crumb, index) => {
          const current = index === trail.length - 1
          return (
            <li key={crumb.href} className="flex items-center gap-x-2">
              {index > 0 ? <Separator /> : null}
              {current ? (
                <span aria-current="page" className="opacity-70">
                  {crumb.name}
                </span>
              ) : (
                <SmartLink href={crumb.href} className="underline-offset-4 hover:underline">
                  {crumb.name}
                </SmartLink>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function Separator() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5 opacity-50" fill="none">
      <path d="m6 3.5 4.5 4.5L6 12.5" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  )
}
