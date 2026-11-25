import {stegaClean} from '@sanity/client/stega'
import {pickOption, TEXT_WIDTHS} from '../../../sanity/richTextOptions'
import {PROSE_CLASSES} from '~/lib/layout'
import {Container} from '../Container'
import {RichText} from '../RichText'
import {headingLevelAt, Section} from './Section'
import type {BlockProps} from './types'

/** B03 Rich text: the text editor's content, narrow (760px) or wide (1152px). */
export function TextBlock({block, index, dataSanity}: BlockProps<'textBlock'>) {
  const width = pickOption(TEXT_WIDTHS, block.width ? stegaClean(block.width) : block.width, 'narrow')
  return (
    <Section settings={block.settings} data-sanity={dataSanity()}>
      <Container>
        <div className={width === 'narrow' ? PROSE_CLASSES : ''} data-sanity={dataSanity('content')}>
          {/* Headings get ids from their text ("Our team" is #our-team), so links can jump to a section. */}
          <RichText
            value={block.content}
            headingLevel={headingLevelAt(index)}
            imageLayout={width === 'narrow' ? 'prose' : 'container'}
            anchors
          />
        </div>
      </Container>
    </Section>
  )
}
