import {stegaClean} from '@sanity/client/stega'
import {NOTICE_TONES, pickOption} from '../../../sanity/richTextOptions'
import {PROSE_CLASSES} from '~/lib/layout'
import {Container} from '../Container'
import {RichText} from '../RichText'
import {headingLevelAt, Section} from './Section'
import type {BlockProps} from './types'

/** B15 Notice: a boxed message. "Important" has a heavier border. */
export function Notice({block, index, dataSanity}: BlockProps<'notice'>) {
  if (!block.content?.length) return null
  const tone = pickOption(NOTICE_TONES, block.tone ? stegaClean(block.tone) : block.tone, 'info')
  return (
    <Section settings={block.settings} data-sanity={dataSanity()}>
      <Container>
        <aside
          role="note"
          className={`${PROSE_CLASSES} border-current p-6 md:p-8 ${tone === 'important' ? 'border-2' : 'border'}`}
        >
          {block.label ? (
            <p data-sanity={dataSanity('label')} className="mb-2 type-eyebrow">
              {block.label}
            </p>
          ) : null}
          <div data-sanity={dataSanity('content')}>
            <RichText value={block.content} headingLevel={headingLevelAt(index)} />
          </div>
        </aside>
      </Container>
    </Section>
  )
}
