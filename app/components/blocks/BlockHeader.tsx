import type {ReactNode} from 'react'
import {PROSE_CLASSES} from '~/lib/layout'
import type {HeadingLevel, RichTextValue} from '~/lib/richtext'
import type {LinkValue} from '~/lib/sanity/links'
import {RichText} from '../RichText'
import {SmartLink} from '../SmartLink'

/**
 * A block's section header: its rich text (eyebrow, heading, standfirst), kept to the text column, with a "view
 * all" link beside it when there is one. Renders nothing when there is neither.
 */
export function BlockHeader({
  content,
  headingLevel,
  link,
  dataSanity,
  className = 'mb-10 md:mb-12',
  children,
}: {
  content: RichTextValue | null | undefined
  headingLevel: HeadingLevel
  link?: {label?: string | null; link?: LinkValue | null} | null
  dataSanity?: string
  className?: string
  children?: ReactNode
}) {
  const hasLink = Boolean(link?.link && link.label)
  if (!content?.length && !hasLink && !children) return null
  return (
    <div className={`flex flex-col gap-4 md:flex-row md:items-end md:justify-between ${className}`}>
      {content?.length ? (
        <div className={PROSE_CLASSES} data-sanity={dataSanity}>
          <RichText value={content} headingLevel={headingLevel} />
        </div>
      ) : (
        <span />
      )}
      {hasLink ? <ArrowLink link={link!.link} label={link!.label!} /> : null}
      {children}
    </div>
  )
}

/** "View all case studies →" */
export function ArrowLink({
  link,
  label,
  className = '',
}: {
  link: LinkValue | null | undefined
  label: string
  className?: string
}) {
  return (
    <SmartLink
      link={link}
      className={`shrink-0 font-semibold underline underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current ${className}`}
    >
      {label} <span aria-hidden="true">→</span>
    </SmartLink>
  )
}
