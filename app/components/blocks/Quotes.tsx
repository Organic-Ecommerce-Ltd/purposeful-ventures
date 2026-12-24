import {useState} from 'react'
import {present} from '~/lib/feeds'
import {hasMedia, type QuoteValue} from '~/lib/richtext'
import {BUTTON_CLASSES} from '../Buttons'
import {Container} from '../Container'
import {Media} from '../Media'
import {Quote} from '../Quote'
import {BlockHeader} from './BlockHeader'
import {headingLevelAt, Section} from './Section'
import type {BlockProps} from './types'

/**
 * B08 Quotes: one quote (with optional media beside it), or several, one at a time with previous and next
 * controls. Never moves on its own (MT: quotes that cycled too fast to read).
 */
export function Quotes({block, index, dataSanity}: BlockProps<'quotes'>) {
  const quotes = present(block.items as ReadonlyArray<(QuoteValue & {_key: string}) | null> | null).filter(
    (quote) => quote.quote,
  )
  const [shown, setShown] = useState(0)
  if (!quotes.length) return null
  const current = quotes[Math.min(shown, quotes.length - 1)]
  const single = quotes.length === 1
  const beside = single && hasMedia(block.media)
  const step = (by: number) => setShown((at) => (at + by + quotes.length) % quotes.length)

  return (
    <Section settings={block.settings} data-sanity={dataSanity()}>
      <Container>
        <BlockHeader content={block.content} headingLevel={headingLevelAt(index)} dataSanity={dataSanity('content')} />
        <div className={`grid items-center gap-10 ${beside ? 'md:grid-cols-2' : ''}`}>
          <div data-sanity={dataSanity('items')} className="max-w-3xl">
            <div aria-live="polite">
              <Quote quote={current} key={current._key} />
            </div>
            {single ? null : (
              <div className="mt-8 flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  className={BUTTON_CLASSES.secondary}
                  aria-label="Previous quote"
                >
                  <span aria-hidden="true">←</span>
                </button>
                <p className="type-small tabular-nums">
                  {Math.min(shown, quotes.length - 1) + 1} / {quotes.length}
                </p>
                <button
                  type="button"
                  onClick={() => step(1)}
                  className={BUTTON_CLASSES.secondary}
                  aria-label="Next quote"
                >
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            )}
          </div>
          {beside ? (
            <div data-sanity={dataSanity('media')}>
              <Media media={block.media} layout="half" />
            </div>
          ) : null}
        </div>
      </Container>
    </Section>
  )
}
