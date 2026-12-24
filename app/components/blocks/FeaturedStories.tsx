import {featuredStories, type FeedItem} from '~/lib/feeds'
import {hasMedia} from '~/lib/richtext'
import {Container} from '../Container'
import {Media} from '../Media'
import {SmartLink} from '../SmartLink'
import {BlockHeader} from './BlockHeader'
import {itemLink, Tags} from './FeedCard'
import {headingLevelAt, Section} from './Section'
import type {BlockProps} from './types'

/**
 * B06 Featured stories: one large case study with its pull quote, and up to three smaller ones with their outcome
 * line. Stacks below lg; on phones the smaller ones are thumbnail rows.
 */
export function FeaturedStoriesBlock({block, index, dataSanity}: BlockProps<'featuredStories'>) {
  const level = headingLevelAt(index)
  const {featured, more} = featuredStories(block as unknown as Parameters<typeof featuredStories>[0])
  if (!featured) return null
  const Heading = `h${Math.min(6, level + 1)}` as 'h3'

  return (
    <Section settings={block.settings} data-sanity={dataSanity()}>
      <Container>
        <BlockHeader
          content={block.content}
          headingLevel={level}
          link={block.viewAll}
          dataSanity={dataSanity('content')}
        />
        <div className="grid gap-10 lg:grid-cols-5">
          <article className="relative lg:col-span-3">
            <Media media={featured.media} layout="half" aspectRatio={16 / 10} caption={false} className="mb-5" />
            <Tags item={featured} />
            <Heading className="mt-3 type-h3">
              <StoryLink item={featured} />
            </Heading>
            {featured.quote ? <p className="mt-3 type-lead">“{featured.quote}”</p> : null}
          </article>
          {more.length ? (
            <ul className="grid content-start gap-6 lg:col-span-2">
              {more.map((item: FeedItem) => (
                <li key={item._id}>
                  <article className="relative flex gap-4">
                    <div className="w-24 shrink-0 sm:w-32">
                      {hasMedia(item.media) ? (
                        <Media media={item.media} layout={{width: 128}} aspectRatio={1} caption={false} />
                      ) : (
                        <div className="aspect-square bg-surface" />
                      )}
                    </div>
                    <div>
                      <Tags item={item} />
                      <Heading className="mt-2 type-h4">
                        <StoryLink item={item} />
                      </Heading>
                      {item.outcome ? <p className="mt-1 type-small text-muted">{item.outcome}</p> : null}
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Container>
    </Section>
  )
}

function StoryLink({item}: {item: FeedItem}) {
  const link = itemLink(item)
  return link ? (
    <SmartLink
      link={link}
      className="after:absolute after:inset-0 hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current"
    >
      {item.title}
    </SmartLink>
  ) : (
    <>{item.title}</>
  )
}
