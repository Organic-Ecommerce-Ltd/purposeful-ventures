import {stegaClean} from '@sanity/client/stega'
import {GRID_COLUMNS, pickOption, type GridColumns} from '../../sanity/richTextOptions'
import {richTextExcerpt, type CardValue, type CardsValue, type HeadingLevel} from '~/lib/richtext'
import type {ImageLayout} from '~/lib/sanity/image'
import {Media} from './Media'
import {SmartLink} from './SmartLink'

/** Grid classes per column count: 4 > 2 > 1 at lg and sm. Written out in full so Tailwind sees them. */
const GRID_CLASSES: Record<GridColumns, string> = {
  '2': 'sm:grid-cols-2',
  '3': 'sm:grid-cols-2 lg:grid-cols-3',
  '4': 'sm:grid-cols-2 lg:grid-cols-4',
}

const IMAGE_LAYOUT: Record<GridColumns, ImageLayout> = {'2': 'half', '3': 'third', '4': 'quarter'}

/**
 * A grid of cards (the card grid block, and the card grid in rich text). A card shows its own title and text, or
 * the linked page's; with media it is a card, without it a tile. Cards whose link goes nowhere and that have
 * nothing of their own to show are left out.
 */
export function Cards({
  cards,
  headingLevel = 3,
  className = '',
}: {
  cards: CardsValue | null | undefined
  headingLevel?: HeadingLevel
  className?: string
}) {
  const columns = pickOption(GRID_COLUMNS, cards?.columns ? stegaClean(cards.columns) : cards?.columns, '3')
  const items = (cards?.items ?? []).filter((item) => cardTitle(item))
  if (!items.length) return null

  return (
    <ul className={`grid grid-cols-1 gap-6 ${GRID_CLASSES[columns]} ${className}`.trim()}>
      {items.map((item) => (
        <li key={item._key} className="flex">
          <Card card={item} headingLevel={headingLevel} layout={IMAGE_LAYOUT[columns]} />
        </li>
      ))}
    </ul>
  )
}

/** The card's own title, or the linked document's. */
const cardTitle = (card: CardValue) => card.title || card.target?.title || undefined

function Card({card, headingLevel, layout}: {card: CardValue; headingLevel: HeadingLevel; layout: ImageLayout}) {
  const Heading = `h${Math.min(6, headingLevel)}` as 'h3'
  const media = card.media ?? card.target?.media
  const text = card.text || card.target?.summary || richTextExcerpt(card.target?.intro, 160)
  const hasLink = Boolean(card.link)

  return (
    <article className={`relative flex w-full flex-col ${media ? '' : 'bg-surface p-6'}`}>
      {media ? <Media media={media} layout={layout} aspectRatio={3 / 2} caption={false} className="mb-4" /> : null}
      <Heading className="type-h4">{cardTitle(card)}</Heading>
      {text ? <p className="mt-2 text-muted">{text}</p> : null}
      {hasLink ? (
        <p className="mt-auto pt-4">
          <SmartLink
            link={card.link}
            className="font-semibold underline underline-offset-4 after:absolute after:inset-0 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground"
          >
            Read more<span className="sr-only">: {cardTitle(card)}</span> <span aria-hidden="true">→</span>
          </SmartLink>
        </p>
      ) : null}
    </article>
  )
}
