import {set, unset} from 'sanity'
import {describe, expect, it} from 'vitest'
import {lastEditedNote, withEditStamp} from '../sanity/components/BlockInput'
import {schemaTypes} from '../sanity/schemaTypes'

const NOW = '2026-11-26T12:00:00.000Z'

describe('when a block was last edited', () => {
  it('is stamped by any change to its content or settings', () => {
    expect(withEditStamp([set('New heading', ['content'])], NOW)).toEqual([
      set('New heading', ['content']),
      set(NOW, ['editedAt']),
    ])
    expect(withEditStamp([unset(['settings', 'anchorId'])], NOW)).toContainEqual(set(NOW, ['editedAt']))
  })

  it('is not changed by marking it time-sensitive or switching it off, which don’t change what it says', () => {
    expect(withEditStamp([set('timeSensitive', ['lifespan'])], NOW)).toEqual([set('timeSensitive', ['lifespan'])])
    expect(withEditStamp([set(false, ['enabled'])], NOW)).toEqual([set(false, ['enabled'])])
  })

  it('is said plainly, with how long ago', () => {
    const today = new Date(NOW)
    expect(lastEditedNote('2026-11-03T09:30:00.000Z', today)).toBe('Last edited 3 Nov 2026, 23 days ago.')
    expect(lastEditedNote('2026-11-26T08:00:00.000Z', today)).toBe('Last edited 26 Nov 2026, today.')
    expect(lastEditedNote('2026-08-26T08:00:00.000Z', today)).toBe('Last edited 26 Aug 2026, 3 months ago.')
    expect(lastEditedNote(undefined, today)).toMatch(/No edit recorded yet/)
  })

  it('is kept on every block, hidden from its form', () => {
    const blocks = (schemaTypes as Array<{name: string; fields?: Array<{name: string; hidden?: unknown}>}>).filter(
      (type) => type.fields?.some((field) => field.name === 'lifespan'),
    )
    expect(blocks.length).toBeGreaterThan(10)
    for (const block of blocks) {
      expect(block.fields?.find((field) => field.name === 'editedAt')?.hidden, block.name).toBe(true)
    }
  })
})
