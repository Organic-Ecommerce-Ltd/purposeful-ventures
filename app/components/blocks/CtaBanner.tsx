import {Container} from '../Container'
import {RichText} from '../RichText'
import {headingLevelAt, Section} from './Section'
import type {BlockProps} from './types'

/** B10 Call to action banner: a clear next step, dark by default. Buttons stack full width on phones. */
export function CtaBanner({block, index, dataSanity}: BlockProps<'ctaBanner'>) {
  return (
    <Section settings={block.settings} defaultBackground="dark" data-sanity={dataSanity()}>
      <Container>
        <div
          data-sanity={dataSanity('content')}
          className="mx-auto max-w-2xl text-center [&_.not-prose]:justify-center [&_.btn]:max-sm:w-full"
        >
          <RichText value={block.content} headingLevel={headingLevelAt(index)} size="lg" />
        </div>
      </Container>
    </Section>
  )
}
