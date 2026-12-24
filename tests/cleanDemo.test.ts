import {describe, expect, it} from 'vitest'
import {describeCleanUp, planCleanUp, type DemoDocument} from '../scripts/clean-demo.mjs'
import {buildBlockLibrary} from '../scripts/seed-blocks.mjs'

const seed = buildBlockLibrary()
const seeded = (id: string) => seed.find((document) => document._id === id)!

const SIZES: Record<string, string> = {landscape: '1600x1200', square: '800x800', logo: '400x200'}

/** A document as the dataset has it after the import: images uploaded, and Sanity's own fields added. */
function stored(id: string, changes: Record<string, unknown> = {}): DemoDocument {
  const document = JSON.parse(
    JSON.stringify(seeded(id)).replace(
      /"_sanityAsset":"[^"]*?(\w+)\.png"/g,
      (_, shape) => `"asset":{"_type":"reference","_ref":"image-abc123-${SIZES[shape]}-png"}`,
    ),
  )
  return {...document, _createdAt: '2026-11-25', _updatedAt: '2026-11-25', _rev: 'r', usedBy: [], ...changes}
}
const usedBy = (...ids: string[]) => ({
  usedBy: ids.map((_id) => ({_id, _type: 'page', title: `Title of ${_id.replace('drafts.', '')}`})),
})

const plan = (...documents: DemoDocument[]) => {
  const {remove, keep} = planCleanUp({documents, seed})
  return {
    remove: remove.map((document) => document._id),
    keep: Object.fromEntries(keep.map(({document, reason}) => [document._id, reason])),
  }
}

describe('cleaning up the demo documents', () => {
  it('deletes what is just as it was seeded and nothing uses', () => {
    expect(plan(stored('demo-organisation-1'), stored('demo-person-1'), stored('demo-report-1'))).toEqual({
      remove: ['demo-organisation-1', 'demo-person-1', 'demo-report-1'],
      keep: {},
    })
  })

  it('keeps one an editor has changed, or put a photo or a field of their own on', () => {
    const {remove, keep} = plan(
      stored('demo-person-1', {title: 'Priya Anand'}),
      stored('demo-person-2', {bio: 'Joined in 2019.'}),
      stored('demo-report-1', {file: {_type: 'file', asset: {_ref: 'file-a'}}}),
      JSON.parse(JSON.stringify(stored('demo-person-3')).replace('800x800-png', '1200x1500-jpg')),
    )
    expect(remove).toEqual([])
    expect(keep['demo-person-3']).toMatch(/changed/)
    expect(keep['demo-person-1']).toMatch(/changed/)
    expect(keep['demo-person-2']).toMatch(/changed/)
    expect(keep['demo-report-1']).toMatch(/changed/)
  })

  it('keeps one with an unpublished draft, and never lists the draft by itself', () => {
    expect(plan(stored('demo-person-1'), stored('demo-person-1', {_id: 'drafts.demo-person-1'}))).toEqual({
      remove: [],
      keep: {'demo-person-1': expect.stringMatching(/draft/)},
    })
    expect(plan(stored('demo-person-1', {_id: 'drafts.demo-person-1'})).remove).toEqual([])
  })

  it('keeps one it doesn’t know: a demo- id the seed never made', () => {
    expect(plan({...stored('demo-person-1'), _id: 'demo-person-99'}).keep).toHaveProperty('demo-person-99')
  })

  it('keeps what real content uses, naming it', () => {
    const {remove, keep} = plan(stored('demo-tag-maths', usedBy('page-home', 'drafts.page-home')))
    expect(remove).toEqual([])
    expect(keep['demo-tag-maths']).toBe('used by Title of page-home')
  })

  it('keeps what a kept demo document uses, and deletes what only deleted ones do', () => {
    const {remove, keep} = plan(
      stored('demo-tag-maths', usedBy('demo-case-study-maths-hub')),
      stored('demo-tag-incubate', usedBy('demo-case-study-maths-hub', 'demo-case-study-orchestra')),
      stored('demo-tag-fund', usedBy('demo-report-1')),
      stored('demo-case-study-maths-hub', {title: 'A real story'}),
      stored('demo-case-study-orchestra'),
      stored('demo-report-1'),
    )
    expect(remove.sort()).toEqual(['demo-case-study-orchestra', 'demo-report-1', 'demo-tag-fund'])
    expect(Object.keys(keep).sort()).toEqual(['demo-case-study-maths-hub', 'demo-tag-incubate', 'demo-tag-maths'])
  })

  it('never touches a document that isn’t a demo one', () => {
    expect(() => plan({...stored('demo-person-1'), _id: 'page-home'})).toThrow(/page-home/)
  })

  it('says what it would do, and that it hasn’t', () => {
    const documents = [stored('demo-person-1'), stored('demo-tag-maths', usedBy('page-home'))]
    const listed = describeCleanUp(planCleanUp({documents, seed}), {apply: false}).join('\n')
    expect(listed).toContain('1 to delete')
    expect(listed).toContain('demo-person-1')
    expect(listed).toContain('used by Title of page-home')
    expect(listed).toMatch(/nothing was deleted. Add --apply/i)
    expect(describeCleanUp(planCleanUp({documents, seed}), {apply: true}).join('\n')).not.toMatch(/Add --apply/)
  })
})
