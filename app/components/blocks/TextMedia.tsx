import {stegaClean} from '@sanity/client/stega'
import {MEDIA_POSITIONS, pickOption, SPLIT_RATIOS, VERTICAL_ALIGNS} from '../../../sanity/richTextOptions'
import {Container} from '../Container'
import {Media} from '../Media'
import {RichText} from '../RichText'
import {headingLevelAt, Section} from './Section'
import type {BlockProps} from './types'

const clean = (value: string | null | undefined) => (value ? stegaClean(value) : value)

/** B02 Text and media: text beside media, either side, 50/50 or 60/40. Below md the media comes first. */
export function TextMedia({block, index, dataSanity}: BlockProps<'textMedia'>) {
  const position = pickOption(MEDIA_POSITIONS, clean(block.mediaPosition), 'right')
  const ratio = pickOption(SPLIT_RATIOS, clean(block.ratio), '50-50')
  const align = pickOption(VERTICAL_ALIGNS, clean(block.verticalAlign), 'center')
  // Written out in full so Tailwind sees them. 60/40 makes the text the wider side.
  const columns =
    ratio === '50-50' ? 'md:grid-cols-2' : position === 'right' ? 'md:grid-cols-[3fr_2fr]' : 'md:grid-cols-[2fr_3fr]'

  return (
    <Section settings={block.settings} data-sanity={dataSanity()}>
      <Container className={`grid gap-8 md:gap-16 ${columns} ${align === 'center' ? 'items-center' : 'items-start'}`}>
        <div data-sanity={dataSanity('media')} className={position === 'right' ? 'md:order-2' : ''}>
          <Media media={block.media} layout="half" aspectRatio={4 / 3} />
        </div>
        <div data-sanity={dataSanity('content')}>
          <RichText value={block.content} headingLevel={headingLevelAt(index)} imageLayout="half" />
        </div>
      </Container>
    </Section>
  )
}
