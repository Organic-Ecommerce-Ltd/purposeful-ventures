import {stegaClean} from '@sanity/client/stega'
import {useState} from 'react'
import {PEOPLE_GROUPS} from '../../../sanity/richTextOptions'
import {peopleIn, type Person} from '~/lib/feeds'
import {Container} from '../Container'
import {SanityImage} from '../SanityImage'
import {BlockHeader} from './BlockHeader'
import {Chips} from './LogoWall'
import {headingLevelAt, Section} from './Section'
import type {BlockProps} from './types'

/** B13 People grid: a team, 4 across (2, then 1). Team filter chips when asked. Only opted-in people. */
export function PeopleGrid({block, index, dataSanity}: BlockProps<'peopleGrid'>) {
  const level = headingLevelAt(index)
  const people = peopleIn(block.people as ReadonlyArray<Person | null>, {
    groups: block.groups,
    portfolio: block.portfolio,
  })
  const [team, setTeam] = useState<string | null>(null)
  if (!people.length) return null
  const teams = PEOPLE_GROUPS.filter((group) =>
    people.some((person) => person.groups?.some((g) => stegaClean(g) === group.value)),
  )
  const shown = team ? people.filter((person) => person.groups?.some((g) => stegaClean(g) === team)) : people
  const Heading = `h${Math.min(6, level + 1)}` as 'h3'

  return (
    <Section settings={block.settings} data-sanity={dataSanity()}>
      <Container>
        <BlockHeader content={block.content} headingLevel={level} dataSanity={dataSanity('content')} />
        {block.showFilter && teams.length > 1 ? (
          <Chips
            options={[{title: 'All', value: null}, ...teams.map(({title, value}) => ({title, value}))]}
            current={team}
            onChange={setTeam}
            label="Team"
          />
        ) : null}
        <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {shown.map((person) => (
            <li key={person._id}>
              {person.photo?.asset ? (
                <SanityImage
                  image={person.photo}
                  layout="quarter"
                  aspectRatio={1}
                  mobileVersion={false}
                  className="w-full"
                />
              ) : (
                <div className="aspect-square bg-surface" />
              )}
              <Heading className="mt-4 type-h4">{person.title}</Heading>
              {person.role ? <p className="mt-1 type-small text-muted">{person.role}</p> : null}
            </li>
          ))}
        </ul>
      </Container>
    </Section>
  )
}
