import {at, defineMigration, set} from 'sanity/migrate'
import {migrateLinks} from './transform'

/**
 * One link type everywhere: see ./transform.ts for what changes. A dry run shows the changes and writes
 * nothing:
 *
 *   npx sanity migrations run unify-links
 *
 * then, to write them:
 *
 *   npx sanity migrations run unify-links --no-dry-run
 */
export default defineMigration({
  title: 'One link type: pages and posts, addresses, email, phone and files; Buttons groups',
  migrate: {
    document(doc) {
      const migrated = migrateLinks(doc)
      return Object.keys(migrated)
        .filter((key) => !key.startsWith('_'))
        .filter((key) => JSON.stringify(migrated[key]) !== JSON.stringify(doc[key]))
        .map((key) => at(key, set(migrated[key])))
    },
  },
})
