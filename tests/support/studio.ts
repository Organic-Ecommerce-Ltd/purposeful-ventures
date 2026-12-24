import {createSchema, resolveInitialValueForType, validateDocument} from 'sanity'
import {schemaTypes} from '../../sanity/schemaTypes'
import {fakeClient} from './groq'
import type {Document} from './memorySource'

// The Studio schedules its work on `window`, which Node hasn't got.
;(globalThis as {window?: unknown}).window ??= globalThis

const schema = createSchema({name: 'default', types: schemaTypes as never})

/** What the Studio fills a new document, block or object of this type with. */
export const fresh = async (type: string): Promise<Record<string, unknown>> =>
  ((await resolveInitialValueForType(schema.get(type) as never, {}, 20, {} as never)) ?? {}) as Record<string, unknown>

/** The errors that stop an editor publishing this document, as `path: message`. */
export async function publishErrors(document: Document, dataset: readonly Document[] = []): Promise<string[]> {
  const all = [...dataset, document]
  const markers = await validateDocument({
    document: {_createdAt: '', _updatedAt: '', _rev: '', ...document},
    getClient: () => fakeClient(all),
    getDocumentExists: async ({id}: {id: string}) => all.some((other) => other._id === id),
    workspace: {schema} as never,
    environment: 'studio',
  } as never)
  return markers
    .filter((marker) => marker.level === 'error')
    .map(({path, message}) => {
      const names = path.map((segment) => (typeof segment === 'object' && '_key' in segment ? segment._key : segment))
      return `${names.join('.')}: ${message}`
    })
}
