import {Container} from '../Container'
import {Embed} from '../Embed'
import {BlockHeader} from './BlockHeader'
import {headingLevelAt, Section} from './Section'
import type {BlockProps} from './types'

/** B14 Embed: a Teamtailor jobs list, a video, or another page in a frame (see <Embed>). */
export function EmbedBlock({block, index, dataSanity}: BlockProps<'embed'>) {
  if (!block.url) return null
  return (
    <Section settings={block.settings} data-sanity={dataSanity()}>
      <Container>
        <BlockHeader content={block.content} headingLevel={headingLevelAt(index)} dataSanity={dataSanity('content')} />
        <Embed embed={block} />
      </Container>
    </Section>
  )
}
