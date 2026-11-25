import type {HeadingLevel} from '~/lib/richtext'
import {Cards} from '../Cards'
import {Container} from '../Container'
import {BlockHeader} from './BlockHeader'
import {headingLevelAt, Section} from './Section'
import type {BlockProps} from './types'

/** B04 Card grid: tiles and cards, 2, 3 or 4 across (2 below lg, 1 below sm). */
export function CardGridBlock({block, index, dataSanity}: BlockProps<'cardGrid'>) {
  const level = headingLevelAt(index)
  return (
    <Section settings={block.settings} data-sanity={dataSanity()}>
      <Container>
        <BlockHeader content={block.content} headingLevel={level} dataSanity={dataSanity('content')} />
        <div data-sanity={dataSanity('items')}>
          <Cards cards={block} headingLevel={(level + 1) as HeadingLevel} />
        </div>
      </Container>
    </Section>
  )
}
