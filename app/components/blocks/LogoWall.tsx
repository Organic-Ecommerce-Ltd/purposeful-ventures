import {stegaClean} from '@sanity/client/stega'
import {useState} from 'react'
import {ORGANISATION_TYPES} from '../../../sanity/richTextOptions'
import {logoWall, type FeedItem} from '~/lib/feeds'
import {Container} from '../Container'
import {SanityImage} from '../SanityImage'
import {ArrowLink, BlockHeader} from './BlockHeader'
import {headingLevelAt, Section} from './Section'
import type {BlockProps} from './types'

/**
 * B07 Logo wall: supporters' logos, 6 across (4, 3, then 2 on phones, capped at 6 there). Only listed organisations
 * are named; anonymised ones are counted in a line. Filters by type when asked (the Funders and partners page).
 */
export function LogoWall({block, index, dataSanity}: BlockProps<'logoWall'>) {
  const {logos, anonymous} = logoWall(block as unknown as Parameters<typeof logoWall>[0])
  const [type, setType] = useState<string | null>(null)
  if (!logos.length && !anonymous) return null
  const typesShown = ORGANISATION_TYPES.filter((option) =>
    logos.some((logo) => stegaClean(logo.organisationType ?? '') === option.value),
  )
  const shown = type ? logos.filter((logo) => stegaClean(logo.organisationType ?? '') === type) : logos

  return (
    <Section settings={block.settings} data-sanity={dataSanity()}>
      <Container>
        <BlockHeader content={block.content} headingLevel={headingLevelAt(index)} dataSanity={dataSanity('content')} />
        {block.showFilters && typesShown.length > 1 ? (
          <Chips
            options={[{title: 'All', value: null}, ...typesShown.map(({title, value}) => ({title, value}))]}
            current={type}
            onChange={setType}
            label="Show"
          />
        ) : null}
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {shown.map((logo: FeedItem, position) => (
            <li
              key={logo._id}
              className={`flex aspect-[2/1] items-center justify-center border border-line p-4 ${position >= 6 ? 'max-sm:hidden' : ''}`}
            >
              {logo.image?.asset ? (
                <SanityImage
                  image={logo.image}
                  layout={{width: 180}}
                  fit="contain"
                  alt={logo.title ?? ''}
                  className="max-h-full w-auto object-contain"
                />
              ) : (
                <span className="text-center font-semibold">{logo.title}</span>
              )}
            </li>
          ))}
        </ul>
        {anonymous ? (
          <p className="mt-6 type-small text-muted">
            And {anonymous} {anonymous === 1 ? 'supporter who prefers' : 'supporters who prefer'} not to be named.
          </p>
        ) : null}
        {block.link?.link && block.link.label ? (
          <ArrowLink link={block.link.link} label={block.link.label} className="mt-8 inline-block" />
        ) : null}
      </Container>
    </Section>
  )
}

/** Filter chips: one choice at a time, as toggle buttons. */
export function Chips<Value extends string | null>({
  options,
  current,
  onChange,
  label,
}: {
  options: Array<{title: string; value: Value}>
  current: Value
  onChange: (value: Value) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="mb-8 flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value ?? 'all'}
          type="button"
          aria-pressed={current === option.value}
          onClick={() => onChange(option.value)}
          className="border border-current px-3 py-1.5 type-small font-semibold aria-pressed:bg-foreground aria-pressed:text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
        >
          {option.title}
        </button>
      ))}
    </div>
  )
}
