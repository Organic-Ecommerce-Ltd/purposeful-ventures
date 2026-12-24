/**
 * Lists the `demo-` documents `npm run seed:blocks` made, and deletes the ones nobody has changed and nothing uses.
 * npm run demo:clean [-- --apply]  (without --apply it only lists them)
 */
import {spawnSync} from 'node:child_process'
import {mkdirSync, writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {loadProjectEnv} from '../sanity/loadProjectEnv.ts'
import {queryDataset} from './queryDataset.mjs'
import {buildBlockLibrary, IMAGES} from './seed-blocks.mjs'

const isDraft = (id) => id.startsWith('drafts.')
const publishedId = (id) => id.replace(/^drafts\./, '')

// ---- What to delete ----

/** Fields Sanity adds to a stored document, and the one the query below does. */
const NOT_CONTENT = new Set(['_createdAt', '_updatedAt', '_rev', '_system', 'usedBy'])

/** An image as its size and format: a seeded one names its file, a stored one its asset. */
function imageOf(value) {
  if (value._sanityAsset) {
    const [width, height] = IMAGES[value._sanityAsset.match(/(\w+)\.png$/)[1]]
    return `${width}x${height}-png`
  }
  return value.asset?._ref?.match(/^image-.+-(\d+x\d+-\w+)$/)?.[1]
}

/** A document's content as text, the same for a seeded document and its untouched copy in the dataset. */
function fingerprint(value) {
  if (Array.isArray(value)) return `[${value.map(fingerprint).join()}]`
  if (typeof value !== 'object' || value === null) return JSON.stringify(value)
  const image = imageOf(value)
  const fields = Object.keys(value)
    .filter((name) => !NOT_CONTENT.has(name) && !(image && (name === 'asset' || name === '_sanityAsset')))
    .sort()
    .map((name) => `${name}:${fingerprint(value[name])}`)
  return `{${[...fields, ...(image ? [`image:${image}`] : [])].join()}}`
}

const plural = (count, one) => `${count} ${one}${count === 1 ? '' : 's'}`

function usedByReason(users) {
  const [first, ...others] = [...new Map(users.map((user) => [publishedId(user._id), user])).values()]
  return `used by ${first.title || first._id}${others.length ? ` and ${others.length} more` : ''}`
}

/**
 * Which demo documents can go. One stays if it was changed, has a draft, or is used by anything that stays,
 * which can in turn keep others.
 */
export function planCleanUp({documents, seed}) {
  const stray = documents.find((document) => !publishedId(document._id).startsWith('demo-'))
  if (stray) throw new Error(`${stray._id} isn’t a demo document.`)

  const seeded = new Map(seed.map((document) => [document._id, fingerprint(document)]))
  const ids = new Set(documents.map((document) => document._id))
  const going = new Map()
  const keep = []
  for (const document of documents) {
    if (isDraft(document._id)) {
      if (!ids.has(publishedId(document._id))) keep.push({document, reason: 'an unpublished draft'})
    } else if (ids.has(`drafts.${document._id}`)) keep.push({document, reason: 'has an unpublished draft'})
    else if (seeded.get(document._id) !== fingerprint(document))
      keep.push({document, reason: 'changed since it was made'})
    else going.set(document._id, document)
  }

  let settled = false
  while (!settled) {
    settled = true
    for (const document of going.values()) {
      const users = document.usedBy.filter((user) => !going.has(user._id))
      if (!users.length) continue
      going.delete(document._id)
      keep.push({document, reason: usedByReason(users)})
      settled = false
    }
  }
  return {remove: [...going.values()], keep}
}

/** The list the command prints, as lines. */
export function describeCleanUp({remove, keep}, {apply}) {
  const name = ({_id, title, quote}) => `  ${_id}  ${title || quote || ''}`.trimEnd()
  const lines = [
    `${plural(remove.length + keep.length, 'demo document')}: ${remove.length} to delete, ${keep.length} to keep.`,
  ]
  if (remove.length) lines.push('', 'To delete:', ...remove.map(name))
  if (keep.length) lines.push('', 'To keep:', ...keep.map(({document, reason}) => `${name(document)} (${reason})`))
  if (!apply) lines.push('', 'This was only a list: nothing was deleted. Add --apply to delete.')
  return lines
}

// ---- The command ----

const DEMO_QUERY = `{
  "documents": *[string::startsWith(_id, "demo-") || string::startsWith(_id, "drafts.demo-")] | order(_id asc){
    ...,
    "usedBy": *[references(^._id)]{ _id, _type, "title": coalesce(title, quote) }
  }
}`

function main() {
  loadProjectEnv()
  const apply = process.argv.includes('--apply')
  const {SANITY_PROJECT_ID: projectId, SANITY_DATASET: dataset} = process.env
  if (!projectId || !dataset) {
    console.error('\nSANITY_PROJECT_ID and SANITY_DATASET must be set (see .env.example).')
    process.exit(1)
  }

  const plan = planCleanUp({documents: queryDataset(DEMO_QUERY, dataset).documents, seed: buildBlockLibrary()})
  console.log(describeCleanUp(plan, {apply}).join('\n'))
  if (!apply || !plan.remove.length) return

  mkdirSync('.seed', {recursive: true})
  const backup = `.seed/demo-deleted-${new Date().toISOString().replace(/[:.]/g, '-')}.ndjson`
  writeFileSync(backup, plan.remove.map(({usedBy, ...document}) => JSON.stringify(document)).join('\n') + '\n')
  console.log(`\nSaved a copy to ${backup}. Deleting from ${projectId} / ${dataset}...`)
  const result = spawnSync(
    'npx',
    ['--no-install', 'sanity', 'documents', 'delete', ...plan.remove.map(({_id}) => _id), '--dataset', dataset],
    {stdio: 'inherit'},
  )
  if (result.status !== 0) {
    console.error('\nCould not delete them. If it says you are not logged in, run `npx sanity login` and try again.')
    process.exit(result.status ?? 1)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
