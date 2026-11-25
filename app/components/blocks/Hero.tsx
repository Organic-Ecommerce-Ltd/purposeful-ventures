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
        <div className="relative">
          <div data-sanity={dataSanity('media')}>
            <Media media={block.media} layout="full" aspectRatio={{base: 4 / 3, md: 21 / 9}} priority caption={false} />
          </div>
          <div className="md:absolute md:inset-0 md:flex md:items-end">
            <Container className="md:pb-12">
              <div className="bg-background px-5 py-8 text-foreground md:max-w-xl md:p-10">{text}</div>
            </Container>
          </div>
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
