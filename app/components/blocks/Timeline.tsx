import type {HeadingLevel} from '~/lib/richtext'
import {Container} from '../Container'
import {Media} from '../Media'
import {RichText} from '../RichText'
import {BlockHeader} from './BlockHeader'
import {headingLevelAt, Section} from './Section'
import type {BlockProps} from './types'

/** B12 Timeline: milestones down a vertical line, all visible. No pinned or sideways scrolling. */
export function Timeline({block, index, dataSanity}: BlockProps<'timeline'>) {
  const level = headingLevelAt(index)
  const items = (block.items ?? []).filter((item) => item.year || item.title)
  if (!items.length) return null
  const Heading = `h${Math.min(6, level + 1)}` as 'h3'
  return (
    <Section settings={block.settings} data-sanity={dataSanity()}>
      <Container>
        <BlockHeader content={block.content} headingLevel={level} dataSanity={dataSanity('content')} />
        <ol data-sanity={dataSanity('items')} className="max-w-4xl">
          {items.map((item) => (
            <li key={item._key} className="group flex gap-5 md:gap-8">
              <p className="w-16 shrink-0 pt-0.5 type-h4 sm:w-24">{item.year}</p>
              <div className="relative flex-1 border-l border-current pb-10 pl-6 group-last:pb-0 md:pl-8">
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-2 size-2.5 -translate-x-1/2 rounded-full bg-current"
                />
                {item.title ? <Heading className="type-h4">{item.title}</Heading> : null}
                <RichText
                  value={item.content}
                  headingLevel={Math.min(6, level + 2) as HeadingLevel}
                  size="sm"
                  className="mt-2"
                />
                {/* In a 448px box (max-w-md), so its files stop at twice that. */}
                {item.media ? (
                  <Media media={item.media} layout="half" maxWidth={896} className="mt-5 max-w-md" />
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </Section>
  )
}
