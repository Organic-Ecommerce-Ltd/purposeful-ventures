import {at, defineMigration, set} from 'sanity/migrate'
import {migrateDocument} from './transform'

/**
 * Rich text in the wireframes' vocabulary: see ./transform.ts for what changes. A dry run shows the changes and
 * writes nothing:
 *
 *   npx sanity migrations run wireframe-vocabulary
 *
 * then, to write them:
 *
 *   npx sanity migrations run wireframe-vocabulary --no-dry-run
 */
export default defineMigration({
  title: 'Rich text in the wireframes’ vocabulary: media, quotes, fewer styles and marks',
  documentTypes: ['page', 'post', 'globalBlock'],
  migrate: {
    document(doc) {
      const migrated = migrateDocument(doc as Record<string, unknown>)
      return Object.keys(migrated)
        .filter((key) => !key.startsWith('_'))
        .filter((key) => JSON.stringify(migrated[key]) !== JSON.stringify((doc as Record<string, unknown>)[key]))
        .map((key) => at(key, set(migrated[key])))
    },
  },
})
