import {stegaClean} from '@sanity/client/stega'
import {isBlock} from '~/lib/richtext'
import {Container} from '../Container'
import {RichText} from '../RichText'
import type {BlockProps} from './types'

/**
 * The text block carries the whole page rhythm for now:
 *  - the first block opening with an h1 is the hero (huge uppercase, extra space,
 *    larger intro paragraph)
 *  - later blocks alternate light and dark for high-contrast sections
 */
export function TextBlock({block, index, dataSanity}: BlockProps<'textBlock'>) {
  const isDark = index % 2 === 1
  const first = block.content?.[0]
  const isHero = index === 0 && first !== undefined && isBlock(first) && stegaClean(first.style) === 'h1'

  return (
    <section
      data-sanity={dataSanity()}
      // Rich text colours and buttons switch to dark-background variants inside a dark section.
      data-tone={isDark ? 'dark' : 'light'}
      className={[
        isDark ? 'bg-foreground text-background' : 'bg-background text-foreground',
        isHero ? 'pb-20 pt-16 md:pb-32 md:pt-28' : 'py-20 md:py-32',
      ].join(' ')}
    >
      <Container data-sanity={dataSanity('content')}>
        {/* The first block holds the page title (an <h1>); later blocks sit one level below it. */}
        {/* Headings get ids from their text ("Our team" is #our-team), so links can jump to a section. */}
        <RichText value={block.content} headingLevel={index === 0 ? 1 : 2} size={isHero ? "lg" : "base"} anchors />
      </Container>
    </section>
  )
}
