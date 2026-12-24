import {stegaClean} from '@sanity/client/stega'
import {fileLabel, ITEM_LABELS, readTime, type FeedItem} from '~/lib/feeds'
import {formatDate} from '~/lib/format'
import {hasMedia, type HeadingLevel} from '~/lib/richtext'
import type {LinkValue} from '~/lib/sanity/links'
import {Media} from '../Media'
import {SanityImage} from '../SanityImage'
import {SmartLink} from '../SmartLink'

/** Where an item goes: its page, a report's file (which downloads) or web address, or an organisation's website. */
export function itemLink(item: FeedItem): LinkValue | null {
  if (item.href) return {linkType: 'internal', href: item.href}
  if (item.file?.url) return {linkType: 'file', href: item.file.url}
  const address = item.externalUrl || item.website
  if (address) return {linkType: 'url', href: address}
  return null
}

/** "Case study · 4 min read", "Report · PDF, 2.4 MB". */
export function itemMeta(item: FeedItem): string {
  const type = ITEM_LABELS[stegaClean(item._type)] ?? ''
  const minutes = readTime(item.textLength)
  const extra = item.file ? fileLabel(item.file) : minutes ? `${minutes} min read` : null
  return [type, extra].filter(Boolean).join(' · ')
}

/** The tags shown on a card: portfolios first, at most two. */
export function itemTags(item: FeedItem) {
  return [...(item.tags ?? [])]
    .sort(
      (a, b) => Number(stegaClean(b.group ?? '') === 'portfolio') - Number(stegaClean(a.group ?? '') === 'portfolio'),
    )
    .slice(0, 2)
}

export function Tags({item}: {item: FeedItem}) {
  const tags = itemTags(item)
  if (!tags.length) return null
  return (
    <ul className="flex flex-wrap gap-2">
      {tags.map((tag) => (
        <li key={tag._id} className="border border-current px-2 py-0.5 type-small">
          {tag.title}
        </li>
      ))}
    </ul>
  )
}

/** A whole-card link to the item, named by its title. */
function TitleLink({item, Heading, className}: {item: FeedItem; Heading: 'h3'; className: string}) {
  const link = itemLink(item)
  return (
    <Heading className={className}>
      {link ? (
        <SmartLink
          link={link}
          className="after:absolute after:inset-0 hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
        >
          {item.title}
        </SmartLink>
      ) : (
        item.title
      )}
    </Heading>
  )
}

/** A grid card: image, tags, title, then type and reading time (the wireframes' card atom). */
export function FeedCard({item, headingLevel}: {item: FeedItem; headingLevel: HeadingLevel}) {
  const Heading = `h${Math.min(6, headingLevel)}` as 'h3'
  return (
    <article className="relative flex h-full flex-col">
      <div className="mb-4">
        {hasMedia(item.media) ? (
          <Media media={item.media} layout="third" aspectRatio={3 / 2} caption={false} />
        ) : item.image?.asset ? (
          <SanityImage
            image={item.image}
            layout="third"
            aspectRatio={3 / 2}
            fit={item._type === 'organisation' ? 'contain' : 'cover'}
            className="w-full bg-surface"
          />
        ) : (
          <div className="aspect-3/2 bg-surface" />
        )}
      </div>
      <Tags item={item} />
      <TitleLink item={item} Heading={Heading} className="mt-3 type-h4" />
      <p className="mt-2 type-small text-muted">{itemMeta(item)}</p>
    </article>
  )
}

/** A list row: date first (announcements), then title, tag and reading time or file details. */
export function FeedRow({item, headingLevel}: {item: FeedItem; headingLevel: HeadingLevel}) {
  const Heading = `h${Math.min(6, headingLevel)}` as 'h3'
  return (
    <article className="relative flex flex-col gap-1 border-b border-line py-4 md:flex-row md:items-baseline md:gap-6">
      <p className="order-2 type-small text-muted md:order-none md:w-32 md:shrink-0">
        {item.date ? formatDate(item.date) : null}
      </p>
      <TitleLink item={item} Heading={Heading} className="order-1 type-h4 md:order-none md:flex-1" />
      <div className="order-3 flex flex-wrap items-center gap-3 md:order-none">
        <Tags item={item} />
        <p className="type-small text-muted">{itemMeta(item).split(' · ').slice(1).join(' · ')}</p>
      </div>
    </article>
  )
}
