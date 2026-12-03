import {at, defineMigration, set, unset} from 'sanity/migrate'
import {migrateDocument} from './transform'

/** `npx sanity migrations run responsive-media` is a dry run that writes nothing; add `--no-dry-run` to write. */
export default defineMigration({
  title: 'Responsive media: one image type and one video type',
  documentTypes: ['page', 'post', 'globalBlock', 'caseStudy', 'announcement', 'person', 'organisation'],
  migrate: {
    document(doc) {
      const original = doc as Record<string, unknown>
      const {doc: migrated, notes} = migrateDocument(original)
      for (const note of notes) console.log(note)
      const keys = new Set([...Object.keys(original), ...Object.keys(migrated)].filter((key) => !key.startsWith('_')))
      return [...keys]
        .filter((key) => JSON.stringify(migrated[key]) !== JSON.stringify(original[key]))
        .map((key) => (key in migrated ? at(key, set(migrated[key])) : at(key, unset())))
    },
  },
})
