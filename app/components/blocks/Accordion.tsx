import {PROSE_CLASSES} from '~/lib/layout'
import type {HeadingLevel} from '~/lib/richtext'
import {Container} from '../Container'
import {RichText} from '../RichText'
import {BlockHeader} from './BlockHeader'
import {headingLevelAt, Section} from './Section'
import type {BlockProps} from './types'

/**
 * B11 Accordion: items that open in place. Native `<details>`, so it works without JavaScript, the whole row is
 * the tap target, and the answers are in the page for search (and find in page).
 */
export function Accordion({block, index, dataSanity}: BlockProps<'accordion'>) {
  const level = headingLevelAt(index)
  const items = (block.items ?? []).filter((item) => item.title)
  if (!items.length) return null
  const Heading = `h${Math.min(6, level + 1)}` as 'h3'
  return (
    <Section settings={block.settings} data-sanity={dataSanity()}>
      <Container>
        <BlockHeader content={block.content} headingLevel={level} dataSanity={dataSanity('content')} />
        <div data-sanity={dataSanity('items')} className={`${PROSE_CLASSES} border-t border-line`}>
          {items.map((item) => (
            <details key={item._key} className="group border-b border-line">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current [&::-webkit-details-marker]:hidden">
                <Heading className="type-h4">{item.title}</Heading>
                <span aria-hidden="true" className="text-2xl leading-none transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <div className="pb-6">
                <RichText value={item.content} headingLevel={Math.min(6, level + 2) as HeadingLevel} size="sm" />
              </div>
            </details>
          ))}
        </div>
      </Container>
    </Section>
  )
}
