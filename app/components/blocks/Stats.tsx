import {hasMedia} from '~/lib/richtext'
import {Container} from '../Container'
import {Media} from '../Media'
import {Stat} from '../Stat'
import {BlockHeader} from './BlockHeader'
import {headingLevelAt, Section} from './Section'
import type {BlockProps} from './types'

/**
 * B09 Stats: figures, each with its label and source, divided by rules rather than boxed; an optional infographic
 * beside them (after them below md).
 */
export function Stats({block, index, dataSanity}: BlockProps<'stats'>) {
  const items = (block.items ?? []).filter((item) => item.number)
  if (!items.length && !block.content?.length) return null
  const withMedia = hasMedia(block.media)
  return (
    <Section settings={block.settings} data-sanity={dataSanity()}>
      <Container>
        <BlockHeader content={block.content} headingLevel={headingLevelAt(index)} dataSanity={dataSanity('content')} />
        <div className={`grid gap-10 ${withMedia ? 'md:grid-cols-3 md:items-start' : ''}`}>
          <ul
            data-sanity={dataSanity('items')}
            className={`grid gap-8 sm:grid-cols-2 ${withMedia ? 'md:col-span-2' : 'lg:grid-cols-3'}`}
          >
            {items.map((item) => (
              <li key={item._key} className="border-t border-current pt-5">
                <Stat stat={item} />
              </li>
            ))}
          </ul>
          {withMedia ? (
            <div data-sanity={dataSanity('media')}>
              <Media media={block.media} layout="third" />
            </div>
          ) : null}
        </div>
      </Container>
    </Section>
  )
}
