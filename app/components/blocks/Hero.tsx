import {stegaClean} from '@sanity/client/stega'
import {HERO_VARIANTS, pickOption} from '../../../sanity/richTextOptions'
import {isBlock, type RichTextValue} from '~/lib/richtext'
import {Container} from '../Container'
import {Media} from '../Media'
import {RichText} from '../RichText'
import {headingLevelAt, Section} from './Section'
import type {BlockProps} from './types'

const hasHeading = (content: RichTextValue | null | undefined) =>
  Boolean(content?.some((node) => isBlock(node) && ['h1', 'h2', 'h3', 'h4'].includes(stegaClean(node.style ?? ''))))

/**
 * B01 Hero: the top of every page. Text only; split, with media beside the text (under it below md); or media,
 * with the text in a panel over full-width media (under it below md, the media cropped 4:3). Without a heading of
 * its own, it shows the page title.
 */
export function Hero({block, index, pageTitle, dataSanity}: BlockProps<'hero'>) {
  const variant = pickOption(HERO_VARIANTS, block.variant ? stegaClean(block.variant) : block.variant, 'text')
  const level = headingLevelAt(index)
  const Title = `h${level}` as 'h1'
  const content = block.content as RichTextValue | null | undefined
  const text = (
    <div data-sanity={dataSanity('content')} className="[&_.btn]:max-sm:w-full">
      {!hasHeading(content) && pageTitle ? <Title className="mb-6 type-display">{pageTitle}</Title> : null}
      <RichText value={content} headingLevel={level} size="lg" />
    </div>
  )

  if (variant === 'media' && block.media) {
    return (
      <Section settings={block.settings} className="!py-0" data-sanity={dataSanity()}>
        {/* Below md: the media (4:3), then the panel. From md: the media fills the block, however tall the panel
            needs it to be, with the panel over it. */}
        <div className="relative md:flex md:min-h-[clamp(30rem,50vw,45rem)] md:items-end">
          <div data-sanity={dataSanity('media')} className="hero-media-fill md:absolute md:inset-0">
            <Media media={block.media} layout="full" aspectRatio={4 / 3} priority caption={false} />
          </div>
          <Container className="relative md:py-12">
            <div className="bg-background px-5 py-8 text-foreground md:max-w-xl md:p-10">{text}</div>
          </Container>
        </div>
      </Section>
    )
  }

  if (variant === 'split' && block.media) {
    return (
      <Section settings={block.settings} data-sanity={dataSanity()}>
        <Container className="grid items-center gap-10 md:grid-cols-2 md:gap-16">
          {text}
          <div data-sanity={dataSanity('media')}>
            <Media media={block.media} layout="half" aspectRatio={4 / 3} priority />
          </div>
        </Container>
      </Section>
    )
  }

  return (
    <Section settings={block.settings} data-sanity={dataSanity()}>
      <Container>
        <div className="max-w-3xl">{text}</div>
      </Container>
    </Section>
  )
}
