import type {PortableTextComponents} from '@portabletext/react'
import type {RichTextButtonGroup} from '~/lib/richtext'
import {Buttons} from '../Buttons'
import {Container} from '../Container'
import {RichText} from '../RichText'

/** The banner's buttons are centred, like its text. Defined once, so the renderers keep their identity. */
const CENTRED: PortableTextComponents = {
  types: {
    buttonGroup: ({value}: {value: RichTextButtonGroup}) => (
      <Buttons buttons={value.buttons} className="not-prose my-8 justify-center" />
    ),
  },
}
import {headingLevelAt, Section} from './Section'
import type {BlockProps} from './types'

/** B10 Call to action banner: a clear next step, dark by default. */
export function CtaBanner({block, index, dataSanity}: BlockProps<'ctaBanner'>) {
  return (
    <Section settings={block.settings} defaultBackground="dark" data-sanity={dataSanity()}>
      <Container>
        <div data-sanity={dataSanity('content')} className="mx-auto max-w-2xl text-center">
          <RichText value={block.content} headingLevel={headingLevelAt(index)} size="lg" components={CENTRED} />
        </div>
      </Container>
    </Section>
  )
}
