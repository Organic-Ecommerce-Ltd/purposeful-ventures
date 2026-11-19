import {buildDocuments} from '../../scripts/seed.mjs'
import {joinPath} from '../../sanity/pagePaths'
import type {Document} from './memorySource'

/** The documents `npm run seed` imports: a small, realistic site, nested five levels at its deepest. */
export const seed = buildDocuments() as Document[]

/**
 * The path of each seeded page, worked out here from the parent references, independently of the
 * queries, so tests can check the queries against it.
 */
export function seededPagePaths(): Array<{id: string; path: string}> {
  const byId = new Map(seed.map((doc) => [doc._id, doc]))
  const chain = (doc: Document): string[] => {
    const parentId = (doc.parent as {_ref: string} | undefined)?._ref
    const parent = parentId ? byId.get(parentId) : undefined
    return [...(parent ? chain(parent) : []), (doc.slug as {current: string}).current]
  }
  return seed.filter((doc) => doc._type === 'page').map((doc) => ({id: doc._id, path: joinPath(chain(doc))}))
}
